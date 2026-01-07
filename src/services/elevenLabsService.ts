/**
 * ElevenLabs Text-to-Speech Service
 * 
 * HTTP streaming client for ElevenLabs TTS API.
 * Handles text-to-speech synthesis with streaming audio output.
 * 
 * API Documentation: https://elevenlabs.io/docs/api-reference/text-to-speech
 * Streaming Endpoint: POST /v1/text-to-speech/{voice_id}/stream
 * 
 * Features:
 * - Streaming TTS with low latency
 * - Multiple audio output formats (MP3, PCM)
 * - Voice configuration
 * - Barge-in support (stop playback)
 */

import { EventEmitter } from 'events'

/**
 * ElevenLabs configuration
 */
export interface ElevenLabsConfig {
  apiKey: string
  voiceId?: string // Default: Rachel (21m00Tcm4TlvDq8ikWAM)
  modelId?: string // Default: eleven_monolingual_v1
  stability?: number // 0-1, default: 0.5
  similarityBoost?: number // 0-1, default: 0.75
  style?: number // 0-1, default: 0
  useSpeakerBoost?: boolean // default: true
}

/**
 * TTS request options
 */
export interface TTSRequestOptions {
  text: string
  voiceId?: string // Override default voice
  outputFormat?: 'mp3_44100_128' | 'mp3_22050_32' | 'pcm_16000' | 'pcm_22050' | 'pcm_24000' | 'pcm_44100'
  optimizeStreamingLatency?: number // 0-4, higher = lower latency but lower quality
}

/**
 * Audio chunk from streaming TTS
 */
export interface AudioChunk {
  data: Buffer
  index: number
  isLast: boolean
}

/**
 * TTS synthesis result
 */
export interface TTSResult {
  audioData: Buffer
  format: string
  durationMs?: number
}

/**
 * Default ElevenLabs voice ID (Rachel)
 */
export const DEFAULT_VOICE_ID = '21m00Tcm4TlvDq8ikWAM'

/**
 * ElevenLabs API base URL
 */
const API_BASE_URL = 'https://api.elevenlabs.io'

/**
 * ElevenLabs TTS Service
 */
export class ElevenLabsService extends EventEmitter {
  private config: ElevenLabsConfig
  private activeRequests: Map<string, AbortController> = new Map()
  private isPlaying: Map<string, boolean> = new Map()

  constructor(config?: Partial<ElevenLabsConfig>) {
    super()

    const apiKey = config?.apiKey || process.env.ELEVENLABS_API_KEY

    if (!apiKey || apiKey.trim() === '') {
      throw new Error(
        'Missing ElevenLabs API key. Please set ELEVENLABS_API_KEY in your environment variables or pass it in the config.'
      )
    }

    this.config = {
      apiKey,
      voiceId: config?.voiceId || process.env.ELEVENLABS_VOICE_ID || DEFAULT_VOICE_ID,
      modelId: config?.modelId || 'eleven_turbo_v2_5', // Updated: eleven_monolingual_v1 deprecated on free tier
      stability: config?.stability ?? 0.5,
      similarityBoost: config?.similarityBoost ?? 0.75,
      style: config?.style ?? 0,
      useSpeakerBoost: config?.useSpeakerBoost ?? true,
    }
  }

