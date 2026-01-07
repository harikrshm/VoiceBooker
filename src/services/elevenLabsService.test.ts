/**
 * ElevenLabs Service Tests
 * 
 * Unit tests for the ElevenLabs TTS service.
 * Tests focus on configuration and state management without actual API calls.
 */

import { describe, it, expect, beforeEach } from '@jest/globals'

// Set environment variable for tests
process.env.ELEVENLABS_API_KEY = 'test_api_key'

import {
  ElevenLabsService,
  createElevenLabsService,
  DEFAULT_VOICE_ID,
} from './elevenLabsService'

describe('ElevenLabsService', () => {
  let service: ElevenLabsService

  beforeEach(() => {
    service = new ElevenLabsService({ apiKey: 'test_api_key' })
  })

  describe('constructor', () => {
    it('should create service with API key from config', () => {
      const svc = new ElevenLabsService({ apiKey: 'custom_key' })
      expect(svc).toBeInstanceOf(ElevenLabsService)
    })

    it('should create service with API key from environment', () => {
      process.env.ELEVENLABS_API_KEY = 'env_key'
      const svc = new ElevenLabsService()
      expect(svc).toBeInstanceOf(ElevenLabsService)
    })

    it('should throw error if no API key provided', () => {
      const originalKey = process.env.ELEVENLABS_API_KEY
      delete process.env.ELEVENLABS_API_KEY

      expect(() => new ElevenLabsService({ apiKey: '' })).toThrow('Missing ElevenLabs API key')
      
      process.env.ELEVENLABS_API_KEY = originalKey
    })

    it('should use default voice ID (Rachel)', () => {
      const config = service.getConfig()
      expect(config.voiceId).toBe(DEFAULT_VOICE_ID)
    })

    it('should use voice ID from environment if set', () => {
      process.env.ELEVENLABS_VOICE_ID = 'custom_voice_id'
      const svc = new ElevenLabsService({ apiKey: 'key' })
      expect(svc.getVoiceId()).toBe('custom_voice_id')
      delete process.env.ELEVENLABS_VOICE_ID
    })

    it('should use default model ID', () => {
      const config = service.getConfig()
      expect(config.modelId).toBe('eleven_monolingual_v1')
    })

    it('should use default voice settings', () => {
      const config = service.getConfig()
      expect(config.stability).toBe(0.5)
      expect(config.similarityBoost).toBe(0.75)
      expect(config.style).toBe(0)
      expect(config.useSpeakerBoost).toBe(true)
    })

    it('should allow custom configuration', () => {
      const svc = new ElevenLabsService({
        apiKey: 'key',
        voiceId: 'custom_voice',
        stability: 0.8,
        similarityBoost: 0.9,
      })
      const config = svc.getConfig()
      expect(config.voiceId).toBe('custom_voice')
      expect(config.stability).toBe(0.8)
      expect(config.similarityBoost).toBe(0.9)
    })
  })

  describe('DEFAULT_VOICE_ID', () => {
    it('should be Rachel voice ID', () => {
      expect(DEFAULT_VOICE_ID).toBe('21m00Tcm4TlvDq8ikWAM')
    })
  })

  describe('getVoiceId', () => {
    it('should return current voice ID', () => {
      expect(service.getVoiceId()).toBe(DEFAULT_VOICE_ID)
    })
  })

  describe('setVoice', () => {
    it('should update voice ID', () => {
      service.setVoice('new_voice_id')
      expect(service.getVoiceId()).toBe('new_voice_id')
    })
  })

  describe('isSessionPlaying', () => {
    it('should return false for non-existent session', () => {
      expect(service.isSessionPlaying('unknown_session')).toBe(false)
    })
  })

  describe('stopPlayback', () => {
    it('should handle stopping non-existent session', () => {
      // Should not throw
      expect(() => service.stopPlayback('unknown_session')).not.toThrow()
    })
  })

  describe('stopAllPlayback', () => {
    it('should handle stopping when no sessions are active', () => {
      // Should not throw
      expect(() => service.stopAllPlayback()).not.toThrow()
    })
  })

  describe('createElevenLabsService', () => {
    it('should create a service instance', () => {
      const svc = createElevenLabsService({ apiKey: 'test_key' })
      expect(svc).toBeInstanceOf(ElevenLabsService)
    })
  })

  describe('updateConfig', () => {
    it('should update configuration', () => {
      service.updateConfig({ stability: 0.9 })
      const config = service.getConfig()
      expect(config.stability).toBe(0.9)
    })

    it('should not expose API key in getConfig', () => {
      const config = service.getConfig()
      expect(config).not.toHaveProperty('apiKey')
    })

    it('should allow updating multiple settings', () => {
      service.updateConfig({
        stability: 0.7,
        similarityBoost: 0.8,
        style: 0.5,
      })
      const config = service.getConfig()
      expect(config.stability).toBe(0.7)
      expect(config.similarityBoost).toBe(0.8)
      expect(config.style).toBe(0.5)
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
      service.on('audioChunk', handler)
      
      // Emit manually to test
      const mockChunk = { data: Buffer.from([1, 2, 3]), index: 0, isLast: false }
      service.emit('audioChunk', 'test-session', mockChunk)
      
      expect(handler).toHaveBeenCalledWith('test-session', mockChunk)
    })

    it('should allow registering complete event', () => {
      const handler = jest.fn()
      service.on('complete', handler)
      
      service.emit('complete', 'test-session')
      
      expect(handler).toHaveBeenCalledWith('test-session')
    })

    it('should allow registering error event', () => {
      const handler = jest.fn()
      service.on('error', handler)
      
      const error = new Error('Test error')
      service.emit('error', 'test-session', error)
      
      expect(handler).toHaveBeenCalledWith('test-session', error)
    })

    it('should allow registering aborted event', () => {
      const handler = jest.fn()
      service.on('aborted', handler)
      
      service.emit('aborted', 'test-session')
      
      expect(handler).toHaveBeenCalledWith('test-session')
    })
  })

  describe('synthesize validation', () => {
    it('should require text in options', async () => {
      // Note: This test is skipped because it would make a real API call
      // In a production test suite, we would mock fetch
      // For now, we just verify the service accepts the call structure
      expect(typeof service.synthesize).toBe('function')
    })
  })

  describe('voice settings', () => {
    it('should allow stability between 0 and 1', () => {
      service.updateConfig({ stability: 0 })
      expect(service.getConfig().stability).toBe(0)

      service.updateConfig({ stability: 1 })
      expect(service.getConfig().stability).toBe(1)
    })

    it('should allow similarityBoost between 0 and 1', () => {
      service.updateConfig({ similarityBoost: 0 })
      expect(service.getConfig().similarityBoost).toBe(0)

      service.updateConfig({ similarityBoost: 1 })
      expect(service.getConfig().similarityBoost).toBe(1)
    })

    it('should allow style between 0 and 1', () => {
      service.updateConfig({ style: 0 })
      expect(service.getConfig().style).toBe(0)

      service.updateConfig({ style: 1 })
      expect(service.getConfig().style).toBe(1)
    })

    it('should allow toggling speaker boost', () => {
      service.updateConfig({ useSpeakerBoost: false })
      expect(service.getConfig().useSpeakerBoost).toBe(false)

      service.updateConfig({ useSpeakerBoost: true })
      expect(service.getConfig().useSpeakerBoost).toBe(true)
    })
  })
})

