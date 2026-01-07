/**
 * Audio Preprocessor Tests
 * 
 * Unit tests for AssemblyAI audio preprocessing utilities.
 */

import { describe, it, expect } from '@jest/globals'
import {
  convertStereoToMono,
  splitAudioIntoChunks,
  int16ToBuffer,
  validateAssemblyAIFormat,
  preprocessAudioChunk,
  calculateOutputSampleCount,
  calculateChunkDurationMs,
  ASSEMBLYAI_AUDIO_FORMAT,
} from './audioPreprocessor'

describe('audioPreprocessor', () => {
  describe('convertStereoToMono', () => {
    it('should return a copy when input is already mono', () => {
      const monoData = new Float32Array([0.1, 0.2, 0.3, 0.4])
      const result = convertStereoToMono(monoData, 1)
      
      expect(result.length).toBe(monoData.length)
      expect(Array.from(result)).toEqual(Array.from(monoData))
      // Ensure it's a copy, not the same reference
      expect(result).not.toBe(monoData)
    })

    it('should convert stereo to mono by averaging channels', () => {
      // Interleaved stereo: [L0, R0, L1, R1, L2, R2]
      const stereoData = new Float32Array([0.2, 0.4, 0.6, 0.8, 1.0, 0.0])
      const result = convertStereoToMono(stereoData, 2)
      
      expect(result.length).toBe(3) // Half the length
      expect(result[0]).toBeCloseTo(0.3) // (0.2 + 0.4) / 2
      expect(result[1]).toBeCloseTo(0.7) // (0.6 + 0.8) / 2
      expect(result[2]).toBeCloseTo(0.5) // (1.0 + 0.0) / 2
    })

    it('should throw error for unsupported channel count', () => {
      const data = new Float32Array([0.1, 0.2, 0.3])
      
      expect(() => convertStereoToMono(data, 3)).toThrow('Unsupported number of channels')
      expect(() => convertStereoToMono(data, 0)).toThrow('Unsupported number of channels')
    })

    it('should handle empty array', () => {
      const emptyData = new Float32Array([])
      const result = convertStereoToMono(emptyData, 1)
      
      expect(result.length).toBe(0)
    })
  })

  describe('splitAudioIntoChunks', () => {
    it('should split audio into correct number of chunks', () => {
      // 1000 samples, 320 samples per chunk = 4 chunks (320 + 320 + 320 + 40)
      const pcmData = new Int16Array(1000)
      const chunks = splitAudioIntoChunks(pcmData, 320)
      
      expect(chunks.length).toBe(4)
      expect(chunks[0].length).toBe(320)
      expect(chunks[1].length).toBe(320)
      expect(chunks[2].length).toBe(320)
      expect(chunks[3].length).toBe(40) // Remaining samples
    })

    it('should preserve audio data in chunks', () => {
      const pcmData = new Int16Array([100, 200, 300, 400, 500, 600])
      const chunks = splitAudioIntoChunks(pcmData, 320) // Will create 1 chunk with all 6 samples
      
      expect(chunks.length).toBe(1)
      expect(Array.from(chunks[0])).toEqual([100, 200, 300, 400, 500, 600])
    })

    it('should use default chunk size when not specified', () => {
      const pcmData = new Int16Array(ASSEMBLYAI_AUDIO_FORMAT.defaultChunkSamples * 2)
      const chunks = splitAudioIntoChunks(pcmData)
      
      expect(chunks.length).toBe(2)
      expect(chunks[0].length).toBe(ASSEMBLYAI_AUDIO_FORMAT.defaultChunkSamples)
    })

    it('should throw error for chunk size too small', () => {
      const pcmData = new Int16Array(1000)
      
      expect(() => splitAudioIntoChunks(pcmData, 100)).toThrow('too small')
    })

    it('should throw error for chunk size too large', () => {
      const pcmData = new Int16Array(1000)
      
      expect(() => splitAudioIntoChunks(pcmData, 1000)).toThrow('too large')
    })

    it('should handle exact multiple of chunk size', () => {
      const chunkSize = 320
      const pcmData = new Int16Array(chunkSize * 3)
      const chunks = splitAudioIntoChunks(pcmData, chunkSize)
      
      expect(chunks.length).toBe(3)
      chunks.forEach(chunk => {
        expect(chunk.length).toBe(chunkSize)
      })
    })
  })

  describe('int16ToBuffer', () => {
    it('should convert Int16Array to Buffer', () => {
      const pcmData = new Int16Array([100, -100, 32767, -32768])
      const buffer = int16ToBuffer(pcmData)
      
      expect(buffer).toBeInstanceOf(Buffer)
      expect(buffer.length).toBe(pcmData.byteLength) // 4 samples * 2 bytes = 8 bytes
    })

    it('should preserve data in little-endian format', () => {
      const pcmData = new Int16Array([0x0102]) // 258 in decimal
      const buffer = int16ToBuffer(pcmData)
      
      // Little-endian: low byte first
      expect(buffer[0]).toBe(0x02)
      expect(buffer[1]).toBe(0x01)
    })

    it('should handle empty array', () => {
      const pcmData = new Int16Array([])
      const buffer = int16ToBuffer(pcmData)
      
      expect(buffer.length).toBe(0)
    })
  })

  describe('validateAssemblyAIFormat', () => {
    it('should return valid for correct format', () => {
      const result = validateAssemblyAIFormat(16000, 16, 1)
      
      expect(result.isValid).toBe(true)
      expect(result.error).toBeUndefined()
    })

    it('should return error for wrong sample rate', () => {
      const result = validateAssemblyAIFormat(44100, 16, 1)
      
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('Sample rate')
      expect(result.error).toContain('16000Hz')
    })

    it('should return error for wrong bit depth', () => {
      const result = validateAssemblyAIFormat(16000, 24, 1)
      
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('Bit depth')
      expect(result.error).toContain('16-bit')
    })

    it('should return error for stereo', () => {
      const result = validateAssemblyAIFormat(16000, 16, 2)
      
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('mono')
    })

    it('should return multiple errors when multiple issues', () => {
      const result = validateAssemblyAIFormat(44100, 24, 2)
      
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('Sample rate')
      expect(result.error).toContain('Bit depth')
      expect(result.error).toContain('mono')
    })
  })

  describe('preprocessAudioChunk', () => {
    it('should preprocess mono audio at 16kHz (no conversion needed)', () => {
      const float32Data = new Float32Array([0.5, -0.5, 0.25, -0.25])
      const buffer = preprocessAudioChunk(float32Data, 16000, 1)
      
      expect(buffer).toBeInstanceOf(Buffer)
      expect(buffer.length).toBe(float32Data.length * 2) // 4 samples * 2 bytes
    })

    it('should convert stereo to mono', () => {
      // Stereo: 4 interleaved samples = 2 mono samples
      const stereoData = new Float32Array([0.2, 0.4, 0.6, 0.8])
      const buffer = preprocessAudioChunk(stereoData, 16000, 2)
      
      expect(buffer).toBeInstanceOf(Buffer)
      expect(buffer.length).toBe(4) // 2 mono samples * 2 bytes
    })

    it('should downsample from 48kHz to 16kHz', () => {
      // 48kHz to 16kHz = 3:1 ratio
      const samples48k = new Float32Array(480) // 10ms at 48kHz
      samples48k.fill(0.5)
      
      const buffer = preprocessAudioChunk(samples48k, 48000, 1)
      
      // Expected: 480 / 3 = 160 samples = 320 bytes
      expect(buffer.length).toBe(320)
    })

    it('should handle combined stereo and downsampling', () => {
      // Stereo 48kHz: 960 samples (480 per channel)
      // After mono: 480 samples
      // After downsample (3:1): 160 samples
      const stereo48k = new Float32Array(960)
      stereo48k.fill(0.3)
      
      const buffer = preprocessAudioChunk(stereo48k, 48000, 2)
      
      expect(buffer.length).toBe(320) // 160 samples * 2 bytes
    })
  })

  describe('calculateOutputSampleCount', () => {
    it('should return same count for mono 16kHz', () => {
      const result = calculateOutputSampleCount(1000, 16000, 1)
      expect(result).toBe(1000)
    })

    it('should halve count for stereo input', () => {
      const result = calculateOutputSampleCount(1000, 16000, 2)
      expect(result).toBe(500)
    })

    it('should reduce count for downsampling', () => {
      // 48kHz to 16kHz = 3:1 ratio
      const result = calculateOutputSampleCount(3000, 48000, 1)
      expect(result).toBe(1000)
    })

    it('should handle combined stereo and downsampling', () => {
      // Stereo 48kHz: 6000 samples
      // After mono: 3000 samples
      // After downsample (3:1): 1000 samples
      const result = calculateOutputSampleCount(6000, 48000, 2)
      expect(result).toBe(1000)
    })
  })

  describe('calculateChunkDurationMs', () => {
    it('should calculate duration for 320 samples (20ms)', () => {
      const duration = calculateChunkDurationMs(320)
      expect(duration).toBe(20)
    })

    it('should calculate duration for 640 samples (40ms)', () => {
      const duration = calculateChunkDurationMs(640)
      expect(duration).toBe(40)
    })

    it('should calculate duration for default chunk size (30ms)', () => {
      const duration = calculateChunkDurationMs(ASSEMBLYAI_AUDIO_FORMAT.defaultChunkSamples)
      expect(duration).toBe(30)
    })
  })

  describe('ASSEMBLYAI_AUDIO_FORMAT', () => {
    it('should have correct constants', () => {
      expect(ASSEMBLYAI_AUDIO_FORMAT.sampleRate).toBe(16000)
      expect(ASSEMBLYAI_AUDIO_FORMAT.bitDepth).toBe(16)
      expect(ASSEMBLYAI_AUDIO_FORMAT.channels).toBe(1)
      expect(ASSEMBLYAI_AUDIO_FORMAT.minChunkDurationMs).toBe(20)
      expect(ASSEMBLYAI_AUDIO_FORMAT.maxChunkDurationMs).toBe(40)
      expect(ASSEMBLYAI_AUDIO_FORMAT.minChunkSamples).toBe(320)
      expect(ASSEMBLYAI_AUDIO_FORMAT.maxChunkSamples).toBe(640)
      expect(ASSEMBLYAI_AUDIO_FORMAT.defaultChunkSamples).toBe(480)
    })
  })
})

