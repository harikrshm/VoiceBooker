/**
 * Speech Gateway Service
 * 
 * Main orchestration layer that abstracts ASR/TTS from the conversation engine.
 * Handles audio preprocessing, AssemblyAI streaming ASR, and ElevenLabs streaming TTS.
 * 
 * Architecture:
 * Client Audio → Speech Gateway → AssemblyAI (ASR) → Conversation Engine
 * Conversation Engine → Speech Gateway → ElevenLabs (TTS) → Client Audio
 * 
 * Features:
 * - Audio preprocessing (Float32→Int16, 16kHz, mono)
 * - Real-time streaming transcription via AssemblyAI
 * - Streaming TTS via ElevenLabs
 * - Session management
 * - Barge-in support (interrupt TTS when user speaks)
 */

import { EventEmitter } from 'events'
import { AssemblyAIService, TranscriptResult } from './assemblyAIService'
import { ElevenLabsService, AudioChunk } from './elevenLabsService'
import { preprocessAudioChunk, ASSEMBLYAI_AUDIO_FORMAT } from './audioPreprocessor'

/**
 * Speech Gateway configuration
 */
export interface SpeechGatewayConfig {
  assemblyAIApiKey?: string
  elevenLabsApiKey?: string
  elevenLabsVoiceId?: string
  enableBargein?: boolean // Stop TTS when user starts speaking
  enableLogging?: boolean
}

/**
 * Session state
 */
export interface SessionState {
  sessionId: string
  isActive: boolean
  isListening: boolean
  isSpeaking: boolean
  lastTranscript?: string
  createdAt: Date
  lastActivity: Date
  // Audio buffer for accumulating chunks before sending to AssemblyAI
  audioBuffer: Buffer[]
  audioBufferBytes: number
}

/**
 * Speech Gateway interface (as defined in PRD)
 */
export interface ISpeechGateway {
  startSession(sessionId: string): Promise<void>
  processAudioChunk(sessionId: string, audioChunk: Buffer): Promise<void>
  synthesizeSpeech(sessionId: string, text: string): AsyncGenerator<Buffer, void, unknown>
  endSession(sessionId: string): Promise<void>
}

/**
 * Speech Gateway Service
 */
export class SpeechGateway extends EventEmitter implements ISpeechGateway {
  private config: SpeechGatewayConfig
  private assemblyAI: AssemblyAIService
  private elevenLabs: ElevenLabsService
  private sessions: Map<string, SessionState> = new Map()
  // Map AssemblyAI session ID to client session ID
  private asrToClientSessionMap: Map<string, string> = new Map()
  // Current active client session ID (for single-session mode)
  private currentClientSessionId: string | null = null

  constructor(config: SpeechGatewayConfig = {}) {
    super()

    this.config = {
      enableBargein: true,
      enableLogging: true,
      ...config,
    }

    // Initialize ASR service
    this.assemblyAI = new AssemblyAIService({
      apiKey: config.assemblyAIApiKey,
    })

    // Initialize TTS service
    this.elevenLabs = new ElevenLabsService({
      apiKey: config.elevenLabsApiKey,
      voiceId: config.elevenLabsVoiceId,
    })

    // Setup event forwarding from AssemblyAI
    this.setupAssemblyAIEvents()

    // Setup event forwarding from ElevenLabs
    this.setupElevenLabsEvents()
  }

