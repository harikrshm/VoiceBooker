/**
 * AssemblyAI Real-Time ASR Service
 * 
 * WebSocket client for AssemblyAI's real-time streaming transcription API.
 * Handles connection management, audio streaming, and transcript events.
 * 
 * API Documentation: https://www.assemblyai.com/docs/speech-to-text/streaming
 * WebSocket URL: wss://streaming.assemblyai.com/v3/ws (Universal Streaming)
 * 
 * Features:
 * - Real-time streaming transcription via WebSocket
 * - Partial and final transcript events
 * - Automatic reconnection with exponential backoff
 * - Session management
 */

import { WebSocket } from 'ws'
import { EventEmitter } from 'events'

/**
 * AssemblyAI configuration (v3 Universal Streaming API)
 */
export interface AssemblyAIConfig {
  apiKey: string
  sampleRate?: number // Required, default: 16000
  encoding?: 'pcm_s16le' | 'pcm_mulaw' // Default: pcm_s16le
  endpointRegion?: 'us' | 'eu' // Default: us
  // v3 specific options
  formatTurns?: boolean // Whether to return structured turn objects
  endOfTurnConfidenceThreshold?: number // Tune endpointing confidence
  speechModel?: 'universal-streaming-english' | 'universal-streaming-multilingual' // Speech model
  inactivityTimeout?: number // Auto-closes idle sessions (seconds)
  keytermsPrompt?: string[] // Boost recognition for specific words
  languageDetection?: boolean // Detect language metadata
}

/**
 * Transcript result from AssemblyAI
 */
export interface TranscriptResult {
  text: string
  confidence: number
  words?: Array<{
    text: string
    start: number
    end: number
    confidence: number
  }>
  audioStart: number
  audioEnd: number
}

/**
 * AssemblyAI WebSocket message types (v3 Universal Streaming API)
 * 
 * v3 message types:
 * - Begin: Session start/init event (has "type": "Begin")
 * - Transcript: Transcript result (no "type" field, has "transcript" field)
 * - Error: Error response (has "type": "Error")
 * - Connection close: Indicates termination (no JSON message)
 */
interface AssemblyAIMessage {
  type?: 'Begin' | 'Error'
  // Begin message fields
  id?: string // Session ID
  expires_at?: number // Session expiration timestamp
  // Transcript message fields (v3 flat structure, no "type" field)
  turn_order?: number
  turn_is_formatted?: boolean
  end_of_turn?: boolean
  transcript?: string
  end_of_turn_confidence?: number
  words?: Array<{
    text: string
    start: number
    end: number
    confidence: number
    word_is_final?: boolean
  }>
  // Error message fields
  error?: string
}

/**
 * Connection state
 */
export type ConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting' | 'error'

/**
 * AssemblyAI Real-Time ASR Service
 */
export class AssemblyAIService extends EventEmitter {
  private config: AssemblyAIConfig
  private ws: WebSocket | null = null
  private sessionId: string | null = null
  private connectionState: ConnectionState = 'disconnected'
  private reconnectAttempts: number = 0
  private maxReconnectAttempts: number = 5
  private reconnectDelay: number = 1000 // Start with 1 second
  private maxReconnectDelay: number = 30000 // Max 30 seconds
  private reconnectTimer: NodeJS.Timeout | null = null
  private pingInterval: NodeJS.Timeout | null = null
  private isManualDisconnect: boolean = false

  // WebSocket URL for real-time transcription (v3 Universal Streaming API)
  private readonly WS_URL_US = 'wss://streaming.assemblyai.com/v3/ws'
  private readonly WS_URL_EU = 'wss://streaming.eu.assemblyai.com/v3/ws'

