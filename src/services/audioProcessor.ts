/**
 * Audio Processor Service
 * 
 * Client-side audio processing utilities for voice agent.
 * Handles conversion from Web Audio API Float32 format to Int16 PCM format
 * required for Groq STT API, including downsampling and encoding.
 * 
 * Processing Flow:
 * Float32 Audio Data → Convert to Int16 PCM → Downsample to 16kHz → Encode to base64
 */

import { STT_AUDIO_FORMAT } from '../types/voice'

/**
 * Convert Float32Array audio data to Int16 PCM format
 * 
 * Web Audio API provides audio as Float32Array with values between -1.0 and 1.0.
 * Groq STT API requires Int16 PCM format with values between -32768 and 32767.
 * 
 * @param float32Data - Float32Array from Web Audio API
 * @returns Int16Array in PCM format
 */
export function convertFloat32ToInt16PCM(float32Data: Float32Array): Int16Array {
  const int16Data = new Int16Array(float32Data.length)
  
  for (let i = 0; i < float32Data.length; i++) {
    // Clamp value to [-1, 1] range
    const clamped = Math.max(-1, Math.min(1, float32Data[i]))
    // Convert to Int16: multiply by 32767 and round
    int16Data[i] = Math.round(clamped * 32767)
  }
  
  return int16Data
}

/**
 * Downsample audio from source sample rate to target sample rate
 * 
 * Uses simple linear interpolation for downsampling.
 * 
 * @param audioData - Int16Array audio data
 * @param sourceSampleRate - Original sample rate (e.g., 44100, 48000)
 * @param targetSampleRate - Target sample rate (e.g., 16000 for STT)
 * @returns Int16Array with downsampled audio
 */
export function downsampleAudio(
  audioData: Int16Array,
  sourceSampleRate: number,
  targetSampleRate: number
): Int16Array {
  if (sourceSampleRate === targetSampleRate) {
    return audioData
  }
  
  if (sourceSampleRate < targetSampleRate) {
    throw new Error(`Cannot upsample audio. Source rate (${sourceSampleRate}) must be >= target rate (${targetSampleRate})`)
  }
  
  const ratio = sourceSampleRate / targetSampleRate
  const outputLength = Math.floor(audioData.length / ratio)
  const output = new Int16Array(outputLength)
  
  for (let i = 0; i < outputLength; i++) {
    const sourceIndex = i * ratio
    const index = Math.floor(sourceIndex)
    const fraction = sourceIndex - index
    
    if (index + 1 < audioData.length) {
      // Linear interpolation
      output[i] = Math.round(
        audioData[index] * (1 - fraction) + audioData[index + 1] * fraction
      )
    } else {
      // Use last sample if out of bounds
      output[i] = audioData[audioData.length - 1]
    }
  }
  
  return output
}

/**
 * Encode Int16 PCM audio data to base64 string
 * 
 * @param pcmData - Int16Array PCM audio data
 * @returns Base64 encoded string
 */
export function encodeAudioToBase64(pcmData: Int16Array): string {
  // Convert Int16Array to ArrayBuffer
  const buffer = pcmData.buffer.slice(
    pcmData.byteOffset,
    pcmData.byteOffset + pcmData.byteLength
  )
  
  // Convert ArrayBuffer to base64
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  
  return btoa(binary)
}

/**
 * Process Float32 audio data for STT: convert to Int16 PCM, downsample, and encode
 * 
 * Complete processing pipeline:
 * 1. Convert Float32 → Int16 PCM
 * 2. Downsample to 16kHz (if needed)
 * 3. Encode to base64
 * 
 * @param float32Data - Float32Array from Web Audio API
 * @param sourceSampleRate - Original sample rate from AudioContext
 * @returns Base64 encoded PCM audio ready for STT API
 */
export function processAudioForSTT(
  float32Data: Float32Array,
  sourceSampleRate: number
): string {
  // Step 1: Convert Float32 to Int16 PCM
  let pcmData = convertFloat32ToInt16PCM(float32Data)
  
  // Step 2: Downsample to 16kHz if needed
  if (sourceSampleRate !== STT_AUDIO_FORMAT.sampleRate) {
    pcmData = downsampleAudio(pcmData, sourceSampleRate, STT_AUDIO_FORMAT.sampleRate)
  }
  
  // Step 3: Encode to base64
  return encodeAudioToBase64(pcmData)
}

