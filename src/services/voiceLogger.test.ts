/**
 * Unit tests for Voice Logger Service
 */

import { VoiceLogger, createVoiceLogger, getGlobalVoiceLogger } from './voiceLogger'
import { supabase } from '@/lib/supabase'

// Mock Supabase
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
  },
}))

describe('VoiceLogger', () => {
  let voiceLogger: VoiceLogger
  let mockSupabase: any

  beforeEach(() => {
    jest.clearAllMocks()
    voiceLogger = new VoiceLogger()
    mockSupabase = supabase as any
  })

  describe('constructor', () => {
    it('should create instance with default config', () => {
      const logger = new VoiceLogger()
      expect(logger.isEnabled()).toBe(true)
    })

    it('should create instance with custom config', () => {
      const logger = new VoiceLogger({
        enabled: false,
        sessionTimeout: 60000,
      })
      expect(logger.isEnabled()).toBe(false)
    })
  })

  describe('session management', () => {
    it('should generate session ID', () => {
      const sessionId = voiceLogger.generateSessionId()
      expect(sessionId).toBeTruthy()
      expect(typeof sessionId).toBe('string')
      expect(sessionId.length).toBeGreaterThan(0)
    })

    it('should start a new session', () => {
      const sessionId = voiceLogger.startSession()
      expect(sessionId).toBeTruthy()
      expect(voiceLogger.getCurrentSessionId()).toBe(sessionId)
    })

    it('should start session with provided ID', () => {
      const customSessionId = 'custom-session-id'
      const sessionId = voiceLogger.startSession(customSessionId)
      expect(sessionId).toBe(customSessionId)
      expect(voiceLogger.getCurrentSessionId()).toBe(customSessionId)
    })

    it('should get current session ID', () => {
      const sessionId = voiceLogger.startSession()
      expect(voiceLogger.getCurrentSessionId()).toBe(sessionId)
    })

    it('should auto-start session if none exists', () => {
      const sessionId = voiceLogger.getCurrentSessionId()
      expect(sessionId).toBeTruthy()
    })

    it('should end session', () => {
      voiceLogger.startSession()
      expect(voiceLogger.getCurrentSessionId()).toBeTruthy()
      
      voiceLogger.endSession()
      expect(voiceLogger.getCurrentSessionId()).toBeNull()
    })
  })

  describe('logUserTranscription', () => {
    it('should log user transcription successfully', async () => {
      const mockInsert = jest.fn().mockReturnValue({
        error: null,
      })
      mockSupabase.from.mockReturnValue({
        insert: mockInsert,
      })

      voiceLogger.startSession('test-session')
      await voiceLogger.logUserTranscription('Hello, world!')

      expect(mockSupabase.from).toHaveBeenCalledWith('voice_logs')
      expect(mockInsert).toHaveBeenCalled()
      const insertData = mockInsert.mock.calls[0][0]
      expect(insertData.role).toBe('user')
      expect(insertData.transcription).toBe('Hello, world!')
      expect(insertData.session_id).toBe('test-session')
    })

    it('should not log empty transcription', async () => {
      const mockInsert = jest.fn()
      mockSupabase.from.mockReturnValue({
        insert: mockInsert,
      })

      await voiceLogger.logUserTranscription('')
      await voiceLogger.logUserTranscription('   ')

      expect(mockInsert).not.toHaveBeenCalled()
    })

    it('should handle logging errors gracefully', async () => {
      const mockInsert = jest.fn().mockReturnValue({
        error: new Error('Database error'),
      })
      mockSupabase.from.mockReturnValue({
        insert: mockInsert,
      })

      voiceLogger.startSession('test-session')
      
      // Should not throw error
      await expect(voiceLogger.logUserTranscription('Test')).resolves.not.toThrow()
    })

    it('should not log when disabled', async () => {
      voiceLogger.disable()
      const mockInsert = jest.fn()
      mockSupabase.from.mockReturnValue({
        insert: mockInsert,
      })

      await voiceLogger.logUserTranscription('Test')

      expect(mockInsert).not.toHaveBeenCalled()
    })
  })

  describe('logAgentResponse', () => {
    it('should log agent response successfully', async () => {
      const mockInsert = jest.fn().mockReturnValue({
        error: null,
      })
      mockSupabase.from.mockReturnValue({
        insert: mockInsert,
      })

      voiceLogger.startSession('test-session')
      await voiceLogger.logAgentResponse('This is an agent response.')

      expect(mockSupabase.from).toHaveBeenCalledWith('voice_logs')
      expect(mockInsert).toHaveBeenCalled()
      const insertData = mockInsert.mock.calls[0][0]
      expect(insertData.role).toBe('agent')
      expect(insertData.transcription).toBe('This is an agent response.')
      expect(insertData.session_id).toBe('test-session')
    })

    it('should not log empty response', async () => {
      const mockInsert = jest.fn()
      mockSupabase.from.mockReturnValue({
        insert: mockInsert,
      })

      await voiceLogger.logAgentResponse('')

      expect(mockInsert).not.toHaveBeenCalled()
    })

    it('should handle logging errors gracefully', async () => {
      const mockInsert = jest.fn().mockReturnValue({
        error: new Error('Database error'),
      })
      mockSupabase.from.mockReturnValue({
        insert: mockInsert,
      })

      voiceLogger.startSession('test-session')
      
      await expect(voiceLogger.logAgentResponse('Test')).resolves.not.toThrow()
    })
  })

  describe('logConversationTurn', () => {
    it('should log both user and agent in single call', async () => {
      const mockInsert = jest.fn().mockReturnValue({
        error: null,
      })
      mockSupabase.from.mockReturnValue({
        insert: mockInsert,
      })

      voiceLogger.startSession('test-session')
      await voiceLogger.logConversationTurn('User said this', 'Agent responded')

      expect(mockInsert).toHaveBeenCalled()
      const insertData = mockInsert.mock.calls[0][0]
      expect(insertData).toHaveLength(2)
      expect(insertData[0].role).toBe('user')
      expect(insertData[1].role).toBe('agent')
    })

    it('should handle empty transcriptions', async () => {
      const mockInsert = jest.fn()
      mockSupabase.from.mockReturnValue({
        insert: mockInsert,
      })

      await voiceLogger.logConversationTurn('', '')
      await voiceLogger.logConversationTurn('User said', '')

      expect(mockInsert).not.toHaveBeenCalled()
    })
  })

  describe('getConversationHistory', () => {
    it('should retrieve conversation history', async () => {
      const mockData = [
        { id: '1', session_id: 'test-session', role: 'user', transcription: 'Hello', timestamp: '2024-01-01T00:00:00Z' },
        { id: '2', session_id: 'test-session', role: 'agent', transcription: 'Hi there', timestamp: '2024-01-01T00:00:01Z' },
      ]

      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockOrder = jest.fn().mockReturnValue({
        data: mockData,
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        eq: mockEq,
        order: mockOrder,
      })

      const history = await voiceLogger.getConversationHistory('test-session')

      expect(history).toHaveLength(2)
      expect(history[0].role).toBe('user')
      expect(history[1].role).toBe('agent')
    })

    it('should return empty array on error', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockOrder = jest.fn().mockReturnValue({
        data: null,
        error: new Error('Database error'),
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        eq: mockEq,
        order: mockOrder,
      })

      const history = await voiceLogger.getConversationHistory('test-session')

      expect(history).toEqual([])
    })
  })

  describe('enable/disable', () => {
    it('should enable and disable logging', () => {
      voiceLogger.disable()
      expect(voiceLogger.isEnabled()).toBe(false)

      voiceLogger.enable()
      expect(voiceLogger.isEnabled()).toBe(true)
    })
  })

  describe('createVoiceLogger', () => {
    it('should create logger with default config', () => {
      const logger = createVoiceLogger()
      expect(logger).toBeInstanceOf(VoiceLogger)
      expect(logger.isEnabled()).toBe(true)
    })
  })

  describe('getGlobalVoiceLogger', () => {
    it('should return singleton instance', () => {
      const logger1 = getGlobalVoiceLogger()
      const logger2 = getGlobalVoiceLogger()

      expect(logger1).toBe(logger2)
    })
  })
})

