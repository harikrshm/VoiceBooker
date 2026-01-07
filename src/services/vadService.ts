/**
 * Voice Activity Detection (VAD) Service
 * 
 * Server-side service for detecting speech activity in audio chunks.
 * Uses energy-based detection to determine if audio contains speech.
 * 
 * This is a basic VAD implementation. More advanced VAD could use ML models,
 * but for Phase 3, energy-based detection is sufficient.
 */

import { VADResult } from '../types/voice'

/**
 * Voice Activity Detection Service Class
 */
export class VADService {
  private energyThreshold: number
  private silenceThreshold: number

  /**
   * @param energyThreshold - Minimum energy level to consider as speech (default: 0.01)
   * @param silenceThreshold - Maximum energy level to consider as silence (default: 0.001)
   */
  constructor(energyThreshold: number = 0.01, silenceThreshold: number = 0.001) {
    this.energyThreshold = energyThreshold
    this.silenceThreshold = silenceThreshold
  }

  /**
   * Detect voice activity in audio chunk
   * 
   * Analyzes audio data to determine if it contains speech.
   * Uses RMS (Root Mean Square) energy calculation.
   * 
   * @param audioData - Int16Array PCM audio data
   * @returns VADResult with detection result and confidence
   */
  detectVoiceActivity(audioData: Int16Array): VADResult {
    if (audioData.length === 0) {
      return {
        hasSpeech: false,
        confidence: 0,
        energy: 0,
      }
    }

    // Calculate RMS energy
    let sumSquares = 0
    for (let i = 0; i < audioData.length; i++) {
      // Normalize Int16 to [-1, 1] range for energy calculation
      const normalized = audioData[i] / 32767
      sumSquares += normalized * normalized
    }

    const rms = Math.sqrt(sumSquares / audioData.length)
    const energy = rms

    // Determine if speech is present
    const hasSpeech = energy > this.energyThreshold

    // Calculate confidence (0-1) based on energy level
    // Higher energy = higher confidence
    let confidence = 0
    if (hasSpeech) {
      // Confidence increases with energy, capped at 1.0
      confidence = Math.min(1.0, energy / (this.energyThreshold * 2))
    } else {
      // Low confidence for silence
      confidence = Math.max(0, energy / this.silenceThreshold)
    }

    return {
      hasSpeech,
      confidence,
      energy,
    }
  }

  /**
   * Detect voice activity in base64 encoded audio
   * 
   * Decodes base64 audio data and performs VAD.
   * 
   * @param base64Audio - Base64 encoded PCM audio data
   * @returns VADResult with detection result and confidence
   */
  detectVoiceActivityFromBase64(base64Audio: string): VADResult {
    try {
      // Decode base64 to binary
      const binaryString = atob(base64Audio)
      const bytes = new Uint8Array(binaryString.length)
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i)
      }

      // Convert to Int16Array (assuming 16-bit PCM)
      const int16Data = new Int16Array(bytes.buffer)

      return this.detectVoiceActivity(int16Data)
    } catch (error) {
      console.error('Error decoding base64 audio for VAD:', error)
      return {
        hasSpeech: false,
        confidence: 0,
        energy: 0,
      }
    }
  }

  /**
   * Check if audio chunk contains significant speech
   * 
   * Quick check for speech presence (boolean result).
   * 
   * @param audioData - Int16Array PCM audio data
   * @returns true if speech is detected
   */
  hasSpeech(audioData: Int16Array): boolean {
    const result = this.detectVoiceActivity(audioData)
    return result.hasSpeech
  }

  /**
   * Update energy threshold
   * 
   * @param threshold - New energy threshold
   */
  setEnergyThreshold(threshold: number): void {
    if (threshold <= 0) {
      throw new Error('Energy threshold must be greater than 0')
    }
    this.energyThreshold = threshold
  }

  /**
   * Update silence threshold
   * 
   * @param threshold - New silence threshold
   */
  setSilenceThreshold(threshold: number): void {
    if (threshold < 0) {
      throw new Error('Silence threshold must be greater than or equal to 0')
    }
    this.silenceThreshold = threshold
  }

  /**
   * Get current energy threshold
   */
  getEnergyThreshold(): number {
    return this.energyThreshold
  }

  /**
   * Get current silence threshold
   */
  getSilenceThreshold(): number {
    return this.silenceThreshold
  }

  /**
   * Filter audio chunks to keep only those with speech
   * 
   * Useful for preprocessing audio before sending to STT.
   * 
   * @param audioChunks - Array of Int16Array audio chunks
   * @returns Array of audio chunks that contain speech
   */
  filterSpeechChunks(audioChunks: Int16Array[]): Int16Array[] {
    return audioChunks.filter((chunk) => this.hasSpeech(chunk))
  }
}

/**
 * Create a default VAD service instance
 * 
 * @returns VADService with default configuration
 */
export function createVADService(): VADService {
  return new VADService()
}

