/**
 * Audio Playback Service
 * 
 * Client-side service for playing audio from TTS responses.
 * Handles AudioBuffer creation, playback, and buffer management.
 * 
 * Flow:
 * 1. Receive audio data (ArrayBuffer or base64)
 * 2. Create AudioBuffer from audio data
 * 3. Play audio using Web Audio API
 * 4. Manage playback queue and synchronization
 */

import { AudioBufferManager } from './audioBufferManager'
import { TTS_AUDIO_FORMAT, AudioChunk } from '../types/voice'

/**
 * Audio Playback Configuration
 */
export interface AudioPlaybackConfig {
  sampleRate: number // AudioContext sample rate
  bufferSizeSeconds: number // Buffer size for smooth playback (2-3 seconds)
}

/**
 * Audio Playback Callbacks
 */
export interface AudioPlaybackCallbacks {
  onPlaybackStart?: () => void
  onPlaybackEnd?: () => void
  onPlaybackError?: (error: Error) => void
  onStateChange?: (state: 'idle' | 'playing' | 'paused' | 'stopped') => void
}

/**
 * Audio Playback Service Class
 */
export class AudioPlaybackService {
  private config: AudioPlaybackConfig
  private callbacks: AudioPlaybackCallbacks
  private audioContext: AudioContext | null = null
  private bufferManager: AudioBufferManager
  private state: 'idle' | 'playing' | 'paused' | 'stopped' = 'idle'
  private sourceNode: AudioBufferSourceNode | null = null
  private gainNode: GainNode | null = null
  private playbackQueue: Array<{ audioBuffer: AudioBuffer; timestamp: number }> = []
  private isPlaying: boolean = false

  constructor(
    config: Partial<AudioPlaybackConfig> = {},
    callbacks: AudioPlaybackCallbacks = {}
  ) {
    this.config = {
      sampleRate: TTS_AUDIO_FORMAT.sampleRate, // 48kHz
      bufferSizeSeconds: 2.5, // 2.5 seconds buffer
      ...config,
    }
    this.callbacks = callbacks
    this.bufferManager = new AudioBufferManager()
  }

  /**
   * Initialize AudioContext
   * 
   * @returns Promise resolving when AudioContext is ready
   */
  async initialize(): Promise<void> {
    try {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: this.config.sampleRate,
      })

