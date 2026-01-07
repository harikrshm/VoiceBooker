/**
 * Unit tests for Audio Processor Service
 */

import {
  convertFloat32ToInt16PCM,
  downsampleAudio,
  encodeAudioToBase64,
  processAudioForSTT,
  detectSilence,
  calculateAudioDuration,
  validateSTTAudioFormat,
} from './audioProcessor'
import { STT_AUDIO_FORMAT } from '../types/voice'

describe('audioProcessor', () => {
  describe('convertFloat32ToInt16PCM', () => {
    it('should convert Float32Array to Int16Array', () => {
      const float32Data = new Float32Array([0.0, 0.5, 1.0, -0.5, -1.0])
      const result = convertFloat32ToInt16PCM(float32Data)

      expect(result).toBeInstanceOf(Int16Array)
      expect(result.length).toBe(5)
      expect(result[0]).toBe(0) // 0.0 → 0
      expect(result[1]).toBe(16383) // 0.5 → ~16383
      expect(result[2]).toBe(32767) // 1.0 → 32767
      expect(result[3]).toBe(-16383) // -0.5 → ~-16383
      expect(result[4]).toBe(-32767) // -1.0 → -32767
    })

    it('should clamp values outside [-1, 1] range', () => {
      const float32Data = new Float32Array([1.5, -2.0, 0.0])
      const result = convertFloat32ToInt16PCM(float32Data)

      expect(result[0]).toBe(32767) // Clamped to 1.0
      expect(result[1]).toBe(-32767) // Clamped to -1.0
      expect(result[2]).toBe(0)
    })

    it('should handle empty array', () => {
      const float32Data = new Float32Array([])
      const result = convertFloat32ToInt16PCM(float32Data)

      expect(result.length).toBe(0)
    })
  })

  describe('downsampleAudio', () => {
    it('should downsample audio from 44.1kHz to 16kHz', () => {
      // Create test data: 1 second of audio at 44.1kHz = 44100 samples
      const sourceSampleRate = 44100
      const targetSampleRate = 16000
      const duration = 1 // 1 second
      const sourceSamples = sourceSampleRate * duration
      const audioData = new Int16Array(sourceSamples)
      
      // Fill with test pattern
      for (let i = 0; i < sourceSamples; i++) {
        audioData[i] = Math.sin(i * 0.1) * 10000
      }

      const result = downsampleAudio(audioData, sourceSampleRate, targetSampleRate)

      expect(result).toBeInstanceOf(Int16Array)
      expect(result.length).toBeLessThanOrEqual(sourceSamples)
      expect(result.length).toBeGreaterThan(0)
    })

    it('should return same data if sample rates are equal', () => {
      const audioData = new Int16Array([100, 200, 300, 400, 500])
      const result = downsampleAudio(audioData, 16000, 16000)

      expect(result).toEqual(audioData)
    })

    it('should throw error if trying to upsample', () => {
      const audioData = new Int16Array([100, 200, 300])
      
      expect(() => {
        downsampleAudio(audioData, 16000, 44100)
      }).toThrow('Cannot upsample audio')
    })

    it('should handle small audio chunks', () => {
      const audioData = new Int16Array([100, 200, 300, 400])
      const result = downsampleAudio(audioData, 48000, 16000)

      expect(result.length).toBeGreaterThan(0)
      expect(result.length).toBeLessThanOrEqual(audioData.length)
    })
  })

  describe('encodeAudioToBase64', () => {
    it('should encode Int16Array to base64 string', () => {
      const pcmData = new Int16Array([100, 200, 300, -100, -200])
      const result = encodeAudioToBase64(pcmData)

      expect(typeof result).toBe('string')
      expect(result.length).toBeGreaterThan(0)
    })

    it('should handle empty array', () => {
      const pcmData = new Int16Array([])
      const result = encodeAudioToBase64(pcmData)

      expect(result).toBe('')
    })

    it('should produce valid base64 string', () => {
      const pcmData = new Int16Array([32767, -32767, 0])
      const result = encodeAudioToBase64(pcmData)

      // Base64 should only contain valid characters
      expect(result).toMatch(/^[A-Za-z0-9+/]*={0,2}$/)
    })
  })

  describe('processAudioForSTT', () => {
    it('should process Float32 audio to base64 for STT', () => {
      const float32Data = new Float32Array([0.1, 0.2, 0.3, -0.1, -0.2])
      const sourceSampleRate = 44100
      
      const result = processAudioForSTT(float32Data, sourceSampleRate)

      expect(typeof result).toBe('string')
      expect(result.length).toBeGreaterThan(0)
    })

    it('should not downsample if already at 16kHz', () => {
      const float32Data = new Float32Array([0.1, 0.2, 0.3])
      const sourceSampleRate = 16000
      
      const result = processAudioForSTT(float32Data, sourceSampleRate)

      expect(typeof result).toBe('string')
    })

    it('should handle different source sample rates', () => {
      const float32Data = new Float32Array([0.1, 0.2, 0.3, 0.4, 0.5])
      
      // Test with 44.1kHz
      const result1 = processAudioForSTT(float32Data, 44100)
      expect(typeof result1).toBe('string')

      // Test with 48kHz
      const result2 = processAudioForSTT(float32Data, 48000)
      expect(typeof result2).toBe('string')
    })

    it('should handle empty audio data', () => {
      const float32Data = new Float32Array([])
      const result = processAudioForSTT(float32Data, 44100)

      expect(result).toBe('')
    })
  })

  describe('detectSilence', () => {
    it('should detect silence in empty array', () => {
      const float32Data = new Float32Array([])
      const result = detectSilence(float32Data)

      expect(result).toBe(true)
    })

    it('should detect silence in low-energy audio', () => {
      const float32Data = new Float32Array([0.001, 0.002, 0.001, 0.001])
      const result = detectSilence(float32Data, 0.01)

      expect(result).toBe(true)
    })

    it('should detect speech in high-energy audio', () => {
      const float32Data = new Float32Array([0.5, 0.6, 0.5, 0.4])
      const result = detectSilence(float32Data, 0.01)

      expect(result).toBe(false)
    })

    it('should use custom threshold', () => {
      const float32Data = new Float32Array([0.05, 0.06, 0.05, 0.04])
      
      const result1 = detectSilence(float32Data, 0.1) // Higher threshold
      expect(result1).toBe(true)

      const result2 = detectSilence(float32Data, 0.01) // Lower threshold
      expect(result2).toBe(false)
    })
  })

  describe('calculateAudioDuration', () => {
    it('should calculate duration correctly', () => {
      const sampleCount = 16000 // 1 second at 16kHz
      const sampleRate = 16000
      const result = calculateAudioDuration(sampleCount, sampleRate)

      expect(result).toBe(1000) // 1000ms = 1 second
    })

    it('should calculate duration for different sample rates', () => {
      const sampleCount = 44100 // 1 second at 44.1kHz
      const sampleRate = 44100
      const result = calculateAudioDuration(sampleCount, sampleRate)

      expect(result).toBe(1000)
    })

    it('should handle fractional durations', () => {
      const sampleCount = 8000 // 0.5 seconds at 16kHz
      const sampleRate = 16000
      const result = calculateAudioDuration(sampleCount, sampleRate)

      expect(result).toBe(500)
    })

    it('should handle zero samples', () => {
      const result = calculateAudioDuration(0, 16000)
      expect(result).toBe(0)
    })
  })

  describe('validateSTTAudioFormat', () => {
    it('should validate correct STT format', () => {
      const result = validateSTTAudioFormat(
        STT_AUDIO_FORMAT.sampleRate,
        STT_AUDIO_FORMAT.bitDepth,
        STT_AUDIO_FORMAT.channels
      )

      expect(result).toBe(true)
    })

    it('should reject incorrect sample rate', () => {
      const result = validateSTTAudioFormat(
        44100, // Wrong sample rate
        STT_AUDIO_FORMAT.bitDepth,
        STT_AUDIO_FORMAT.channels
      )

      expect(result).toBe(false)
    })

    it('should reject incorrect bit depth', () => {
      const result = validateSTTAudioFormat(
        STT_AUDIO_FORMAT.sampleRate,
        24, // Wrong bit depth
        STT_AUDIO_FORMAT.channels
      )

      expect(result).toBe(false)
    })

    it('should reject incorrect channel count', () => {
      const result = validateSTTAudioFormat(
        STT_AUDIO_FORMAT.sampleRate,
        STT_AUDIO_FORMAT.bitDepth,
        2 // Stereo instead of mono
      )

      expect(result).toBe(false)
    })
  })
})