  constructor(config?: Partial<AssemblyAIConfig>) {
    super()

    const apiKey = config?.apiKey || process.env.ASSEMBLYAI_API_KEY

    if (!apiKey || apiKey.trim() === '') {
      throw new Error(
        'Missing AssemblyAI API key. Please set ASSEMBLYAI_API_KEY in your environment variables or pass it in the config.'
      )
    }

    this.config = {
      apiKey,
      sampleRate: 16000,
      encoding: 'pcm_s16le',
      endpointRegion: 'us',
      ...config,
    }
  }

  /**
   * Get current connection state
   */
  getConnectionState(): ConnectionState {
    return this.connectionState
  }

  /**
   * Get current session ID
   */
  getSessionId(): string | null {
    return this.sessionId
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.connectionState === 'connected' && this.ws?.readyState === WebSocket.OPEN
  }

  /**
   * Connect to AssemblyAI real-time transcription service
   * 
   * @returns Promise that resolves when connection is established
   */
  async connect(): Promise<void> {
    if (this.connectionState === 'connected' || this.connectionState === 'connecting') {
      console.log('AssemblyAI: Already connected or connecting')
      return
    }

    this.isManualDisconnect = false
    this.connectionState = 'connecting'
    this.emit('stateChange', this.connectionState)

    return new Promise((resolve, reject) => {
      try {
        // Build WebSocket URL with query parameters (v3 API)
        const baseUrl = this.config.endpointRegion === 'eu' ? this.WS_URL_EU : this.WS_URL_US
        const url = new URL(baseUrl)
        
        // Required parameter
        url.searchParams.set('sample_rate', String(this.config.sampleRate))
        
        // Optional parameters
        if (this.config.encoding) {
          url.searchParams.set('encoding', this.config.encoding)
        }
        if (this.config.formatTurns !== undefined) {
          url.searchParams.set('format_turns', String(this.config.formatTurns))
        }
        if (this.config.endOfTurnConfidenceThreshold !== undefined) {
          url.searchParams.set('end_of_turn_confidence_threshold', String(this.config.endOfTurnConfidenceThreshold))
        }
        if (this.config.speechModel) {
          url.searchParams.set('speech_model', this.config.speechModel)
        }
        if (this.config.inactivityTimeout !== undefined) {
          url.searchParams.set('inactivity_timeout', String(this.config.inactivityTimeout))
        }
        if (this.config.keytermsPrompt && this.config.keytermsPrompt.length > 0) {
          url.searchParams.set('keyterms_prompt', JSON.stringify(this.config.keytermsPrompt))
        }
        if (this.config.languageDetection !== undefined) {
          url.searchParams.set('language_detection', String(this.config.languageDetection))
        }

        // Create WebSocket connection with auth header
        this.ws = new WebSocket(url.toString(), {
          headers: {
            'Authorization': this.config.apiKey,
          },
        })

        // Connection timeout
        const connectionTimeout = setTimeout(() => {
          if (this.connectionState === 'connecting') {
            this.ws?.close()
            this.connectionState = 'error'
            this.emit('stateChange', this.connectionState)
            reject(new Error('Connection timeout'))
          }
        }, 10000)

        this.ws.on('open', () => {
          console.log('AssemblyAI: WebSocket connection opened')
          // Don't resolve yet - wait for SessionBegins message
        })

        this.ws.on('message', (data: Buffer) => {
          try {
            const message: AssemblyAIMessage = JSON.parse(data.toString())
            console.log('AssemblyAI: Received message:', JSON.stringify(message).substring(0, 200))
            this.handleMessage(message, resolve, connectionTimeout)
          } catch (error) {
            console.error('AssemblyAI: Failed to parse message:', error)
            console.error('AssemblyAI: Raw message:', data.toString().substring(0, 200))
          }
        })

        this.ws.on('error', (error: Error) => {
          console.error('AssemblyAI: WebSocket error:', error)
          clearTimeout(connectionTimeout)
          this.connectionState = 'error'
          this.emit('stateChange', this.connectionState)
          this.emit('error', error)
          
          if (this.reconnectAttempts === 0) {
            reject(error)
          }
        })

        this.ws.on('close', (code: number, reason: Buffer) => {
          console.log(`AssemblyAI: WebSocket closed. Code: ${code}, Reason: ${reason.toString()}`)
          clearTimeout(connectionTimeout)
          this.stopPingInterval()
          
          const wasConnected = this.connectionState === 'connected'
          this.connectionState = 'disconnected'
          this.sessionId = null
          this.emit('stateChange', this.connectionState)
          this.emit('disconnected', { code, reason: reason.toString() })

          // Attempt reconnection if not manual disconnect
          if (!this.isManualDisconnect && wasConnected) {
            this.attemptReconnect()
          }
        })

      } catch (error) {
        this.connectionState = 'error'
        this.emit('stateChange', this.connectionState)
        reject(error)
      }
    })
  }

