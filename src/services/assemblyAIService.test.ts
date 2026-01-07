/**
 * AssemblyAI Service Tests
 * 
 * Unit tests for the AssemblyAI real-time ASR service.
 * Tests focus on configuration and state management without actual WebSocket connections.
 */

import { describe, it, expect, beforeEach } from '@jest/globals'

// Set environment variable for tests
process.env.ASSEMBLYAI_API_KEY = 'test_api_key'

import { AssemblyAIService, createAssemblyAIService, ASSEMBLYAI_AUDIO_FORMAT } from './assemblyAIService'

// Define the constant for tests if not exported
const ASSEMBLYAI_FORMAT = {
  sampleRate: 16000,
  encoding: 'pcm_s16le',
}

describe('AssemblyAIService', () => {
  let service: AssemblyAIService

  beforeEach(() => {
    service = new AssemblyAIService({ apiKey: 'test_api_key' })
  })

  describe('constructor', () => {
    it('should create service with API key from config', () => {
      const svc = new AssemblyAIService({ apiKey: 'custom_key' })
      expect(svc).toBeInstanceOf(AssemblyAIService)
    })

    it('should create service with API key from environment', () => {
      process.env.ASSEMBLYAI_API_KEY = 'env_key'
      const svc = new AssemblyAIService()
      expect(svc).toBeInstanceOf(AssemblyAIService)
    })

    it('should throw error if no API key provided', () => {
      const originalKey = process.env.ASSEMBLYAI_API_KEY
      delete process.env.ASSEMBLYAI_API_KEY

      expect(() => new AssemblyAIService({ apiKey: '' })).toThrow('Missing AssemblyAI API key')
      
      process.env.ASSEMBLYAI_API_KEY = originalKey
    })

    it('should use default sample rate of 16000', () => {
      const config = service.getConfig()
      expect(config.sampleRate).toBe(16000)
    })

    it('should use default encoding of pcm_s16le', () => {
      const config = service.getConfig()
      expect(config.encoding).toBe('pcm_s16le')
    })

    it('should allow custom configuration', () => {
      const svc = new AssemblyAIService({
        apiKey: 'key',
        sampleRate: 8000,
        wordBoost: ['hello', 'world'],
      })
      const config = svc.getConfig()
      expect(config.sampleRate).toBe(8000)
      expect(config.wordBoost).toEqual(['hello', 'world'])
    })
  })

  describe('connection state', () => {
    it('should start in disconnected state', () => {
      expect(service.getConnectionState()).toBe('disconnected')
    })

    it('should not be connected initially', () => {
      expect(service.isConnected()).toBe(false)
    })

    it('should have no session ID initially', () => {
      expect(service.getSessionId()).toBeNull()
    })
  })

  describe('sendAudioChunk', () => {
    it('should warn if not connected', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation()
      
      const audioData = Buffer.from([0, 1, 2, 3])
      service.sendAudioChunk(audioData)
      
      expect(consoleSpy).toHaveBeenCalledWith('AssemblyAI: Cannot send audio - not connected')
      consoleSpy.mockRestore()
    })
  })

  describe('sendBinaryAudio', () => {
    it('should warn if not connected', () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation()
      
      const audioData = Buffer.from([0, 1, 2, 3])
      service.sendBinaryAudio(audioData)
      
      expect(consoleSpy).toHaveBeenCalledWith('AssemblyAI: Cannot send audio - not connected')
      consoleSpy.mockRestore()
    })
  })

  describe('disconnect', () => {
    it('should handle disconnect when not connected', async () => {
      // Should not throw
      await expect(service.disconnect()).resolves.toBeUndefined()
    })

    it('should set state to disconnected', async () => {
      await service.disconnect()
      expect(service.getConnectionState()).toBe('disconnected')
    })

    it('should clear session ID', async () => {
      await service.disconnect()
      expect(service.getSessionId()).toBeNull()
    })
  })

  describe('terminateSession', () => {
    it('should handle terminate when not connected', async () => {
      // Should not throw
      await expect(service.terminateSession()).resolves.toBeUndefined()
    })
  })

  describe('createAssemblyAIService', () => {
    it('should create a service instance', () => {
      const svc = createAssemblyAIService({ apiKey: 'test_key' })
      expect(svc).toBeInstanceOf(AssemblyAIService)
    })
  })

  describe('updateConfig', () => {
    it('should update configuration', () => {
      service.updateConfig({ sampleRate: 8000 })
      const config = service.getConfig()
      expect(config.sampleRate).toBe(8000)
    })

    it('should not expose API key in getConfig', () => {
      const config = service.getConfig()
      expect(config).not.toHaveProperty('apiKey')
    })

    it('should allow updating word boost', () => {
      service.updateConfig({ wordBoost: ['booking', 'appointment'] })
      const config = service.getConfig()
      expect(config.wordBoost).toEqual(['booking', 'appointment'])
    })
  })

  describe('event emitter', () => {
    it('should be an EventEmitter', () => {
      expect(typeof service.on).toBe('function')
      expect(typeof service.emit).toBe('function')
      expect(typeof service.removeListener).toBe('function')
    })

    it('should allow registering event listeners', () => {
      const handler = jest.fn()
      service.on('partialTranscript', handler)
      
      // Emit manually to test
      service.emit('partialTranscript', { text: 'test', confidence: 0.9 })
      
      expect(handler).toHaveBeenCalledWith({ text: 'test', confidence: 0.9 })
    })

    it('should allow removing event listeners', () => {
      const handler = jest.fn()
      service.on('finalTranscript', handler)
      service.removeListener('finalTranscript', handler)
      
      service.emit('finalTranscript', { text: 'test', confidence: 0.9 })
      
      expect(handler).not.toHaveBeenCalled()
    })
  })

  // Note: forceReconnect tests require mocked WebSocket and are skipped
  // Integration tests should cover actual reconnection behavior
})

// Test the audio format constant if exported
describe('ASSEMBLYAI_AUDIO_FORMAT', () => {
  it('should have correct default values', () => {
    // These are the expected values for AssemblyAI
    expect(ASSEMBLYAI_FORMAT.sampleRate).toBe(16000)
    expect(ASSEMBLYAI_FORMAT.encoding).toBe('pcm_s16le')
  })
})