      // Create gain node for volume control
      if (this.audioContext) {
        this.gainNode = this.audioContext.createGain()
        this.gainNode.connect(this.audioContext.destination)
      }
    } catch (error: any) {
      this.handleError(new Error(`Failed to initialize audio playback: ${error.message}`))
      throw error
    }
  }

  /**
   * Add audio data to playback queue
   * 
   * @param audioData - ArrayBuffer or base64 encoded audio data
   * @param format - Audio format (e.g., 'audio/wav')
   */
  async addAudio(audioData: ArrayBuffer | string, format: string = 'audio/wav'): Promise<void> {
    if (!this.audioContext) {
      throw new Error('Audio playback not initialized. Call initialize() first.')
    }

    try {
      let audioBuffer: AudioBuffer

      if (typeof audioData === 'string') {
        // Decode base64 to ArrayBuffer
        const binaryString = atob(audioData)
        const bytes = new Uint8Array(binaryString.length)
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i)
        }
        audioBuffer = await this.audioContext.decodeAudioData(bytes.buffer)
      } else {
        // Decode ArrayBuffer directly
        audioBuffer = await this.audioContext.decodeAudioData(audioData)
      }

      // Calculate duration
      const duration = (audioBuffer.length / audioBuffer.sampleRate) * 1000 // milliseconds

      // Store AudioBuffer directly in playback queue
      this.playbackQueue.push({
        audioBuffer,
        timestamp: Date.now(),
      })

      // Also add to buffer manager for compatibility (using ArrayBuffer)
      const chunk: AudioChunk = {
        data: audioBuffer.getChannelData(0).buffer as ArrayBuffer,
        timestamp: Date.now(),
        sampleRate: audioBuffer.sampleRate,
        duration,
      }
      this.bufferManager.addToOutputBuffer(chunk)

      // If not playing, start playback
      if (!this.isPlaying && this.state === 'idle') {
        this.startPlayback()
      }
    } catch (error: any) {
      this.handleError(new Error(`Failed to add audio: ${error.message}`))
      throw error
    }
  }

  /**
   * Start audio playback
   */
  private async startPlayback(): Promise<void> {
    if (!this.audioContext || !this.gainNode) {
      return
    }

    if (this.isPlaying) {
      return
    }

    // Resume AudioContext if suspended
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume()
    }

    this.setState('playing')
    this.isPlaying = true

    if (this.callbacks.onPlaybackStart) {
      this.callbacks.onPlaybackStart()
    }

    this.playNextChunk()
  }

  /**
   * Play next audio chunk from buffer
   */
  private async playNextChunk(): Promise<void> {
    if (!this.audioContext || !this.gainNode) {
      this.isPlaying = false
      return
    }

    // Check if we have audio in queue
    if (this.playbackQueue.length === 0) {
      // Check buffer manager as fallback
      if (!this.bufferManager.hasEnoughOutputData()) {
        this.stopPlayback()
        return
      }
    }

    try {
      // Prefer playback queue (has AudioBuffer directly)
      let audioBuffer: AudioBuffer | null = null

      if (this.playbackQueue.length > 0) {
        const item = this.playbackQueue.shift()!
        audioBuffer = item.audioBuffer
      } else {
        // Fallback to buffer manager
        const chunk = this.bufferManager.getOutputChunk()
        if (chunk && chunk.data instanceof ArrayBuffer) {
          audioBuffer = await this.audioContext.decodeAudioData(chunk.data)
        }
      }

      if (!audioBuffer) {
        this.stopPlayback()
        return
      }

      // Create source node
      const source = this.audioContext.createBufferSource()
      source.buffer = audioBuffer
      source.connect(this.gainNode!)

      // Handle playback end
      source.onended = () => {
        // Play next chunk if available
        if (this.playbackQueue.length > 0 || this.bufferManager.hasEnoughOutputData()) {
          this.playNextChunk()
        } else {
          this.stopPlayback()
        }
      }

      // Start playback
      source.start(0)
      this.sourceNode = source
    } catch (error: any) {
      this.handleError(new Error(`Playback error: ${error.message}`))
      this.stopPlayback()
    }
  }

  /**
   * Stop audio playback
   */
  stopPlayback(): void {
    if (this.sourceNode) {
      try {
        this.sourceNode.stop()
      } catch (error) {
        // Source may already be stopped
      }
      this.sourceNode = null
    }

    this.isPlaying = false
    this.setState('stopped')

    if (this.callbacks.onPlaybackEnd) {
      this.callbacks.onPlaybackEnd()
    }
  }

  /**
   * Pause audio playback
   */
  pausePlayback(): void {
    if (this.state !== 'playing') {
      return
    }

    if (this.sourceNode) {
      try {
        this.sourceNode.stop()
      } catch (error) {
        // Source may already be stopped
      }
      this.sourceNode = null
    }

    this.isPlaying = false
    this.setState('paused')
  }

  /**
   * Resume audio playback
   */
  async resumePlayback(): Promise<void> {
    if (this.state !== 'paused') {
      return
    }

    if (this.audioContext && this.audioContext.state === 'suspended') {
      await this.audioContext.resume()
    }

    this.startPlayback()
  }

  /**
   * Set playback volume
   * 
   * @param volume - Volume level (0.0 to 1.0)
   */
  setVolume(volume: number): void {
    if (this.gainNode) {
      this.gainNode.gain.value = Math.max(0, Math.min(1, volume))
    }
  }

  /**
   * Get current playback state
   */
  getState(): 'idle' | 'playing' | 'paused' | 'stopped' {
    return this.state
  }

  /**
   * Check if audio is currently playing
   */
  isCurrentlyPlaying(): boolean {
    return this.isPlaying && this.state === 'playing'
  }

  /**
   * Clear all audio buffers
   */
  clearBuffers(): void {
    this.bufferManager.clearOutputBuffer()
    this.playbackQueue = []
  }

  /**
   * Clean up resources
   */
  async cleanup(): Promise<void> {
    this.stopPlayback()
    this.clearBuffers()

    if (this.gainNode) {
      this.gainNode.disconnect()
      this.gainNode = null
    }

    if (this.audioContext) {
      await this.audioContext.close()
      this.audioContext = null
    }

    this.setState('idle')
  }

  /**
   * Update state and notify callback
   */
  private setState(newState: 'idle' | 'playing' | 'paused' | 'stopped'): void {
    this.state = newState
    
    if (this.callbacks.onStateChange) {
      this.callbacks.onStateChange(newState)
    }
  }

  /**
   * Handle errors
   */
  private handleError(error: Error): void {
    if (this.callbacks.onPlaybackError) {
      this.callbacks.onPlaybackError(error)
    } else {
      console.error('AudioPlaybackService error:', error)
    }
  }
}

/**
 * Check if browser supports audio playback
 */
export function checkPlaybackSupport(): {
  supported: boolean
  audioContext: boolean
  errors: string[]
} {
  const errors: string[] = []

  // Check AudioContext
  const hasAudioContext = !!(window.AudioContext || (window as any).webkitAudioContext)
  if (!hasAudioContext) {
    errors.push('AudioContext API not supported')
  }

  return {
    supported: errors.length === 0,
    audioContext: hasAudioContext,
    errors,
  }
}