  /**
   * Handle incoming WebSocket messages (v3 Universal Streaming API)
   * 
   * Message types:
   * - Begin: Session initialized (has "type": "Begin")
   * - Transcript: Has "transcript" field (no "type" field)
   * - Error: Has "type": "Error"
   */
  private handleMessage(
    message: AssemblyAIMessage,
    connectResolve?: (value: void) => void,
    connectionTimeout?: NodeJS.Timeout
  ): void {
    // Handle Begin message
    if (message.type === 'Begin') {
      this.sessionId = message.id || null
      this.connectionState = 'connected'
      this.reconnectAttempts = 0
      this.reconnectDelay = 1000
      this.emit('stateChange', this.connectionState)
      this.emit('sessionStart', { sessionId: this.sessionId, expiresAt: message.expires_at })
      this.startPingInterval()
      
      if (connectionTimeout) clearTimeout(connectionTimeout)
      if (connectResolve) connectResolve()
      
      console.log(`AssemblyAI: Session started. ID: ${this.sessionId}`)
      return
    }

    // Handle Error message
    if (message.type === 'Error') {
      console.error('AssemblyAI: Error:', message.error)
      this.emit('error', new Error(message.error || 'Unknown error'))
      return
    }

    // Handle Transcript message (v3 flat structure - no "type" field, has "transcript" field)
    if (message.transcript !== undefined || message.words !== undefined) {
      const text = message.transcript || ''
      
      // Map words
      const words = message.words?.map(w => ({
        text: w.text,
        start: w.start,
        end: w.end,
        confidence: w.confidence,
      }))
      
      const result: TranscriptResult = {
        text,
        confidence: words && words.length > 0 
          ? words.reduce((sum, w) => sum + w.confidence, 0) / words.length 
          : 1.0,
        words,
        audioStart: words && words.length > 0 ? words[0].start : 0,
        audioEnd: words && words.length > 0 ? words[words.length - 1].end : 0,
      }
      
      // end_of_turn determines if this is partial or final
      if (message.end_of_turn) {
        console.log(`AssemblyAI: Final transcript: "${text}"`)
        this.emit('finalTranscript', result)
      } else if (text && text.trim() !== '') {
        // Only emit partial if there's actual text
        this.emit('partialTranscript', result)
      }
      return
    }

    console.log('AssemblyAI: Unknown message format:', JSON.stringify(message).substring(0, 100))
  }

  /**
   * Send audio chunk to AssemblyAI
   * 
   * v3 API accepts raw binary audio data directly over WebSocket
   * 
   * @param audioData - Buffer containing PCM16 audio data
   */
  sendAudioChunk(audioData: Buffer): void {
    if (!this.isConnected()) {
      console.warn('AssemblyAI: Cannot send audio - not connected')
      return
    }

    try {
      // v3 API accepts raw binary audio data directly
      this.ws!.send(audioData)
    } catch (error) {
      console.error('AssemblyAI: Failed to send audio chunk:', error)
      this.emit('error', error)
    }
  }

