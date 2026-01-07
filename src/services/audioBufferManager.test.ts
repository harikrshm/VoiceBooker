/**
 * Unit tests for Audio Buffer Manager Service
 */

import { AudioBufferManager } from './audioBufferManager'
import { AudioBufferConfig, AudioChunk, DEFAULT_AUDIO_BUFFER_CONFIG } from '../types/voice'

describe('AudioBufferManager', () => {
  let bufferManager: AudioBufferManager
  const sampleRate = 16000 // 16kHz

  beforeEach(() => {
    bufferManager = new AudioBufferManager()
  })

  describe('constructor', () => {
    it('should create instance with default config', () => {
      const manager = new AudioBufferManager()
      expect(manager.getInputBufferSize()).toBe(0)
      expect(manager.getOutputBufferSize()).toBe(0)
    })

    it('should create instance with custom config', () => {
      const customConfig: AudioBufferConfig = {
        inputBufferSize: 300,
        outputBufferSize: 3000,
        maxBufferSize: 15000,
        minBufferSize: 600,
      }
      const manager = new AudioBufferManager(customConfig)
      expect(manager).toBeInstanceOf(AudioBufferManager)
    })
  })

  describe('input buffer management', () => {
    it('should add audio data to input buffer', () => {
      const audioData = new Float32Array(1600) // 100ms at 16kHz
      bufferManager.addToInputBuffer(audioData, sampleRate)

      expect(bufferManager.getInputBufferSize()).toBe(100)
      expect(bufferManager.getInputBufferChunkCount()).toBe(1)
    })

    it('should accumulate multiple chunks in input buffer', () => {
      const chunk1 = new Float32Array(800) // 50ms
      const chunk2 = new Float32Array(800) // 50ms
      
      bufferManager.addToInputBuffer(chunk1, sampleRate)
      bufferManager.addToInputBuffer(chunk2, sampleRate)

      expect(bufferManager.getInputBufferSize()).toBe(100)
      expect(bufferManager.getInputBufferChunkCount()).toBe(2)
    })

    it('should throw error on input buffer overflow', () => {
      const config: AudioBufferConfig = {
        ...DEFAULT_AUDIO_BUFFER_CONFIG,
        maxBufferSize: 1000, // 1 second max
      }
      const manager = new AudioBufferManager(config)

      // Add chunks up to limit
      for (let i = 0; i < 9; i++) {
        const chunk = new Float32Array(1600) // 100ms each
        manager.addToInputBuffer(chunk, sampleRate)
      }

      // This should cause overflow
      const overflowChunk = new Float32Array(1600) // 100ms
      expect(() => {
        manager.addToInputBuffer(overflowChunk, sampleRate)
      }).toThrow('Input buffer overflow')
    })

    it('should return null when input buffer has insufficient data', () => {
      const chunk = new Float32Array(800) // 50ms (less than 250ms required)
      bufferManager.addToInputBuffer(chunk, sampleRate)

      const result = bufferManager.getInputChunk(sampleRate)
      expect(result).toBeNull()
    })

    it('should return chunk when input buffer has enough data', () => {
      // Add enough data for a chunk (250ms = 4000 samples at 16kHz)
      const chunk1 = new Float32Array(2000) // 125ms
      const chunk2 = new Float32Array(2000) // 125ms
      
      bufferManager.addToInputBuffer(chunk1, sampleRate)
      bufferManager.addToInputBuffer(chunk2, sampleRate)

      const result = bufferManager.getInputChunk(sampleRate)
      expect(result).not.toBeNull()
      expect(result).toBeInstanceOf(Float32Array)
      expect(result!.length).toBeGreaterThan(0)
    })

    it('should remove returned chunk from input buffer', () => {
      const chunk1 = new Float32Array(2000) // 125ms
      const chunk2 = new Float32Array(2000) // 125ms
      
      bufferManager.addToInputBuffer(chunk1, sampleRate)
      bufferManager.addToInputBuffer(chunk2, sampleRate)

      const initialSize = bufferManager.getInputBufferSize()
      const result = bufferManager.getInputChunk(sampleRate)

      expect(result).not.toBeNull()
      expect(bufferManager.getInputBufferSize()).toBeLessThan(initialSize)
    })

    it('should concatenate multiple chunks when getting input chunk', () => {
      // Add multiple small chunks
      for (let i = 0; i < 5; i++) {
        const chunk = new Float32Array(800) // 50ms each
        bufferManager.addToInputBuffer(chunk, sampleRate)
      }

      const result = bufferManager.getInputChunk(sampleRate)
      expect(result).not.toBeNull()
      expect(result!.length).toBeGreaterThan(0)
    })
  })

  describe('output buffer management', () => {
    it('should add audio chunk to output buffer', () => {
      const audioChunk: AudioChunk = {
        data: new Float32Array(16000), // 1 second at 16kHz
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 1000,
      }

      bufferManager.addToOutputBuffer(audioChunk)

      expect(bufferManager.getOutputBufferSize()).toBe(1000)
      expect(bufferManager.getOutputBufferChunkCount()).toBe(1)
    })

    it('should accumulate multiple chunks in output buffer', () => {
      const chunk1: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 500,
      }
      const chunk2: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 500,
      }

      bufferManager.addToOutputBuffer(chunk1)
      bufferManager.addToOutputBuffer(chunk2)

      expect(bufferManager.getOutputBufferSize()).toBe(1000)
      expect(bufferManager.getOutputBufferChunkCount()).toBe(2)
    })

    it('should throw error on output buffer overflow', () => {
      const config: AudioBufferConfig = {
        ...DEFAULT_AUDIO_BUFFER_CONFIG,
        maxBufferSize: 2000, // 2 seconds max
      }
      const manager = new AudioBufferManager(config)

      // Add chunks up to limit
      for (let i = 0; i < 3; i++) {
        const chunk: AudioChunk = {
          data: new Float32Array(8000),
          timestamp: Date.now(),
          sampleRate: sampleRate,
          duration: 600,
        }
        manager.addToOutputBuffer(chunk)
      }

      // This should cause overflow
      const overflowChunk: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 600,
      }
      expect(() => {
        manager.addToOutputBuffer(overflowChunk)
      }).toThrow('Output buffer overflow')
    })

    it('should return null when output buffer has insufficient data', () => {
      const chunk: AudioChunk = {
        data: new Float32Array(4000), // 250ms (less than 500ms minimum)
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 250,
      }
      bufferManager.addToOutputBuffer(chunk)

      const result = bufferManager.getOutputChunk()
      expect(result).toBeNull()
    })

    it('should return chunk when output buffer has enough data', () => {
      const chunk: AudioChunk = {
        data: new Float32Array(8000), // 500ms (meets minimum)
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 500,
      }
      bufferManager.addToOutputBuffer(chunk)

      const result = bufferManager.getOutputChunk()
      expect(result).not.toBeNull()
      expect(result).toEqual(chunk)
    })

    it('should remove returned chunk from output buffer', () => {
      const chunk: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 500,
      }
      bufferManager.addToOutputBuffer(chunk)

      const initialSize = bufferManager.getOutputBufferSize()
      const result = bufferManager.getOutputChunk()

      expect(result).not.toBeNull()
      expect(bufferManager.getOutputBufferSize()).toBe(initialSize - chunk.duration)
    })

    it('should return chunks in FIFO order', () => {
      const chunk1: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: 1000,
        sampleRate: sampleRate,
        duration: 500,
      }
      const chunk2: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: 2000,
        sampleRate: sampleRate,
        duration: 500,
      }

      bufferManager.addToOutputBuffer(chunk1)
      bufferManager.addToOutputBuffer(chunk2)

      const result1 = bufferManager.getOutputChunk()
      expect(result1).toEqual(chunk1)

      const result2 = bufferManager.getOutputChunk()
      expect(result2).toEqual(chunk2)
    })
  })

  describe('buffer status checks', () => {
    it('should check if input buffer has enough data', () => {
      expect(bufferManager.hasEnoughInputData()).toBe(false)

      const chunk = new Float32Array(4000) // 250ms at 16kHz
      bufferManager.addToInputBuffer(chunk, sampleRate)

      expect(bufferManager.hasEnoughInputData()).toBe(true)
    })

    it('should check if output buffer has enough data', () => {
      expect(bufferManager.hasEnoughOutputData()).toBe(false)

      const chunk: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 500,
      }
      bufferManager.addToOutputBuffer(chunk)

      expect(bufferManager.hasEnoughOutputData()).toBe(true)
    })
  })

  describe('buffer clearing', () => {
    it('should clear input buffer', () => {
      const chunk = new Float32Array(1600)
      bufferManager.addToInputBuffer(chunk, sampleRate)

      bufferManager.clearInputBuffer()

      expect(bufferManager.getInputBufferSize()).toBe(0)
      expect(bufferManager.getInputBufferChunkCount()).toBe(0)
    })

    it('should clear output buffer', () => {
      const chunk: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 500,
      }
      bufferManager.addToOutputBuffer(chunk)

      bufferManager.clearOutputBuffer()

      expect(bufferManager.getOutputBufferSize()).toBe(0)
      expect(bufferManager.getOutputBufferChunkCount()).toBe(0)
    })

    it('should clear all buffers', () => {
      const inputChunk = new Float32Array(1600)
      const outputChunk: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 500,
      }

      bufferManager.addToInputBuffer(inputChunk, sampleRate)
      bufferManager.addToOutputBuffer(outputChunk)

      bufferManager.clearAllBuffers()

      expect(bufferManager.getInputBufferSize()).toBe(0)
      expect(bufferManager.getOutputBufferSize()).toBe(0)
      expect(bufferManager.getInputBufferChunkCount()).toBe(0)
      expect(bufferManager.getOutputBufferChunkCount()).toBe(0)
    })
  })

  describe('buffer size queries', () => {
    it('should return input buffer size in milliseconds', () => {
      expect(bufferManager.getInputBufferSize()).toBe(0)

      const chunk = new Float32Array(1600) // 100ms
      bufferManager.addToInputBuffer(chunk, sampleRate)

      expect(bufferManager.getInputBufferSize()).toBe(100)
    })

    it('should return output buffer size in milliseconds', () => {
      expect(bufferManager.getOutputBufferSize()).toBe(0)

      const chunk: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 500,
      }
      bufferManager.addToOutputBuffer(chunk)

      expect(bufferManager.getOutputBufferSize()).toBe(500)
    })

    it('should return input buffer chunk count', () => {
      expect(bufferManager.getInputBufferChunkCount()).toBe(0)

      bufferManager.addToInputBuffer(new Float32Array(800), sampleRate)
      bufferManager.addToInputBuffer(new Float32Array(800), sampleRate)

      expect(bufferManager.getInputBufferChunkCount()).toBe(2)
    })

    it('should return output buffer chunk count', () => {
      expect(bufferManager.getOutputBufferChunkCount()).toBe(0)

      const chunk1: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 500,
      }
      const chunk2: AudioChunk = {
        data: new Float32Array(8000),
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 500,
      }

      bufferManager.addToOutputBuffer(chunk1)
      bufferManager.addToOutputBuffer(chunk2)

      expect(bufferManager.getOutputBufferChunkCount()).toBe(2)
    })
  })

  describe('configuration updates', () => {
    it('should update buffer configuration', () => {
      const manager = new AudioBufferManager()
      
      manager.updateConfig({
        inputBufferSize: 300,
        minBufferSize: 600,
      })

      // Verify config was updated by testing behavior
      const chunk = new Float32Array(4800) // 300ms at 16kHz
      manager.addToInputBuffer(chunk, sampleRate)
      
      expect(manager.hasEnoughInputData()).toBe(true)
    })
  })

  describe('edge cases', () => {
    it('should handle empty input buffer gracefully', () => {
      const result = bufferManager.getInputChunk(sampleRate)
      expect(result).toBeNull()
    })

    it('should handle empty output buffer gracefully', () => {
      const result = bufferManager.getOutputChunk()
      expect(result).toBeNull()
    })

    it('should handle zero-duration chunks', () => {
      const chunk: AudioChunk = {
        data: new Float32Array(0),
        timestamp: Date.now(),
        sampleRate: sampleRate,
        duration: 0,
      }

      bufferManager.addToOutputBuffer(chunk)
      expect(bufferManager.getOutputBufferSize()).toBe(0)
    })

    it('should handle very small chunks', () => {
      const chunk = new Float32Array(10) // Very small chunk
      bufferManager.addToInputBuffer(chunk, sampleRate)

      expect(bufferManager.getInputBufferSize()).toBeGreaterThan(0)
      expect(bufferManager.getInputBufferChunkCount()).toBe(1)
    })
  })
})