  /**
   * Setup AssemblyAI event handlers
   */
  private setupAssemblyAIEvents(): void {
    this.assemblyAI.on('partialTranscript', (result: TranscriptResult) => {
      // Use the client session ID, not AssemblyAI session ID
      const clientSessionId = this.currentClientSessionId
      if (clientSessionId) {
        this.log(`Partial transcript: "${result.text}"`)
        this.emit('partialTranscript', clientSessionId, result.text, result.confidence)
      }
    })

    this.assemblyAI.on('finalTranscript', (result: TranscriptResult) => {
      // Use the client session ID, not AssemblyAI session ID
      const clientSessionId = this.currentClientSessionId
      if (clientSessionId) {
        this.log(`Final transcript: "${result.text}"`)
        
        // Update session state
        const session = this.sessions.get(clientSessionId)
        if (session) {
          session.lastTranscript = result.text
          session.lastActivity = new Date()
        }

        this.emit('finalTranscript', clientSessionId, result.text, result.confidence)
      }
    })

    this.assemblyAI.on('sessionStart', (data: { sessionId: string; expiresAt?: string }) => {
      this.log(`AssemblyAI session started: ${data.sessionId}`)
      // Map AssemblyAI session ID to current client session ID
      if (this.currentClientSessionId) {
        this.asrToClientSessionMap.set(data.sessionId, this.currentClientSessionId)
      }
      this.emit('asrSessionStart', data.sessionId)
    })

    this.assemblyAI.on('sessionEnd', () => {
      this.log('AssemblyAI session ended')
      this.emit('asrSessionEnd')
    })

    this.assemblyAI.on('error', (error: Error) => {
      console.error('AssemblyAI error:', error)
      this.emit('asrError', error)
    })

    this.assemblyAI.on('stateChange', (state: string) => {
      this.log(`AssemblyAI state: ${state}`)
      this.emit('asrStateChange', state)
    })

    this.assemblyAI.on('reconnecting', (data: { attempt: number; delay: number }) => {
      this.log(`AssemblyAI reconnecting: attempt ${data.attempt}`)
      this.emit('asrReconnecting', data)
    })
  }

  /**
   * Setup ElevenLabs event handlers
   */
  private setupElevenLabsEvents(): void {
    this.elevenLabs.on('audioChunk', (sessionId: string, chunk: AudioChunk) => {
      this.emit('ttsAudioChunk', sessionId, chunk.data, chunk.isLast)
    })

    this.elevenLabs.on('complete', (sessionId: string) => {
      this.log(`TTS complete for session: ${sessionId}`)
      
      // Update session state
      const session = this.sessions.get(sessionId)
      if (session) {
        session.isSpeaking = false
        session.lastActivity = new Date()
      }

      this.emit('ttsComplete', sessionId)
    })

    this.elevenLabs.on('aborted', (sessionId: string) => {
      this.log(`TTS aborted for session: ${sessionId}`)
      
      // Update session state
      const session = this.sessions.get(sessionId)
      if (session) {
        session.isSpeaking = false
      }

      this.emit('ttsAborted', sessionId)
    })

    this.elevenLabs.on('error', (sessionId: string, error: Error) => {
      console.error(`ElevenLabs error for session ${sessionId}:`, error)
      this.emit('ttsError', sessionId, error)
    })
  }

  /**
   * Start a new voice session
   * 
   * Initializes AssemblyAI WebSocket connection for the session.
   * 
   * @param sessionId - Unique session identifier
   */
  async startSession(sessionId: string): Promise<void> {
    if (this.sessions.has(sessionId)) {
      this.log(`Session ${sessionId} already exists, reusing`)
      return
    }

    this.log(`Starting session: ${sessionId}`)

    // Set current client session ID for event mapping
    this.currentClientSessionId = sessionId

    // Create session state
    const session: SessionState = {
      sessionId,
      isActive: true,
      isListening: false,
      isSpeaking: false,
      createdAt: new Date(),
      lastActivity: new Date(),
      audioBuffer: [],
      audioBufferBytes: 0,
    }
    this.sessions.set(sessionId, session)

    // Connect to AssemblyAI
    try {
      await this.assemblyAI.connect()
      session.isListening = true
      this.emit('sessionStart', sessionId)
    } catch (error) {
      console.error(`Failed to start session ${sessionId}:`, error)
      this.sessions.delete(sessionId)
      this.currentClientSessionId = null
      throw error
    }
  }

  /**
   * Process audio chunk from client
   * 
   * Preprocesses audio and forwards to AssemblyAI for transcription.
   * Implements barge-in: stops TTS if user starts speaking.
   * 
   * @param sessionId - Session identifier
   * @param audioChunk - Raw audio data (Float32 or PCM16)
   * @param sampleRate - Source sample rate (default: 48000)
   * @param channels - Number of channels (default: 1)
   */
  async processAudioChunk(
    sessionId: string,
    audioChunk: Buffer,
    sampleRate: number = 48000,
    channels: number = 1
  ): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (!session || !session.isActive) {
      console.warn(`Session ${sessionId} not found or inactive`)
      return
    }

    // Update activity
    session.lastActivity = new Date()

    // Barge-in: stop TTS if user starts speaking while agent is speaking
    if (this.config.enableBargein && session.isSpeaking) {
      this.log(`Barge-in detected for session ${sessionId}`)
      this.elevenLabs.stopPlayback(sessionId)
      session.isSpeaking = false
      this.emit('bargein', sessionId)
    }