  /**
   * Send raw binary audio data
   * 
   * Alternative method that sends binary data directly.
   * Note: AssemblyAI's real-time API typically expects base64-encoded JSON.
   * 
   * @param audioData - Buffer containing PCM16 audio data
   */
  sendBinaryAudio(audioData: Buffer): void {
    if (!this.isConnected()) {
      console.warn('AssemblyAI: Cannot send audio - not connected')
      return
    }

    try {
      this.ws!.send(audioData)
    } catch (error) {
      console.error('AssemblyAI: Failed to send binary audio:', error)
      this.emit('error', error)
    }
  }

  /**
   * Terminate the current transcription session
   * 
   * In v3 API, termination is done by closing the WebSocket connection.
   * No special JSON message is needed.
   */
  async terminateSession(): Promise<void> {
    // v3 API: Just close the connection to terminate
    // The server interprets connection close as end-of-audio
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.close(1000, 'Session terminated')
      console.log('AssemblyAI: Session termination requested')
    }
  }

  /**
   * Disconnect from AssemblyAI
   * 
   * Gracefully closes the WebSocket connection.
   * In v3 API, closing the connection signals end of audio stream.
   */
  async disconnect(): Promise<void> {
    this.isManualDisconnect = true
    this.clearReconnectTimer()
    this.stopPingInterval()

    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN) {
        // v3 API: Simply close the connection to end the session
        this.ws.close(1000, 'Client disconnect')
      }
      this.ws = null
    }

    this.connectionState = 'disconnected'
    this.sessionId = null
    this.emit('stateChange', this.connectionState)
    console.log('AssemblyAI: Disconnected')
  }

  /**
   * Start ping interval to keep connection alive
   */
  private startPingInterval(): void {
    this.stopPingInterval()
    
    // Send ping every 20 seconds to keep connection alive
    this.pingInterval = setInterval(() => {
      if (this.isConnected()) {
        try {
          this.ws!.ping()
        } catch (error) {
          console.error('AssemblyAI: Ping failed:', error)
        }
      }
    }, 20000)
  }

  /**
   * Stop ping interval
   */
  private stopPingInterval(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval)
      this.pingInterval = null
    }
  }

  /**
   * Attempt to reconnect with exponential backoff
   */
  private attemptReconnect(): void {
    if (this.isManualDisconnect || this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('AssemblyAI: Max reconnect attempts reached or manual disconnect')
      this.emit('reconnectFailed')
      return
    }

    this.connectionState = 'reconnecting'
    this.emit('stateChange', this.connectionState)
    this.reconnectAttempts++

    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1),
      this.maxReconnectDelay
    )

    console.log(`AssemblyAI: Attempting reconnect in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`)
    
    this.emit('reconnecting', { attempt: this.reconnectAttempts, delay })

    this.reconnectTimer = setTimeout(async () => {
      try {
        await this.connect()
        console.log('AssemblyAI: Reconnected successfully')
        this.emit('reconnected')
      } catch (error) {
        console.error('AssemblyAI: Reconnect failed:', error)
        this.attemptReconnect()
      }
    }, delay)
  }

  /**
   * Clear reconnect timer
   */
  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  /**
   * Force reconnect (useful for testing or manual recovery)
   */
  async forceReconnect(): Promise<void> {
    this.reconnectAttempts = 0
    await this.disconnect()
    await this.connect()
  }

  /**
   * Get configuration
   */
  getConfig(): Omit<AssemblyAIConfig, 'apiKey'> {
    const { apiKey, ...rest } = this.config
    return rest
  }

  /**
   * Update configuration (requires reconnect to take effect)
   */
  updateConfig(config: Partial<Omit<AssemblyAIConfig, 'apiKey'>>): void {
    this.config = { ...this.config, ...config }
  }
}

/**
 * Create a default AssemblyAI service instance
 */
export function createAssemblyAIService(config?: Partial<AssemblyAIConfig>): AssemblyAIService {
  return new AssemblyAIService(config)
}

