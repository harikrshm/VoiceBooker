/**
 * Audio Buffer Manager Service
 * 
 * Manages audio buffers for input (microphone) and output (playback) streams.
 * Prevents buffer overflow and underflow, and manages buffer lifecycle.
 * 
 * Buffer Configuration:
 * - Input buffer: 200-300ms chunks (optimal for Whisper API)
 * - Output buffer: 2-3 seconds of audio (prevent underflow during playback)
 */

import { DEFAULT_AUDIO_BUFFER_CONFIG, AudioBufferConfig, AudioChunk } from '../types/voice'

/**
 * Audio Buffer Manager Class
 * 
 * Manages separate buffers for input (recording) and output (playback) audio streams.
 */
export class AudioBufferManager {
  private inputBuffer: Float32Array[] = []
  private outputBuffer: AudioChunk[] = []
  private config: AudioBufferConfig
  private inputBufferDuration: number = 0 // milliseconds
  private outputBufferDuration: number = 0 // milliseconds

  constructor(config: AudioBufferConfig = DEFAULT_AUDIO_BUFFER_CONFIG) {
    this.config = config
  }

  /**
   * Add audio chunk to input buffer
   * 
   * @param audioData - Float32Array audio data from microphone
   * @param sampleRate - Sample rate of the audio
   * @throws Error if buffer overflow would occur
   */
  addToInputBuffer(audioData: Float32Array, sampleRate: number): void {
    const duration = this.calculateDuration(audioData.length, sampleRate)
    
    // Check for overflow
    if (this.inputBufferDuration + duration > this.config.maxBufferSize) {
      throw new Error(
        `Input buffer overflow: ${this.inputBufferDuration + duration}ms exceeds max ${this.config.maxBufferSize}ms`
      )
    }
    
    this.inputBuffer.push(audioData)
    this.inputBufferDuration += duration
  }

  /**
   * Get and clear input buffer chunk (200-300ms)
   * 
   * Returns audio data when buffer reaches target size (200-300ms).
   * Clears the returned chunk from the buffer.
   * 
   * @param sampleRate - Sample rate of the audio
   * @returns Float32Array of audio data if buffer is ready, null otherwise
   */
  getInputChunk(sampleRate: number): Float32Array | null {
    // Check if we have enough data for a chunk (200-300ms, use average 250ms)
    if (this.inputBufferDuration < this.config.inputBufferSize) {
      return null
    }
    
    // Calculate target sample count for chunk
    const targetSamples = Math.floor(
      (this.config.inputBufferSize / 1000) * sampleRate
    )
    
    let collectedSamples = 0
    const chunks: Float32Array[] = []
    let collectedDuration = 0
    
    // Collect chunks until we reach target size
    while (
      collectedSamples < targetSamples &&
      this.inputBuffer.length > 0 &&
      collectedDuration < this.config.inputBufferSize
    ) {
      const chunk = this.inputBuffer.shift()!
      chunks.push(chunk)
      const chunkDuration = this.calculateDuration(chunk.length, sampleRate)
      collectedSamples += chunk.length
      collectedDuration += chunkDuration
      this.inputBufferDuration -= chunkDuration
    }
    
    if (chunks.length === 0) {
      return null
    }
    
    // Concatenate all chunks into single Float32Array
    const result = new Float32Array(collectedSamples)
    let offset = 0
    for (const chunk of chunks) {
      result.set(chunk, offset)
      offset += chunk.length
    }
    
    return result
  }

  /**
   * Add audio chunk to output buffer
   * 
   * @param audioData - AudioChunk with audio data for playback
   * @throws Error if buffer overflow would occur
   */
  addToOutputBuffer(audioData: AudioChunk): void {
    // Check for overflow
    if (this.outputBufferDuration + audioData.duration > this.config.maxBufferSize) {
      throw new Error(
        `Output buffer overflow: ${this.outputBufferDuration + audioData.duration}ms exceeds max ${this.config.maxBufferSize}ms`
      )
    }
    
    this.outputBuffer.push(audioData)
    this.outputBufferDuration += audioData.duration
  }

  /**
   * Get audio chunk from output buffer for playback
   * 
   * Returns chunk when buffer has minimum required data (to prevent underflow).
   * 
   * @returns AudioChunk if buffer is ready, null otherwise
   */
  getOutputChunk(): AudioChunk | null {
    // Check if we have minimum buffer to prevent underflow
    if (this.outputBufferDuration < this.config.minBufferSize) {
      return null
    }
    
    // Return the oldest chunk (FIFO)
    const chunk = this.outputBuffer.shift()
    if (chunk) {
      this.outputBufferDuration -= chunk.duration
    }
    
    return chunk || null
  }

  /**
   * Check if output buffer has enough data for smooth playback
   * 
   * @returns true if buffer has minimum required data
   */
  hasEnoughOutputData(): boolean {
    return this.outputBufferDuration >= this.config.minBufferSize
  }

  /**
   * Check if input buffer has enough data for a chunk
   * 
   * @returns true if buffer has enough data for processing
   */
  hasEnoughInputData(): boolean {
    return this.inputBufferDuration >= this.config.inputBufferSize
  }

  /**
   * Clear input buffer
   */
  clearInputBuffer(): void {
    this.inputBuffer = []
    this.inputBufferDuration = 0
  }

  /**
   * Clear output buffer
   */
  clearOutputBuffer(): void {
    this.outputBuffer = []
    this.outputBufferDuration = 0
  }

  /**
   * Clear all buffers (input and output)
   */
  clearAllBuffers(): void {
    this.clearInputBuffer()
    this.clearOutputBuffer()
  }

  /**
   * Get current input buffer size in milliseconds
   */
  getInputBufferSize(): number {
    return this.inputBufferDuration
  }

  /**
   * Get current output buffer size in milliseconds
   */
  getOutputBufferSize(): number {
    return this.outputBufferDuration
  }

  /**
   * Get input buffer chunk count
   */
  getInputBufferChunkCount(): number {
    return this.inputBuffer.length
  }

  /**
   * Get output buffer chunk count
   */
  getOutputBufferChunkCount(): number {
    return this.outputBuffer.length
  }

  /**
   * Calculate audio duration in milliseconds
   * 
   * @param sampleCount - Number of samples
   * @param sampleRate - Sample rate in Hz
   * @returns Duration in milliseconds
   */
  private calculateDuration(sampleCount: number, sampleRate: number): number {
    return (sampleCount / sampleRate) * 1000
  }

  /**
   * Update buffer configuration
   * 
   * @param config - New buffer configuration
   */
  updateConfig(config: Partial<AudioBufferConfig>): void {
    this.config = { ...this.config, ...config }
  }
}