    // Check if AssemblyAI is connected
    if (!this.assemblyAI.isConnected()) {
      console.warn('AssemblyAI not connected, attempting to reconnect...')
      try {
        await this.assemblyAI.connect()
        session.isListening = true
      } catch (error) {
        console.error('Failed to reconnect to AssemblyAI:', error)
        return
      }
    }

    // The browser client sends Int16 PCM data (already converted from Float32)
    // We need to downsample from 48kHz to 16kHz for AssemblyAI
    let processedChunk: Buffer
    
    // Audio from browser is Int16 PCM at 48kHz
    // AssemblyAI needs Int16 PCM at 16kHz
    if (sampleRate !== 16000) {
      const { downsampleAudio } = require('./audioProcessor')
      const int16Data = new Int16Array(
        audioChunk.buffer,
        audioChunk.byteOffset,
        audioChunk.byteLength / 2
      )
      const downsampled = downsampleAudio(int16Data, sampleRate, 16000)
      processedChunk = Buffer.from(downsampled.buffer, downsampled.byteOffset, downsampled.byteLength)
    } else {
      processedChunk = audioChunk
    }

    // Buffer audio chunks until we have at least 100ms of audio
    // AssemblyAI v3 requires chunks between 50-1000ms
    // At 16kHz, 16-bit mono: 100ms = 16000 * 0.1 * 2 = 3200 bytes
    const MIN_CHUNK_BYTES = 3200 // 100ms at 16kHz, 16-bit

    session.audioBuffer.push(processedChunk)
    session.audioBufferBytes += processedChunk.length

