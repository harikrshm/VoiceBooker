/**
 * Audio Preprocessor Service
 * 
 * Audio preprocessing utilities specifically for AssemblyAI streaming ASR.
 * Handles conversion from Web Audio API Float32 format to PCM16 format
 * required by AssemblyAI, including downsampling, mono conversion, and chunking.
 * 
 * AssemblyAI Requirements:
 * - Encoding: PCM16 (signed 16-bit little-endian)
 * - Sample Rate: 16000 Hz
 * - Channels: Mono (1 channel)
 * - Chunk Size: 20-40ms (320-640 samples at 16kHz)
 * 
 * Processing Flow:
 * Float32 Audio Data → Stereo to Mono → Convert to Int16 PCM → Downsample to 16kHz → Chunk
 */

// Re-export existing functions from audioProcessor for convenience
export {
  convertFloat32ToInt16PCM,
  downsampleAudio,
  encodeAudioToBase64,
  processAudioForSTT,
  detectSilence,
  calculateAudioDuration,
  validateSTTAudioFormat,
  createWavHeader,
  createWavFile,
} from './audioProcessor'

/**
 * AssemblyAI audio format requirements
 */
export const ASSEMBLYAI_AUDIO_FORMAT = {
  sampleRate: 16000,
  bitDepth: 16,
  channels: 1,
  // Recommended chunk duration in milliseconds (20-40ms)
  minChunkDurationMs: 20,
  maxChunkDurationMs: 40,
  // Samples per chunk at 16kHz
  minChunkSamples: 320,  // 20ms * 16 samples/ms
  maxChunkSamples: 640,  // 40ms * 16 samples/ms
  defaultChunkSamples: 480, // 30ms * 16 samples/ms (middle ground)
} as const

/**
 * Convert stereo Float32 audio to mono
 * 
 * Averages left and right channels to create mono audio.
 * If input is already mono, returns a copy of the input.
 * 
 * @param float32Data - Float32Array from Web Audio API (interleaved stereo or mono)
 * @param channels - Number of channels in the input (1 for mono, 2 for stereo)
 * @returns Float32Array with mono audio
 */
export function convertStereoToMono(
  float32Data: Float32Array,
  channels: number
): Float32Array {
  if (channels === 1) {
    // Already mono, return a copy
    return new Float32Array(float32Data)
  }

  if (channels !== 2) {
    throw new Error(`Unsupported number of channels: ${channels}. Expected 1 (mono) or 2 (stereo).`)
  }

  // Stereo to mono: average left and right channels
  const monoLength = Math.floor(float32Data.length / 2)
  const monoData = new Float32Array(monoLength)

  for (let i = 0; i < monoLength; i++) {
    const leftSample = float32Data[i * 2]
    const rightSample = float32Data[i * 2 + 1]
    monoData[i] = (leftSample + rightSample) / 2
  }

  return monoData
}

/**
 * Split audio buffer into chunks of specified duration
 * 
 * Splits PCM16 audio data into chunks suitable for streaming to AssemblyAI.
 * Default chunk size is 30ms (480 samples at 16kHz).
 * 
 * @param pcmData - Int16Array PCM audio data at 16kHz
 * @param chunkSamples - Number of samples per chunk (default: 480 = 30ms)
 * @returns Array of Int16Array chunks
 */
export function splitAudioIntoChunks(
  pcmData: Int16Array,
  chunkSamples: number = ASSEMBLYAI_AUDIO_FORMAT.defaultChunkSamples
): Int16Array[] {
  if (chunkSamples < ASSEMBLYAI_AUDIO_FORMAT.minChunkSamples) {
    throw new Error(
      `Chunk size ${chunkSamples} is too small. Minimum: ${ASSEMBLYAI_AUDIO_FORMAT.minChunkSamples} samples (${ASSEMBLYAI_AUDIO_FORMAT.minChunkDurationMs}ms)`
    )
  }

  if (chunkSamples > ASSEMBLYAI_AUDIO_FORMAT.maxChunkSamples) {
    throw new Error(
      `Chunk size ${chunkSamples} is too large. Maximum: ${ASSEMBLYAI_AUDIO_FORMAT.maxChunkSamples} samples (${ASSEMBLYAI_AUDIO_FORMAT.maxChunkDurationMs}ms)`
    )
  }

  const chunks: Int16Array[] = []
  let offset = 0

  while (offset < pcmData.length) {
    const remaining = pcmData.length - offset
    const currentChunkSize = Math.min(chunkSamples, remaining)
    
    // Create a new chunk
    const chunk = new Int16Array(currentChunkSize)
    for (let i = 0; i < currentChunkSize; i++) {
      chunk[i] = pcmData[offset + i]
    }
    
    chunks.push(chunk)
    offset += currentChunkSize
  }

  return chunks
}

/**
 * Convert Int16Array to Buffer for WebSocket transmission
 * 
 * AssemblyAI expects binary PCM16 data in little-endian format.
 * 
 * @param pcmData - Int16Array PCM audio data
 * @returns Buffer containing PCM16 data
 */
export function int16ToBuffer(pcmData: Int16Array): Buffer {
  // Int16Array is already in the correct format (little-endian on most systems)
  return Buffer.from(pcmData.buffer, pcmData.byteOffset, pcmData.byteLength)
}

/**
 * Validate audio format for AssemblyAI
 * 
 * Checks if audio meets AssemblyAI requirements (16kHz, 16-bit, mono)
 * 
 * @param sampleRate - Sample rate to validate
 * @param bitDepth - Bit depth to validate
 * @param channels - Number of channels to validate
 * @returns Object with isValid boolean and error message if invalid
 */
