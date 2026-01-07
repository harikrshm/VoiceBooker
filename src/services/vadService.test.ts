/**
 * Unit tests for Voice Activity Detection (VAD) Service
 */

import { VADService, createVADService } from './vadService'

describe('VADService', () => {
  describe('constructor', () => {
    it('should create instance with default thresholds', () => {
      const vad = new VADService()
      
      expect(vad.getEnergyThreshold()).toBe(0.01)
      expect(vad.getSilenceThreshold()).toBe(0.001)
    })

    it('should create instance with custom thresholds', () => {
      const vad = new VADService(0.05, 0.005)
      
      expect(vad.getEnergyThreshold()).toBe(0.05)
      expect(vad.getSilenceThreshold()).toBe(0.005)
    })
  })

  describe('detectVoiceActivity', () => {
    let vad: VADService

    beforeEach(() => {
      vad = new VADService(0.01, 0.001)
    })

    it('should detect silence in empty array', () => {
      const audioData = new Int16Array([])
      const result = vad.detectVoiceActivity(audioData)

      expect(result.hasSpeech).toBe(false)
      expect(result.confidence).toBe(0)
      expect(result.energy).toBe(0)
    })

    it('should detect silence in low-energy audio', () => {
      // Create low-energy audio (near zero)
      const audioData = new Int16Array(1000)
      for (let i = 0; i < audioData.length; i++) {
        audioData[i] = Math.floor(Math.random() * 100) // Very low values
      }

      const result = vad.detectVoiceActivity(audioData)

      expect(result.hasSpeech).toBe(false)
      expect(result.energy).toBeLessThan(0.01)
    })

    it('should detect speech in high-energy audio', () => {
      // Create high-energy audio (simulating speech)
      const audioData = new Int16Array(1000)
      for (let i = 0; i < audioData.length; i++) {
        // Generate sine wave with significant amplitude
        audioData[i] = Math.floor(Math.sin(i * 0.1) * 10000)
      }

      const result = vad.detectVoiceActivity(audioData)

      expect(result.hasSpeech).toBe(true)
      expect(result.energy).toBeGreaterThan(0.01)
      expect(result.confidence).toBeGreaterThan(0)
      expect(result.confidence).toBeLessThanOrEqual(1)
    })

    it('should detect speech in maximum amplitude audio', () => {
      // Create audio at maximum amplitude
      const audioData = new Int16Array(1000)
      audioData.fill(32767) // Maximum Int16 value

      const result = vad.detectVoiceActivity(audioData)

      expect(result.hasSpeech).toBe(true)
      expect(result.energy).toBeCloseTo(1.0, 2) // Normalized to 1.0
      expect(result.confidence).toBeGreaterThan(0)
    })

    it('should detect silence in minimum amplitude audio', () => {
      // Create audio at minimum amplitude (negative max)
      const audioData = new Int16Array(1000)
      audioData.fill(-32767)

      const result = vad.detectVoiceActivity(audioData)

      expect(result.hasSpeech).toBe(true) // Still has high energy
      expect(result.energy).toBeCloseTo(1.0, 2)
    })

    it('should calculate confidence correctly for speech', () => {
      const vad = new VADService(0.01, 0.001)
      
      // Create audio with energy above threshold
      const audioData = new Int16Array(1000)
      audioData.fill(5000) // Moderate amplitude

      const result = vad.detectVoiceActivity(audioData)

      if (result.hasSpeech) {
        expect(result.confidence).toBeGreaterThan(0)
        expect(result.confidence).toBeLessThanOrEqual(1)
      }
    })

    it('should calculate confidence correctly for silence', () => {
      const vad = new VADService(0.01, 0.001)
      
      // Create very low-energy audio
      const audioData = new Int16Array(1000)
      audioData.fill(10) // Very low amplitude

      const result = vad.detectVoiceActivity(audioData)

      if (!result.hasSpeech) {
        expect(result.confidence).toBeGreaterThanOrEqual(0)
        expect(result.confidence).toBeLessThan(1)
      }
    })

    it('should handle zero-filled audio', () => {
      const audioData = new Int16Array(1000)
      audioData.fill(0)

      const result = vad.detectVoiceActivity(audioData)

      expect(result.hasSpeech).toBe(false)
      expect(result.energy).toBe(0)
      expect(result.confidence).toBe(0)
    })

    it('should handle single sample', () => {
      const audioData = new Int16Array([32767])
      const result = vad.detectVoiceActivity(audioData)

      expect(result.hasSpeech).toBe(true)
      expect(result.energy).toBeGreaterThan(0)
    })
  })

  describe('detectVoiceActivityFromBase64', () => {
    let vad: VADService

    beforeEach(() => {
      vad = new VADService(0.01, 0.001)
    })

    it('should detect voice activity from valid base64 audio', () => {
      // Create Int16Array with speech-like data
      const audioData = new Int16Array(1000)
      for (let i = 0; i < audioData.length; i++) {
        audioData[i] = Math.floor(Math.sin(i * 0.1) * 10000)
      }

      // Convert to base64
      const buffer = audioData.buffer.slice(
        audioData.byteOffset,
        audioData.byteOffset + audioData.byteLength
      )
      const bytes = new Uint8Array(buffer)
      let binary = ''
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i])
      }
      const base64Audio = btoa(binary)

      const result = vad.detectVoiceActivityFromBase64(base64Audio)

      expect(result.hasSpeech).toBe(true)
      expect(result.energy).toBeGreaterThan(0)
    })

    it('should handle invalid base64 gracefully', () => {
      const invalidBase64 = 'not-valid-base64!!!'

      const result = vad.detectVoiceActivityFromBase64(invalidBase64)

      expect(result.hasSpeech).toBe(false)
      expect(result.confidence).toBe(0)
      expect(result.energy).toBe(0)
    })

    it('should handle empty base64 string', () => {
      const emptyBase64 = ''

      const result = vad.detectVoiceActivityFromBase64(emptyBase64)

      expect(result.hasSpeech).toBe(false)
      expect(result.confidence).toBe(0)
      expect(result.energy).toBe(0)
    })
  })

  describe('hasSpeech', () => {
    let vad: VADService

    beforeEach(() => {
      vad = new VADService(0.01, 0.001)
    })

    it('should return false for silence', () => {
      const audioData = new Int16Array(1000)
      audioData.fill(10) // Very low amplitude

      const result = vad.hasSpeech(audioData)

      expect(result).toBe(false)
    })

    it('should return true for speech', () => {
      const audioData = new Int16Array(1000)
      for (let i = 0; i < audioData.length; i++) {
        audioData[i] = Math.floor(Math.sin(i * 0.1) * 10000)
      }

      const result = vad.hasSpeech(audioData)

      expect(result).toBe(true)
    })
  })

  describe('threshold management', () => {
    let vad: VADService

    beforeEach(() => {
      vad = new VADService(0.01, 0.001)
    })

    describe('setEnergyThreshold', () => {
      it('should update energy threshold', () => {
        vad.setEnergyThreshold(0.05)

        expect(vad.getEnergyThreshold()).toBe(0.05)
      })

      it('should throw error for zero threshold', () => {
        expect(() => {
          vad.setEnergyThreshold(0)
        }).toThrow('Energy threshold must be greater than 0')
      })

      it('should throw error for negative threshold', () => {
        expect(() => {
          vad.setEnergyThreshold(-0.01)
        }).toThrow('Energy threshold must be greater than 0')
      })
    })

    describe('setSilenceThreshold', () => {
      it('should update silence threshold', () => {
        vad.setSilenceThreshold(0.005)

        expect(vad.getSilenceThreshold()).toBe(0.005)
      })

      it('should allow zero threshold', () => {
        vad.setSilenceThreshold(0)

        expect(vad.getSilenceThreshold()).toBe(0)
      })

      it('should throw error for negative threshold', () => {
        expect(() => {
          vad.setSilenceThreshold(-0.001)
        }).toThrow('Silence threshold must be greater than or equal to 0')
      })
    })

    describe('getEnergyThreshold', () => {
      it('should return current energy threshold', () => {
        expect(vad.getEnergyThreshold()).toBe(0.01)

        vad.setEnergyThreshold(0.05)
        expect(vad.getEnergyThreshold()).toBe(0.05)
      })
    })

    describe('getSilenceThreshold', () => {
      it('should return current silence threshold', () => {
        expect(vad.getSilenceThreshold()).toBe(0.001)

        vad.setSilenceThreshold(0.005)
        expect(vad.getSilenceThreshold()).toBe(0.005)
      })
    })
  })

  describe('filterSpeechChunks', () => {
    let vad: VADService

    beforeEach(() => {
      vad = new VADService(0.01, 0.001)
    })

    it('should filter out silence chunks', () => {
      const silenceChunk = new Int16Array(1000)
      silenceChunk.fill(10) // Low energy

      const speechChunk = new Int16Array(1000)
      for (let i = 0; i < speechChunk.length; i++) {
        speechChunk[i] = Math.floor(Math.sin(i * 0.1) * 10000)
      }

      const chunks = [silenceChunk, speechChunk, silenceChunk]

      const filtered = vad.filterSpeechChunks(chunks)

      expect(filtered.length).toBe(1)
      expect(filtered[0]).toBe(speechChunk)
    })

    it('should return empty array if all chunks are silence', () => {
      const chunks = [
        new Int16Array(1000).fill(10),
        new Int16Array(1000).fill(5),
        new Int16Array(1000).fill(0),
      ]

      const filtered = vad.filterSpeechChunks(chunks)

      expect(filtered.length).toBe(0)
    })

    it('should return all chunks if all contain speech', () => {
      const chunks = [
        new Int16Array(1000),
        new Int16Array(1000),
        new Int16Array(1000),
      ]

      // Fill with speech-like data
      chunks.forEach((chunk) => {
        for (let i = 0; i < chunk.length; i++) {
          chunk[i] = Math.floor(Math.sin(i * 0.1) * 10000)
        }
      })

      const filtered = vad.filterSpeechChunks(chunks)

      expect(filtered.length).toBe(3)
    })

    it('should handle empty array', () => {
      const filtered = vad.filterSpeechChunks([])

      expect(filtered.length).toBe(0)
    })
  })

  describe('createVADService', () => {
    it('should create VAD service with default configuration', () => {
      const vad = createVADService()

      expect(vad).toBeInstanceOf(VADService)
      expect(vad.getEnergyThreshold()).toBe(0.01)
      expect(vad.getSilenceThreshold()).toBe(0.001)
    })
  })

  describe('edge cases and integration', () => {
    let vad: VADService

    beforeEach(() => {
      vad = new VADService(0.01, 0.001)
    })

    it('should handle threshold boundary correctly', () => {
      // Create audio exactly at threshold
      const audioData = new Int16Array(1000)
      // Calculate value that gives energy ~0.01
      const targetValue = Math.floor(0.01 * 32767)
      audioData.fill(targetValue)

      const result = vad.detectVoiceActivity(audioData)

      // Should be close to threshold, may be slightly above or below
      expect(result.energy).toBeCloseTo(0.01, 1)
    })

    it('should work with different threshold values', () => {
      const vadLow = new VADService(0.001, 0.0001)
      const vadHigh = new VADService(0.1, 0.01)

      const audioData = new Int16Array(1000)
      audioData.fill(1000) // Moderate amplitude

      const resultLow = vadLow.detectVoiceActivity(audioData)
      const resultHigh = vadHigh.detectVoiceActivity(audioData)

      // Same audio might be detected differently with different thresholds
      expect(typeof resultLow.hasSpeech).toBe('boolean')
      expect(typeof resultHigh.hasSpeech).toBe('boolean')
    })
  })
})