    // Only send when we have enough audio
    if (session.audioBufferBytes >= MIN_CHUNK_BYTES) {
      const combinedBuffer = Buffer.concat(session.audioBuffer)
      const durationMs = (combinedBuffer.length / 2) / 16 // 16 samples per ms at 16kHz
      this.log(`Sending ${combinedBuffer.length} bytes (${durationMs.toFixed(0)}ms) to AssemblyAI`)
      session.audioBuffer = []
      session.audioBufferBytes = 0
      
      // Send to AssemblyAI
      this.assemblyAI.sendAudioChunk(combinedBuffer)
    }
  }

  /**
   * Flush any remaining audio in the buffer
   */
  private flushAudioBuffer(sessionId: string): void {
    const session = this.sessions.get(sessionId)
    if (!session || session.audioBufferBytes === 0) {
      return
    }

    // Only send if we have at least 50ms (minimum required by AssemblyAI)
    // At 16kHz, 16-bit mono: 50ms = 16000 * 0.05 * 2 = 1600 bytes
    const MIN_FLUSH_BYTES = 1600

    if (session.audioBufferBytes >= MIN_FLUSH_BYTES) {
      const combinedBuffer = Buffer.concat(session.audioBuffer)
      this.assemblyAI.sendAudioChunk(combinedBuffer)
    }

    session.audioBuffer = []
    session.audioBufferBytes = 0
  }


  /**
   * Synthesize speech from text
   * 
   * Streams TTS audio chunks from ElevenLabs.
   * 
   * @param sessionId - Session identifier
   * @param text - Text to synthesize
   * @returns AsyncGenerator yielding audio chunks
   */
  async *synthesizeSpeech(
    sessionId: string,
    text: string
  ): AsyncGenerator<Buffer, void, unknown> {
    const session = this.sessions.get(sessionId)
    if (!session || !session.isActive) {
      throw new Error(`Session ${sessionId} not found or inactive`)
    }

    if (!text || text.trim() === '') {
      this.log(`Empty text for session ${sessionId}, skipping TTS`)
      return
    }

    this.log(`Synthesizing speech for session ${sessionId}: "${text.substring(0, 50)}..."`)

    // Update session state
    session.isSpeaking = true
    session.lastActivity = new Date()

    this.emit('ttsStart', sessionId, text)

    try {
      // Stream audio chunks from ElevenLabs
      for await (const chunk of this.elevenLabs.synthesizeStream(sessionId, { text })) {
        if (!session.isSpeaking) {
          // Playback was stopped (barge-in)
          break
        }
        yield chunk.data
      }
    } catch (error) {
      session.isSpeaking = false
      throw error
    }
  }

  /**
   * Synthesize speech and return as single buffer
   * 
   * Non-streaming version for simpler use cases.
   * 
   * @param sessionId - Session identifier
   * @param text - Text to synthesize
   * @returns Buffer containing complete audio
   */
  async synthesizeSpeechBuffer(sessionId: string, text: string): Promise<Buffer> {
    const chunks: Buffer[] = []
    
    for await (const chunk of this.synthesizeSpeech(sessionId, text)) {
      chunks.push(chunk)
    }

    return Buffer.concat(chunks)
  }

  /**
   * Synthesize speech and return as base64
   * 
   * @param sessionId - Session identifier
   * @param text - Text to synthesize
   * @returns Base64 encoded audio
   */
  async synthesizeSpeechBase64(sessionId: string, text: string): Promise<string> {
    const buffer = await this.synthesizeSpeechBuffer(sessionId, text)
    return buffer.toString('base64')
  }

  /**
   * Stop TTS playback for a session
   * 
   * @param sessionId - Session identifier
   */
  stopPlayback(sessionId: string): void {
    const session = this.sessions.get(sessionId)
    if (session) {
      session.isSpeaking = false
    }
    this.elevenLabs.stopPlayback(sessionId)
    this.emit('playbackStopped', sessionId)
  }

  /**
   * End a voice session
   * 
   * Closes AssemblyAI connection and cleans up resources.
   * 
   * @param sessionId - Session identifier
   */
  async endSession(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId)
    if (!session) {
      return
    }

    this.log(`Ending session: ${sessionId}`)

    // Flush any remaining audio in buffer
    this.flushAudioBuffer(sessionId)

    // Stop any active TTS
    if (session.isSpeaking) {
      this.elevenLabs.stopPlayback(sessionId)
    }

    // Disconnect from AssemblyAI
    await this.assemblyAI.disconnect()

    // Clean up session mappings
    if (this.currentClientSessionId === sessionId) {
      this.currentClientSessionId = null
    }
    // Remove any AssemblyAI -> client session mappings for this session
    for (const [asrId, clientId] of this.asrToClientSessionMap.entries()) {
      if (clientId === sessionId) {
        this.asrToClientSessionMap.delete(asrId)
      }
    }

    // Remove session
    session.isActive = false
    session.isListening = false
    session.isSpeaking = false
    this.sessions.delete(sessionId)

    this.emit('sessionEnd', sessionId)
  }

  /**
   * Get session state
   * 
   * @param sessionId - Session identifier
   * @returns Session state or null if not found
   */
  getSessionState(sessionId: string): SessionState | null {
    return this.sessions.get(sessionId) || null
  }

  /**
   * Get all active sessions
   */
  getActiveSessions(): SessionState[] {
    return Array.from(this.sessions.values()).filter(s => s.isActive)
  }

  /**
   * Check if session is active
   */
  isSessionActive(sessionId: string): boolean {
    const session = this.sessions.get(sessionId)
    return session?.isActive || false
  }

  /**
   * Check if session is listening (ASR active)
   */
  isSessionListening(sessionId: string): boolean {
    const session = this.sessions.get(sessionId)
    return session?.isListening || false
  }

  /**
   * Check if session is speaking (TTS active)
   */
  isSessionSpeaking(sessionId: string): boolean {
    const session = this.sessions.get(sessionId)
    return session?.isSpeaking || false
  }

  /**
   * Get last transcript for session
   */
  getLastTranscript(sessionId: string): string | null {
    const session = this.sessions.get(sessionId)
    return session?.lastTranscript || null
  }

  /**
   * Cleanup all sessions
   */
  async cleanup(): Promise<void> {
    this.log('Cleaning up all sessions')

    // Stop all TTS playback
    this.elevenLabs.stopAllPlayback()

    // Disconnect from AssemblyAI
    await this.assemblyAI.disconnect()

    // Clear all sessions
    this.sessions.clear()

    this.emit('cleanup')
  }

  /**
   * Logging helper
   */
  private log(message: string): void {
    if (this.config.enableLogging) {
      console.log(`SpeechGateway: ${message}`)
    }
  }
}

/**
 * Create a default Speech Gateway instance
 */
export function createSpeechGateway(config?: SpeechGatewayConfig): SpeechGateway {
  return new SpeechGateway(config)
}

