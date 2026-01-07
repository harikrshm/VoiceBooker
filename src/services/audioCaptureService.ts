/**
 * Audio Capture Service
 * 
 * Client-side service for capturing audio from microphone using Web Audio API.
 * Handles MediaStream, AudioContext, and audio chunking for real-time processing.
 * 
 * Flow:
 * 1. Request microphone access via MediaStream API
 * 2. Create AudioContext for processing
 * 3. Capture audio in chunks (200-300ms)
 * 4. Process chunks using audioProcessor
 */

import {
  convertFloat32ToInt16PCM,
  downsampleAudio,
  processAudioForSTT,
} from './audioProcessor'
import { STT_AUDIO_FORMAT } from '../types/voice'
import { AudioBufferManager } from './audioBufferManager'

/**
 * Audio Capture Configuration
 */
export interface AudioCaptureConfig {
  sampleRate: number // AudioContext sample rate (typically 44100 or 48000)
  chunkSizeMs: number // Size of audio chunks in milliseconds (200-300ms)
  enableVAD?: boolean // Enable Voice Activity Detection (future use)
}

/**
 * Audio Capture Callbacks
 */
export interface AudioCaptureCallbacks {
  onAudioChunk?: (audioData: Float32Array, timestamp: number) => void
  onProcessedChunk?: (base64Audio: string, timestamp: number) => void
  onError?: (error: Error) => void
  onStateChange?: (state: 'idle' | 'recording' | 'paused' | 'stopped') => void
}

/**
 * Audio Capture Service Class
 */
export class AudioCaptureService {
  private config: AudioCaptureConfig
  private callbacks: AudioCaptureCallbacks
  private mediaStream: MediaStream | null = null
  private audioContext: AudioContext | null = null
  private sourceNode: MediaStreamAudioSourceNode | null = null
  private processorNode: ScriptProcessorNode | null = null
  private bufferManager: AudioBufferManager
  private state: 'idle' | 'recording' | 'paused' | 'stopped' = 'idle'
  private isProcessing: boolean = false

  constructor(
    config: Partial<AudioCaptureConfig> = {},
    callbacks: AudioCaptureCallbacks = {}
  ) {
    this.config = {
      sampleRate: 44100, // Default browser sample rate
      chunkSizeMs: 250, // 250ms chunks (average of 200-300ms)
      enableVAD: false,
      ...config,
    }
    this.callbacks = callbacks
    this.bufferManager = new AudioBufferManager()
  }

  /**
   * Request microphone access and initialize audio capture
   * 
   * @returns Promise resolving when microphone is ready
   * @throws Error if microphone access is denied or unavailable
   */
  async initialize(): Promise<void> {
    try {
      // Request microphone access
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1, // Mono
          sampleRate: this.config.sampleRate,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })

      // Create AudioContext
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: this.config.sampleRate,
      })

      // Create source node from MediaStream
      this.sourceNode = this.audioContext.createMediaStreamSource(this.mediaStream)

      // Create ScriptProcessorNode for audio processing
      // Note: ScriptProcessorNode is deprecated but still widely supported
      // For production, consider using AudioWorklet (more modern)
      // createScriptProcessor requires buffer size to be a power of 2 between 256 and 16384
      const calculatedSize = Math.floor(
        (this.config.sampleRate * this.config.chunkSizeMs) / 1000
      )
      const bufferSize = this.roundToPowerOf2(calculatedSize)
      
      this.processorNode = this.audioContext.createScriptProcessor(bufferSize, 1, 1)

      // Set up audio processing callback
      this.processorNode.onaudioprocess = (event) => {
        if (this.state !== 'recording' || this.isProcessing) {
          return
        }

        const inputBuffer = event.inputBuffer
        const inputData = inputBuffer.getChannelData(0) // Mono channel

        // Process audio chunk
        this.processAudioChunk(inputData, event.playbackTime)
      }

      // Connect nodes
      this.sourceNode.connect(this.processorNode)
      this.processorNode.connect(this.audioContext.destination)

      this.setState('idle')
    } catch (error: any) {
      const errorMessage = error.message || 'Failed to initialize audio capture'
      this.handleError(new Error(errorMessage))
      throw error
    }
  }

  /**
   * Start recording audio
   */
  async startRecording(): Promise<void> {
    if (!this.audioContext || !this.processorNode) {
      throw new Error('Audio capture not initialized. Call initialize() first.')
    }

    if (this.state === 'recording') {
      return // Already recording
    }

    // Resume AudioContext if suspended
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume()
    }

    this.bufferManager.clearInputBuffer()
    this.setState('recording')
  }

  /**
   * Stop recording audio
   */
  stopRecording(): void {
    if (this.state !== 'recording') {
      return
    }

    this.setState('stopped')
    
    // Process any remaining buffered audio
    this.flushBuffer()
  }

  /**
   * Pause recording (keep stream active)
   */
  pauseRecording(): void {
    if (this.state !== 'recording') {
      return
    }

    this.setState('paused')
  }

  /**
   * Resume recording after pause
   */
  async resumeRecording(): Promise<void> {
    if (this.state !== 'paused') {
      return
    }

    if (this.audioContext && this.audioContext.state === 'suspended') {
      await this.audioContext.resume()
    }

    this.setState('recording')
  }

  /**
   * Clean up resources and stop all audio capture
   */
  async cleanup(): Promise<void> {
    this.stopRecording()

    // Disconnect audio nodes
    if (this.processorNode) {
      this.processorNode.disconnect()
      this.processorNode = null
    }

    if (this.sourceNode) {
      this.sourceNode.disconnect()
      this.sourceNode = null
    }

    // Stop media stream tracks
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((track) => track.stop())
      this.mediaStream = null
    }

    // Close AudioContext
    if (this.audioContext) {
      await this.audioContext.close()
      this.audioContext = null
    }

    this.bufferManager.clearAllBuffers()
    this.setState('idle')
  }

  /**
   * Get current recording state
   */
  getState(): 'idle' | 'recording' | 'paused' | 'stopped' {
    return this.state
  }

  /**
   * Check if microphone is currently active
   */
  isRecording(): boolean {
    return this.state === 'recording'
  }

  /**
   * Process audio chunk
   */
  private processAudioChunk(audioData: Float32Array, timestamp: number): void {
    if (this.isProcessing) {
      return
    }

    this.isProcessing = true

    try {
      // Add to buffer manager
      this.bufferManager.addToInputBuffer(audioData, this.config.sampleRate)

      // Call raw audio callback
      if (this.callbacks.onAudioChunk) {
        this.callbacks.onAudioChunk(audioData, timestamp)
      }

      // Check if we have enough data for a chunk
      if (this.bufferManager.hasEnoughInputData()) {
        const chunk = this.bufferManager.getInputChunk(this.config.sampleRate)
        
        if (chunk) {
          // Process chunk for STT
          const base64Audio = processAudioForSTT(chunk, this.config.sampleRate)

          // Call processed chunk callback
          if (this.callbacks.onProcessedChunk) {
            this.callbacks.onProcessedChunk(base64Audio, timestamp)
          }
        }
      }
    } catch (error: any) {
      this.handleError(error)
    } finally {
      this.isProcessing = false
    }
  }

  /**
   * Flush remaining audio from buffer
   */
  private flushBuffer(): void {
    try {
      while (this.bufferManager.hasEnoughInputData()) {
        const chunk = this.bufferManager.getInputChunk(this.config.sampleRate)
        
        if (chunk) {
          const base64Audio = processAudioForSTT(chunk, this.config.sampleRate)
          
          if (this.callbacks.onProcessedChunk) {
            this.callbacks.onProcessedChunk(base64Audio, Date.now())
          }
        } else {
          break
        }
      }
    } catch (error: any) {
      this.handleError(error)
    }
  }

  /**
   * Round a number to the nearest power of 2 within valid range for createScriptProcessor
   * Valid range: 256, 512, 1024, 2048, 4096, 8192, 16384
   * 
   * @param value - The value to round
   * @returns Nearest power of 2 between 256 and 16384
   */
  private roundToPowerOf2(value: number): number {
    const min = 256
    const max = 16384
    
    // Clamp to valid range
    if (value <= min) return min
    if (value >= max) return max
    
    // Find nearest power of 2
    const power = Math.floor(Math.log2(value))
    const lower = Math.pow(2, power)
    const upper = Math.pow(2, power + 1)
    
    // Return the closer value
    return (value - lower < upper - value) ? lower : upper
  }

  /**
   * Update state and notify callback
   */
  private setState(newState: 'idle' | 'recording' | 'paused' | 'stopped'): void {
    this.state = newState
    
    if (this.callbacks.onStateChange) {
      this.callbacks.onStateChange(newState)
    }
  }

  /**
   * Handle errors
   */
  private handleError(error: Error): void {
    if (this.callbacks.onError) {
      this.callbacks.onError(error)
    } else {
      console.error('AudioCaptureService error:', error)
    }
  }
}

/**
 * Check if browser supports required audio APIs
 */
export function checkAudioSupport(): {
  supported: boolean
  mediaDevices: boolean
  audioContext: boolean
  errors: string[]
} {
  const errors: string[] = []

  // Check MediaDevices API
  const hasMediaDevices = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
  if (!hasMediaDevices) {
    errors.push('MediaDevices API not supported')
  }

  // Check AudioContext
  const hasAudioContext = !!(window.AudioContext || (window as any).webkitAudioContext)
  if (!hasAudioContext) {
    errors.push('AudioContext API not supported')
  }

  return {
    supported: errors.length === 0,
    mediaDevices: hasMediaDevices,
    audioContext: hasAudioContext,
    errors,
  }
}

/**
 * Request microphone permission
 * 
 * @returns Promise resolving to permission status
 */
export async function requestMicrophonePermission(): Promise<{
  granted: boolean
  error?: string
}> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    // Stop the stream immediately - we just wanted to check permission
    stream.getTracks().forEach((track) => track.stop())
    
    return { granted: true }
  } catch (error: any) {
    return {
      granted: false,
      error: error.message || 'Microphone permission denied',
    }
  }
}