/**
 * Basic silence detection
 * 
 * Calculates the RMS (Root Mean Square) energy of the audio signal.
 * Returns true if the energy is below a threshold (indicating silence).
 * 
 * @param float32Data - Float32Array audio data
 * @param threshold - Energy threshold (default: 0.01)
 * @returns true if audio is considered silent
 */
export function detectSilence(
  float32Data: Float32Array,
  threshold: number = 0.01
): boolean {
  if (float32Data.length === 0) {
    return true
  }
  
  // Calculate RMS energy
  let sumSquares = 0
  for (let i = 0; i < float32Data.length; i++) {
    sumSquares += float32Data[i] * float32Data[i]
  }
  
  const rms = Math.sqrt(sumSquares / float32Data.length)
  
  return rms < threshold
}

/**
 * Calculate audio duration in milliseconds
 * 
 * @param sampleCount - Number of audio samples
 * @param sampleRate - Sample rate in Hz
 * @returns Duration in milliseconds
 */
export function calculateAudioDuration(sampleCount: number, sampleRate: number): number {
  return (sampleCount / sampleRate) * 1000
}

/**
 * Validate audio format for STT
 * 
 * Checks if audio meets STT requirements (16kHz, 16-bit, mono)
 * 
 * @param sampleRate - Sample rate to validate
 * @param bitDepth - Bit depth to validate
 * @param channels - Number of channels to validate
 * @returns true if format is valid for STT
 */
export function validateSTTAudioFormat(
  sampleRate: number,
  bitDepth: number,
  channels: number
): boolean {
  return (
    sampleRate === STT_AUDIO_FORMAT.sampleRate &&
    bitDepth === STT_AUDIO_FORMAT.bitDepth &&
    channels === STT_AUDIO_FORMAT.channels
  )
}

/**
 * Create WAV header for raw PCM data
 * 
 * @param sampleRate - The sample rate of the audio
 * @param numberOfChannels - The number of audio channels (1 for mono)
 * @param bitDepth - The bit depth (e.g., 16)
 * @param dataLength - The length of the raw PCM data in bytes
 * @returns A Buffer containing the WAV header
 */
export function createWavHeader(
  sampleRate: number,
  numberOfChannels: number,
  bitDepth: number,
  dataLength: number
): Buffer {
  const headerLength = 44
  const buffer = Buffer.alloc(headerLength)

  const byteRate = sampleRate * numberOfChannels * (bitDepth / 8)
  const blockAlign = numberOfChannels * (bitDepth / 8)

  // RIFF chunk
  buffer.write('RIFF', 0) // ChunkID
  buffer.writeUInt32LE(dataLength + headerLength - 8, 4) // ChunkSize
  buffer.write('WAVE', 8) // Format

  // fmt sub-chunk
  buffer.write('fmt ', 12) // Subchunk1ID
  buffer.writeUInt32LE(16, 16) // Subchunk1Size (16 for PCM)
  buffer.writeUInt16LE(1, 20) // AudioFormat (1 for PCM)
  buffer.writeUInt16LE(numberOfChannels, 22) // NumChannels
  buffer.writeUInt32LE(sampleRate, 24) // SampleRate
  buffer.writeUInt32LE(byteRate, 28) // ByteRate
  buffer.writeUInt16LE(blockAlign, 32) // BlockAlign
  buffer.writeUInt16LE(bitDepth, 34) // BitsPerSample

  // data sub-chunk
  buffer.write('data', 36) // Subchunk2ID
  buffer.writeUInt32LE(dataLength, 40) // Subchunk2Size

  return buffer
}

/**
 * Converts raw Int16 PCM data into a complete WAV audio file (Buffer).
 * 
 * @param int16Data - The Int16Array PCM data
 * @param sampleRate - The sample rate of the audio
 * @param numberOfChannels - The number of audio channels (1 for mono)
 * @param bitDepth - The bit depth (e.g., 16)
 * @returns A Buffer containing the complete WAV file
 */
export function createWavFile(
  int16Data: Int16Array,
  sampleRate: number,
  numberOfChannels: number,
  bitDepth: number
): Buffer {
  const dataBuffer = Buffer.from(int16Data.buffer)
  const headerBuffer = createWavHeader(
    sampleRate,
    numberOfChannels,
    bitDepth,
    dataBuffer.length
  )
  return Buffer.concat([headerBuffer, dataBuffer])
}