  /**
   * Synthesize text to speech with streaming
   * 
   * Streams audio chunks as they arrive from ElevenLabs.
   * Emits 'audioChunk' events for each chunk and 'complete' when done.
   * 
   * @param sessionId - Session ID for tracking
   * @param options - TTS request options
   * @returns AsyncGenerator yielding audio chunks
   */
  async *synthesizeStream(
    sessionId: string,
    options: TTSRequestOptions
  ): AsyncGenerator<AudioChunk, void, unknown> {
    const voiceId = options.voiceId || this.config.voiceId
    const outputFormat = options.outputFormat || 'mp3_44100_128'
    const optimizeLatency = options.optimizeStreamingLatency ?? 3 // Default to low latency

    const url = `${API_BASE_URL}/v1/text-to-speech/${voiceId}/stream`

    const abortController = new AbortController()
    this.activeRequests.set(sessionId, abortController)
    this.isPlaying.set(sessionId, true)

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Accept': 'audio/mpeg',
          'Content-Type': 'application/json',
          'xi-api-key': this.config.apiKey,
        },
        body: JSON.stringify({
          text: options.text,
          model_id: this.config.modelId,
          voice_settings: {
            stability: this.config.stability,
            similarity_boost: this.config.similarityBoost,
            style: this.config.style,
            use_speaker_boost: this.config.useSpeakerBoost,
          },
          output_format: outputFormat,
          optimize_streaming_latency: optimizeLatency,
        }),
        signal: abortController.signal,
      })

      if (!response.ok) {
        const errorText = await response.text()
        let errorMessage = `ElevenLabs API error: ${response.status}`
        
        try {
          const errorJson = JSON.parse(errorText)
          errorMessage = errorJson.detail?.message || errorJson.message || errorMessage
        } catch {
          errorMessage = errorText || errorMessage
        }

        throw new Error(errorMessage)
      }

      if (!response.body) {
        throw new Error('No response body from ElevenLabs')
      }

      const reader = response.body.getReader()
      let chunkIndex = 0

      while (true) {
        // Check if playback was stopped
        if (!this.isPlaying.get(sessionId)) {
          reader.cancel()
          break
        }

        const { done, value } = await reader.read()

        if (done) {
          break
        }

        const chunk: AudioChunk = {
          data: Buffer.from(value),
          index: chunkIndex++,
          isLast: false,
        }

        this.emit('audioChunk', sessionId, chunk)
        yield chunk
      }

      // Emit final chunk indicator
      const finalChunk: AudioChunk = {
        data: Buffer.alloc(0),
        index: chunkIndex,
        isLast: true,
      }
      this.emit('audioChunk', sessionId, finalChunk)
      this.emit('complete', sessionId)

    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.log(`ElevenLabs: Synthesis aborted for session ${sessionId}`)
        this.emit('aborted', sessionId)
      } else {
        console.error('ElevenLabs: Synthesis error:', error)
        this.emit('error', sessionId, error)
        throw error
      }
    } finally {
      this.activeRequests.delete(sessionId)
      this.isPlaying.delete(sessionId)
    }
  }

  /**
   * Synthesize text to speech (non-streaming)
   * 
   * Returns complete audio data after synthesis.
   * 
   * @param options - TTS request options
   * @returns Promise resolving to TTS result with audio data
   */
  async synthesize(options: TTSRequestOptions): Promise<TTSResult> {
    const voiceId = options.voiceId || this.config.voiceId
    const outputFormat = options.outputFormat || 'mp3_44100_128'

    const url = `${API_BASE_URL}/v1/text-to-speech/${voiceId}`

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Accept': 'audio/mpeg',
        'Content-Type': 'application/json',
        'xi-api-key': this.config.apiKey,
      },
      body: JSON.stringify({
        text: options.text,
        model_id: this.config.modelId,
        voice_settings: {
          stability: this.config.stability,
          similarity_boost: this.config.similarityBoost,
          style: this.config.style,
          use_speaker_boost: this.config.useSpeakerBoost,
        },
        output_format: outputFormat,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      let errorMessage = `ElevenLabs API error: ${response.status}`
      
      try {
        const errorJson = JSON.parse(errorText)
        errorMessage = errorJson.detail?.message || errorJson.message || errorMessage
      } catch {
        errorMessage = errorText || errorMessage
      }

      throw new Error(errorMessage)
    }

    const arrayBuffer = await response.arrayBuffer()
    const audioData = Buffer.from(arrayBuffer)

    // Determine format from output_format
    const format = outputFormat.startsWith('mp3') ? 'audio/mpeg' : 'audio/pcm'

    return {
      audioData,
      format,
    }
  }

  /**
   * Synthesize text to speech and return as base64
   * 
   * @param options - TTS request options
   * @returns Promise resolving to base64 encoded audio
   */
  async synthesizeToBase64(options: TTSRequestOptions): Promise<string> {
    const result = await this.synthesize(options)
    return result.audioData.toString('base64')
  }

  /**
   * Stop playback for a session (barge-in support)
   * 
   * Aborts the ongoing TTS request and flushes the audio buffer.
   * 
   * @param sessionId - Session ID to stop
   */
  stopPlayback(sessionId: string): void {
    const controller = this.activeRequests.get(sessionId)
    if (controller) {
      this.isPlaying.set(sessionId, false)
      controller.abort()
      console.log(`ElevenLabs: Stopped playback for session ${sessionId}`)
    }
  }

  /**
   * Check if a session is currently playing
   * 
   * @param sessionId - Session ID to check
   * @returns true if session has active TTS playback
   */
  isSessionPlaying(sessionId: string): boolean {
    return this.isPlaying.get(sessionId) || false
  }

  /**
   * Stop all active playback
   */
  stopAllPlayback(): void {
    for (const [sessionId, controller] of this.activeRequests) {
      this.isPlaying.set(sessionId, false)
      controller.abort()
    }
    this.activeRequests.clear()
    console.log('ElevenLabs: Stopped all playback')
  }

  /**
   * Get available voices (requires API call)
   * 
   * @returns Promise resolving to list of available voices
   */
  async getVoices(): Promise<Array<{ voice_id: string; name: string }>> {
    const url = `${API_BASE_URL}/v1/voices`

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'xi-api-key': this.config.apiKey,
      },
    })

    if (!response.ok) {
      throw new Error(`Failed to get voices: ${response.status}`)
    }

    const data = await response.json()
    return data.voices || []
  }

  /**
   * Get current configuration (without API key)
   */
  getConfig(): Omit<ElevenLabsConfig, 'apiKey'> {
    const { apiKey, ...rest } = this.config
    return rest
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<Omit<ElevenLabsConfig, 'apiKey'>>): void {
    this.config = { ...this.config, ...config }
  }

  /**
   * Set voice ID
   */
  setVoice(voiceId: string): void {
    this.config.voiceId = voiceId
  }

  /**
   * Get current voice ID
   */
  getVoiceId(): string {
    return this.config.voiceId || DEFAULT_VOICE_ID
  }
}

/**
 * Create a default ElevenLabs service instance
 */
export function createElevenLabsService(config?: Partial<ElevenLabsConfig>): ElevenLabsService {
  return new ElevenLabsService(config)
}