export function validateAssemblyAIFormat(
  sampleRate: number,
  bitDepth: number,
  channels: number
): { isValid: boolean; error?: string } {
  const errors: string[] = []

  if (sampleRate !== ASSEMBLYAI_AUDIO_FORMAT.sampleRate) {
    errors.push(`Sample rate must be ${ASSEMBLYAI_AUDIO_FORMAT.sampleRate}Hz, got ${sampleRate}Hz`)
  }

  if (bitDepth !== ASSEMBLYAI_AUDIO_FORMAT.bitDepth) {
    errors.push(`Bit depth must be ${ASSEMBLYAI_AUDIO_FORMAT.bitDepth}-bit, got ${bitDepth}-bit`)
  }

  if (channels !== ASSEMBLYAI_AUDIO_FORMAT.channels) {
    errors.push(`Must be mono (${ASSEMBLYAI_AUDIO_FORMAT.channels} channel), got ${channels} channels`)
  }

  if (errors.length > 0) {
    return { isValid: false, error: errors.join('; ') }
  }

  return { isValid: true }
}

/**
 * Complete preprocessing pipeline for AssemblyAI
 * 
 * Processes raw Float32 audio from Web Audio API into PCM16 chunks
 * ready for streaming to AssemblyAI.
 * 
 * Pipeline:
 * 1. Convert stereo to mono (if needed)
 * 2. Convert Float32 to Int16 PCM
 * 3. Downsample to 16kHz (if needed)
 * 4. Split into chunks
 * 
 * @param float32Data - Float32Array from Web Audio API
 * @param sourceSampleRate - Original sample rate from AudioContext
 * @param sourceChannels - Number of channels (1 for mono, 2 for stereo)
 * @param chunkSamples - Samples per chunk (default: 480 = 30ms)
 * @returns Array of Buffer chunks ready for WebSocket transmission
 */
export function preprocessAudioForAssemblyAI(
  float32Data: Float32Array,
  sourceSampleRate: number,
  sourceChannels: number = 1,
  chunkSamples: number = ASSEMBLYAI_AUDIO_FORMAT.defaultChunkSamples
): Buffer[] {
  // Import functions from audioProcessor
  const { convertFloat32ToInt16PCM, downsampleAudio } = require('./audioProcessor')

  // Step 1: Convert stereo to mono if needed
  let monoData = float32Data
  if (sourceChannels === 2) {
    monoData = convertStereoToMono(float32Data, sourceChannels)
  }

  // Step 2: Convert Float32 to Int16 PCM
  let pcmData = convertFloat32ToInt16PCM(monoData)

  // Step 3: Downsample to 16kHz if needed
  if (sourceSampleRate !== ASSEMBLYAI_AUDIO_FORMAT.sampleRate) {
    pcmData = downsampleAudio(pcmData, sourceSampleRate, ASSEMBLYAI_AUDIO_FORMAT.sampleRate)
  }

  // Step 4: Split into chunks
  const chunks = splitAudioIntoChunks(pcmData, chunkSamples)

  // Step 5: Convert to Buffers for WebSocket transmission
  return chunks.map(chunk => int16ToBuffer(chunk))
}

/**
 * Preprocess a single audio chunk for AssemblyAI (no splitting)
 * 
 * Use this when you already have appropriately sized chunks from
 * the audio capture service.
 * 
 * @param float32Data - Float32Array from Web Audio API
 * @param sourceSampleRate - Original sample rate from AudioContext
 * @param sourceChannels - Number of channels (1 for mono, 2 for stereo)
 * @returns Buffer ready for WebSocket transmission
 */
export function preprocessAudioChunk(
  float32Data: Float32Array,
  sourceSampleRate: number,
  sourceChannels: number = 1
): Buffer {
  // Import functions from audioProcessor
  const { convertFloat32ToInt16PCM, downsampleAudio } = require('./audioProcessor')

  // Step 1: Convert stereo to mono if needed
  let monoData = float32Data
  if (sourceChannels === 2) {
    monoData = convertStereoToMono(float32Data, sourceChannels)
  }

  // Step 2: Convert Float32 to Int16 PCM
  let pcmData = convertFloat32ToInt16PCM(monoData)

  // Step 3: Downsample to 16kHz if needed
  if (sourceSampleRate !== ASSEMBLYAI_AUDIO_FORMAT.sampleRate) {
    pcmData = downsampleAudio(pcmData, sourceSampleRate, ASSEMBLYAI_AUDIO_FORMAT.sampleRate)
  }

  // Step 4: Convert to Buffer for WebSocket transmission
  return int16ToBuffer(pcmData)
}

/**
 * Calculate the expected output sample count after preprocessing
 * 
 * Useful for estimating buffer sizes and chunk counts.
 * 
 * @param inputSamples - Number of input samples
 * @param sourceSampleRate - Original sample rate
 * @param sourceChannels - Number of input channels
 * @returns Expected number of output samples at 16kHz mono
 */
export function calculateOutputSampleCount(
  inputSamples: number,
  sourceSampleRate: number,
  sourceChannels: number
): number {
  // Account for stereo to mono conversion
  const monoSamples = sourceChannels === 2 ? inputSamples / 2 : inputSamples
  
  // Account for downsampling
  const ratio = sourceSampleRate / ASSEMBLYAI_AUDIO_FORMAT.sampleRate
  return Math.floor(monoSamples / ratio)
}

/**
 * Calculate chunk duration in milliseconds
 * 
 * @param chunkSamples - Number of samples in chunk
 * @returns Duration in milliseconds
 */
export function calculateChunkDurationMs(chunkSamples: number): number {
  return (chunkSamples / ASSEMBLYAI_AUDIO_FORMAT.sampleRate) * 1000
}

