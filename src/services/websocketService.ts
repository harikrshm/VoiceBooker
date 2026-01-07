/**
 * WebSocket Service
 * 
 * Server-side WebSocket service for handling voice agent communication.
 * Manages WebSocket connections, message routing, and session management.
 * 
 * Uses Speech Gateway for ASR (AssemblyAI) and TTS (ElevenLabs) processing.
 * 
 * Note: Next.js API routes don't support WebSocket servers directly.
 * This service is designed to work with a custom Next.js server or separate WebSocket server.
 */

import { WebSocket, WebSocketServer } from 'ws'
import {
  WebSocketMessage,
  STTRequestMessage,
  STTResponseMessage,
  TTSRequestMessage,
  TTSResponseMessage,
  ErrorMessage,
  ConnectionStatusMessage,
  ProcessingStatusMessage,
  AudioChunkMessage,
  PartialTranscriptMessage,
  FinalTranscriptMessage,
  TTSAudioChunkMessage,
} from '../types/voice'
import { SpeechGateway } from './speechGateway'
import { VoiceLogger, getGlobalVoiceLogger } from './voiceLogger'
import { VoiceConversationOrchestrator } from './voiceConversationOrchestrator'
import { GroqService } from './groqService'
import { DialogManager } from './dialogManager'
import { BookingService } from './bookingService'
import { WaitlistService } from './waitlistService'
import { SlotManager } from './slotManager'
// Use crypto.randomUUID() instead of uuid package for better ESM compatibility
const uuidv4 = (): string => {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  // Fallback for older environments
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

/**
 * WebSocket Session
 */
export interface WebSocketSession {
  id: string
  socket: WebSocket
  sessionId: string
  createdAt: Date
  lastActivity: Date
  speechGatewayActive: boolean
}

/**
 * WebSocket Service Configuration
 */
export interface WebSocketServiceConfig {
  port?: number
  path?: string
  pingInterval?: number // milliseconds
  sessionTimeout?: number // milliseconds
  maxConnections?: number
  enableSpeechGateway?: boolean // Use new Speech Gateway (default: true)
}

/**
 * WebSocket Service Class
 */
export class WebSocketService {
  private wss: WebSocketServer | null = null
  private sessions: Map<string, WebSocketSession> = new Map()
  private speechGateway: SpeechGateway
  private voiceLogger: VoiceLogger
  private orchestrator: VoiceConversationOrchestrator | null = null
  private config: WebSocketServiceConfig

  constructor(config: WebSocketServiceConfig = {}) {
    this.config = {
      port: 3001,
      path: '/voice',
      pingInterval: 30000, // 30 seconds
      sessionTimeout: 300000, // 5 minutes
      maxConnections: 100,
      enableSpeechGateway: true,
      ...config,
    }

    // Initialize Speech Gateway
    this.speechGateway = new SpeechGateway({
      enableBargein: true,
      enableLogging: true,
    })

    this.voiceLogger = getGlobalVoiceLogger()
    
    // Initialize orchestrator (lazy initialization)
    this.initializeOrchestrator()

    // Setup Speech Gateway event handlers
    this.setupSpeechGatewayEvents()
  }

  /**
   * Initialize conversation orchestrator
   */
  private initializeOrchestrator(): void {
    try {
      const groqService = new GroqService()
      const dialogManager = new DialogManager()
      const bookingService = new BookingService(groqService, new SlotManager())
      const waitlistService = new WaitlistService()
      const slotManager = new SlotManager()

      this.orchestrator = new VoiceConversationOrchestrator(
        groqService,
        dialogManager,
        bookingService,
        waitlistService,
        slotManager,
        {
          enableLogging: true,
        }
      )
    } catch (error) {
      console.error('Failed to initialize orchestrator:', error)
      // Orchestrator will be null, fallback to simple TTS
    }
  }

  /**
   * Setup Speech Gateway event handlers
   */
  private setupSpeechGatewayEvents(): void {
    // Forward partial transcripts to clients
    this.speechGateway.on('partialTranscript', (sessionId: string, text: string, confidence: number) => {
      const session = this.findSessionById(sessionId)
      if (session) {
        this.sendMessage(session.socket, {
          type: 'partial_transcript',
          sessionId,
          text,
          confidence,
        } as PartialTranscriptMessage)
      }
    })

    // Handle final transcripts - process through conversation engine
    this.speechGateway.on('finalTranscript', async (sessionId: string, text: string, confidence: number) => {
      const session = this.findSessionById(sessionId)
      if (!session) return

      // Send final transcript to client
      this.sendMessage(session.socket, {
        type: 'final_transcript',
        sessionId,
        text,
        confidence,
      } as FinalTranscriptMessage)

      // Log user transcription
      this.voiceLogger.logUserTranscription(text, sessionId).catch((error) => {
        console.error('Failed to log user transcription:', error)
      })

      // Process through conversation orchestrator if available
      if (this.orchestrator && text.trim() !== '') {
        try {
          this.sendMessage(session.socket, {
            type: 'processing_status',
            sessionId,
            status: 'started',
            stage: 'llm',
            message: 'Processing your request...',
          } as ProcessingStatusMessage)

          const conversationResult = await this.orchestrator.processTranscription(text, sessionId)

          this.sendMessage(session.socket, {
            type: 'processing_status',
            sessionId,
            status: 'completed',
            stage: 'llm',
            message: 'Response ready',
          } as ProcessingStatusMessage)

          // Log agent response
          this.voiceLogger.logAgentResponse(conversationResult.response, sessionId).catch((error) => {
            console.error('Failed to log agent response:', error)
          })

          // Synthesize and stream TTS response
          await this.streamTTSResponse(session, sessionId, conversationResult.response)

        } catch (error: any) {
          console.error('Error processing conversation:', error)
          this.sendError(session.socket, `Conversation processing failed: ${error.message}`)
        }
      }
    })

    // Forward TTS audio chunks to clients
    this.speechGateway.on('ttsAudioChunk', (sessionId: string, audioData: Buffer, isComplete: boolean) => {
      const session = this.findSessionById(sessionId)
      if (session) {
        this.sendMessage(session.socket, {
          type: 'tts_audio_chunk',
          sessionId,
          audio: audioData.toString('base64'),
          isComplete,
          format: 'audio/mpeg',
        } as TTSAudioChunkMessage)
      }
    })

    // Handle TTS completion
    this.speechGateway.on('ttsComplete', (sessionId: string) => {
      const session = this.findSessionById(sessionId)
      if (session) {
        this.sendMessage(session.socket, {
          type: 'processing_status',
          sessionId,
          status: 'completed',
          stage: 'tts',
          message: 'Speech completed',
        } as ProcessingStatusMessage)
      }
    })

    // Handle barge-in
    this.speechGateway.on('bargein', (sessionId: string) => {
      const session = this.findSessionById(sessionId)
      if (session) {
        console.log(`Barge-in detected for session ${sessionId}`)
        // Optionally notify client about barge-in
      }
    })

    // Handle ASR errors
    this.speechGateway.on('asrError', (error: Error) => {
      console.error('ASR error:', error)
    })

    // Handle TTS errors
    this.speechGateway.on('ttsError', (sessionId: string, error: Error) => {
      const session = this.findSessionById(sessionId)
      if (session) {
        this.sendError(session.socket, `TTS error: ${error.message}`)
      }
    })
  }

  /**
   * Stream TTS response to client
   */
  private async streamTTSResponse(session: WebSocketSession, sessionId: string, text: string): Promise<void> {
    this.sendMessage(session.socket, {
      type: 'processing_status',
      sessionId,
      status: 'started',
      stage: 'tts',
      message: 'Generating speech...',
    } as ProcessingStatusMessage)

    try {
      for await (const chunk of this.speechGateway.synthesizeSpeech(sessionId, text)) {
        this.sendMessage(session.socket, {
          type: 'tts_audio_chunk',
          sessionId,
          audio: chunk.toString('base64'),
          isComplete: false,
          format: 'audio/mpeg',
        } as TTSAudioChunkMessage)
      }

      // Send final chunk indicator
      this.sendMessage(session.socket, {
        type: 'tts_audio_chunk',
        sessionId,
        audio: '',
        isComplete: true,
        format: 'audio/mpeg',
      } as TTSAudioChunkMessage)

    } catch (error: any) {
      console.error('TTS streaming error:', error)
      this.sendError(session.socket, `TTS failed: ${error.message}`)
    }
  }

  /**
   * Find session by session ID
   */
  private findSessionById(sessionId: string): WebSocketSession | undefined {
    for (const session of this.sessions.values()) {
      if (session.sessionId === sessionId) {
        return session
      }
    }
    return undefined
  }

  /**
   * Initialize WebSocket server
   */
  initialize(server?: any): void {
    if (this.wss) {
      throw new Error('WebSocket server already initialized')
    }

    if (server) {
      // Use existing HTTP server
      this.wss = new WebSocketServer({
        server,
        path: this.config.path,
      })
    } else {
      // Create standalone WebSocket server
      this.wss = new WebSocketServer({
        port: this.config.port,
        path: this.config.path,
      })
    }

    this.setupEventHandlers()
    this.startPingInterval()
    this.startSessionCleanup()
  }

  /**
   * Setup WebSocket event handlers
   */
  private setupEventHandlers(): void {
    if (!this.wss) return

    this.wss.on('connection', async (socket: WebSocket, req: any) => {
      // Check connection limit
      if (this.sessions.size >= (this.config.maxConnections || 100)) {
        this.sendError(socket, 'Server at capacity. Please try again later.')
        socket.close()
        return
      }

      // Generate session ID
      const sessionId = uuidv4()
      const connectionId = uuidv4()

      // Create session
      const session: WebSocketSession = {
        id: connectionId,
        socket,
        sessionId,
        createdAt: new Date(),
        lastActivity: new Date(),
        speechGatewayActive: false,
      }

      this.sessions.set(connectionId, session)

      // Start Speech Gateway session
      if (this.config.enableSpeechGateway) {
        try {
          await this.speechGateway.startSession(sessionId)
          session.speechGatewayActive = true
        } catch (error) {
          console.error(`Failed to start Speech Gateway session: ${error}`)
          // Continue without Speech Gateway
        }
      }

      // Send connection established message
      this.sendMessage(socket, {
        type: 'connection_status',
        status: 'connected',
        message: 'WebSocket connection established',
      } as ConnectionStatusMessage)

      // Setup socket event handlers
      socket.on('message', async (data: Buffer) => {
        session.lastActivity = new Date()
        await this.handleMessage(session, data)
      })

      socket.on('close', async () => {
        // End Speech Gateway session
        if (session.speechGatewayActive) {
          await this.speechGateway.endSession(session.sessionId)
        }
        this.sessions.delete(connectionId)
      })

      socket.on('error', (error: Error) => {
        console.error(`WebSocket error for session ${sessionId}:`, error)
        this.sendError(socket, 'WebSocket error occurred')
      })

      socket.on('pong', () => {
        session.lastActivity = new Date()
      })
    })
  }

  /**
   * Handle incoming WebSocket message
   */
  private async handleMessage(session: WebSocketSession, data: Buffer): Promise<void> {
    try {
      const message: WebSocketMessage = JSON.parse(data.toString())

      switch (message.type) {
        case 'audio_chunk':
          await this.handleAudioChunk(session, message as AudioChunkMessage)
          break

        case 'stt_request':
          // Legacy support - forward to audio_chunk handler
          await this.handleLegacySTTRequest(session, message as STTRequestMessage)
          break

        case 'tts_request':
          await this.handleTTSRequest(session, message as TTSRequestMessage)
          break

        default:
          this.sendError(session.socket, `Unknown message type: ${message.type}`)
      }
    } catch (error: any) {
      console.error('Error handling WebSocket message:', error)
      this.sendError(session.socket, `Failed to process message: ${error.message}`)
    }
  }

  /**
   * Handle audio chunk (new Speech Gateway flow)
   */
  private async handleAudioChunk(session: WebSocketSession, message: AudioChunkMessage): Promise<void> {
    if (!session.speechGatewayActive) {
      console.warn(`Speech Gateway not active for session ${session.sessionId}`)
      return
    }

    try {
      // Decode base64 audio
      const audioBuffer = Buffer.from(message.audio, 'base64')

      // Forward to Speech Gateway
      await this.speechGateway.processAudioChunk(
        session.sessionId,
        audioBuffer,
        message.sampleRate || 48000,
        message.channels || 1
      )
    } catch (error: any) {
      console.error('Error processing audio chunk:', error)
      this.sendError(session.socket, `Audio processing failed: ${error.message}`)
    }
  }

  /**
   * Handle legacy STT request (for backward compatibility)
   */
  private async handleLegacySTTRequest(session: WebSocketSession, message: STTRequestMessage): Promise<void> {
    // Convert to audio chunk and process
    const audioChunkMessage: AudioChunkMessage = {
      type: 'audio_chunk',
      sessionId: message.sessionId,
      audio: message.audio,
      sampleRate: message.sampleRate || 16000,
      channels: 1,
    }

    await this.handleAudioChunk(session, audioChunkMessage)
  }

  /**
   * Handle TTS request
   */
  private async handleTTSRequest(session: WebSocketSession, message: TTSRequestMessage): Promise<void> {
    try {
      // Log agent response before TTS (non-blocking)
      if (message.text && message.text.trim() !== '') {
        this.voiceLogger.logAgentResponse(message.text, message.sessionId).catch((error) => {
          console.error('Failed to log agent response:', error)
        })
      }

      // Use Speech Gateway for TTS if active
      if (session.speechGatewayActive) {
        await this.streamTTSResponse(session, message.sessionId, message.text)
      } else {
        // Fallback error - Speech Gateway required
        this.sendError(session.socket, 'TTS not available - Speech Gateway not active')
      }
    } catch (error: any) {
      console.error('TTS request error:', error)
      this.sendError(session.socket, `TTS processing failed: ${error.message}`)
    }
  }

  /**
   * Send message to WebSocket client
   */
  private sendMessage(socket: WebSocket, message: WebSocketMessage): void {
    if (socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message))
    }
  }

  /**
   * Send error message to WebSocket client
   */
  private sendError(socket: WebSocket, error: string, details?: string): void {
    this.sendMessage(socket, {
      type: 'error',
      sessionId: '', // Will be set by client if needed
      error,
      details,
    } as ErrorMessage)
  }

  /**
   * Start ping interval to keep connections alive
   */
  private startPingInterval(): void {
    if (!this.wss) return

    setInterval(() => {
      this.sessions.forEach((session) => {
        if (session.socket.readyState === WebSocket.OPEN) {
          session.socket.ping()
        }
      })
    }, this.config.pingInterval)
  }

  /**
   * Start session cleanup to remove inactive sessions
   */
  private startSessionCleanup(): void {
    setInterval(() => {
      const now = Date.now()
      const timeout = this.config.sessionTimeout || 300000

      this.sessions.forEach(async (session, id) => {
        const inactiveTime = now - session.lastActivity.getTime()
        if (inactiveTime > timeout) {
          // End Speech Gateway session
          if (session.speechGatewayActive) {
            await this.speechGateway.endSession(session.sessionId)
          }
          session.socket.close()
          this.sessions.delete(id)
        }
      })
    }, 60000) // Check every minute
  }

  /**
   * Get active session count
   */
  getActiveSessionCount(): number {
    return this.sessions.size
  }

  /**
   * Close WebSocket server
   */
  async close(): Promise<void> {
    // End all Speech Gateway sessions
    for (const session of this.sessions.values()) {
      if (session.speechGatewayActive) {
        await this.speechGateway.endSession(session.sessionId)
      }
    }

    // Cleanup Speech Gateway
    await this.speechGateway.cleanup()

    // Close all sessions
    this.sessions.forEach((session) => {
      session.socket.close()
    })
    this.sessions.clear()

    // Close server
    if (this.wss) {
      return new Promise((resolve) => {
        this.wss!.close(() => {
          this.wss = null
          resolve()
        })
      })
    }
  }
}
