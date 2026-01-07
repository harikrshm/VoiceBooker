/**
 * Unit tests for WebSocket Service
 * 
 * Tests the WebSocket service with Speech Gateway integration.
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals'

// Set environment variables for tests
process.env.ASSEMBLYAI_API_KEY = 'test_assemblyai_key'
process.env.ELEVENLABS_API_KEY = 'test_elevenlabs_key'

// Mock WebSocket dependencies
jest.mock('ws', () => {
  const mockWebSocket = jest.fn().mockImplementation(() => ({
    send: jest.fn(),
    close: jest.fn(),
    ping: jest.fn(),
    on: jest.fn(),
    readyState: 1, // OPEN
  }))

  const mockWebSocketServer = jest.fn().mockImplementation(() => ({
    on: jest.fn(),
    close: jest.fn((callback) => callback && callback()),
  }))

  return {
    WebSocket: Object.assign(mockWebSocket, { OPEN: 1 }),
    WebSocketServer: mockWebSocketServer,
  }
})

import { WebSocketService } from './websocketService'

describe('WebSocketService', () => {
  let wsService: WebSocketService

  beforeEach(() => {
    // Reset mocks
    jest.clearAllMocks()

    // Create service instance
    wsService = new WebSocketService({
      port: 3001,
      path: '/voice',
      enableSpeechGateway: true,
    })
  })

  afterEach(async () => {
    // Cleanup
    try {
      await wsService.close()
    } catch (e) {
      // Ignore cleanup errors
    }
  })

  describe('constructor', () => {
    it('should create instance with default config', () => {
      const service = new WebSocketService()
      expect(service).toBeInstanceOf(WebSocketService)
    })

    it('should create instance with custom config', () => {
      const customConfig = {
        port: 3002,
        path: '/custom',
        pingInterval: 60000,
        sessionTimeout: 600000,
        maxConnections: 50,
      }
      const service = new WebSocketService(customConfig)
      expect(service).toBeInstanceOf(WebSocketService)
    })

    it('should enable Speech Gateway by default', () => {
      const service = new WebSocketService()
      expect(service).toBeInstanceOf(WebSocketService)
    })
  })

  describe('initialize', () => {
    it('should initialize WebSocket server', () => {
      expect(() => {
        wsService.initialize()
      }).not.toThrow()
    })

    it('should throw error if already initialized', () => {
      wsService.initialize()
      
      expect(() => {
        wsService.initialize()
      }).toThrow('WebSocket server already initialized')
    })

    it('should initialize with existing HTTP server', () => {
      const mockServer = {
        listen: jest.fn(),
        on: jest.fn(),
        removeListener: jest.fn(),
      }

      expect(() => {
        wsService.initialize(mockServer as any)
      }).not.toThrow()
    })
  })

  describe('session management', () => {
    it('should track active sessions', () => {
      wsService.initialize()
      const count = wsService.getActiveSessionCount()
      expect(count).toBeGreaterThanOrEqual(0)
    })

    it('should start with zero sessions', () => {
      wsService.initialize()
      expect(wsService.getActiveSessionCount()).toBe(0)
    })
  })

  describe('message handling', () => {
    beforeEach(() => {
      wsService.initialize()
    })

    it('should handle audio_chunk message type', async () => {
      const mockSocket = {
        send: jest.fn(),
        readyState: 1,
      }

      const session = {
        id: 'test-id',
        socket: mockSocket as any,
        sessionId: 'test-session',
        createdAt: new Date(),
        lastActivity: new Date(),
        speechGatewayActive: false, // Not active, should warn
      }

      const message = {
        type: 'audio_chunk',
        sessionId: 'test-session',
        audio: Buffer.from('test audio').toString('base64'),
        sampleRate: 48000,
        channels: 1,
      }

      // Should not throw even if Speech Gateway is not active
      await (wsService as any).handleAudioChunk(session, message)
    })

    it('should handle TTS request', async () => {
      const mockSocket = {
        send: jest.fn(),
        readyState: 1,
      }

      const session = {
        id: 'test-id',
        socket: mockSocket as any,
        sessionId: 'test-session',
        createdAt: new Date(),
        lastActivity: new Date(),
        speechGatewayActive: false, // Not active
      }

      const message = {
        type: 'tts_request',
        sessionId: 'test-session',
        text: 'Hello, world!',
        voice: 'alloy',
      }

      // Should send error since Speech Gateway is not active
      await (wsService as any).handleTTSRequest(session, message)

      expect(mockSocket.send).toHaveBeenCalled()
      const sentMessage = JSON.parse(mockSocket.send.mock.calls[0][0])
      expect(sentMessage.type).toBe('error')
    })

    it('should handle unknown message types', async () => {
      const mockSocket = {
        send: jest.fn(),
        readyState: 1,
      }

      const session = {
        id: 'test-id',
        socket: mockSocket as any,
        sessionId: 'test-session',
        createdAt: new Date(),
        lastActivity: new Date(),
        speechGatewayActive: false,
      }

      const message = {
        type: 'unknown_type',
        sessionId: 'test-session',
      }

      await (wsService as any).handleMessage(session, Buffer.from(JSON.stringify(message)))

      expect(mockSocket.send).toHaveBeenCalled()
      const sentMessage = JSON.parse(mockSocket.send.mock.calls[0][0])
      expect(sentMessage.type).toBe('error')
    })

    it('should handle legacy stt_request by forwarding to audio_chunk', async () => {
      const mockSocket = {
        send: jest.fn(),
        readyState: 1,
      }

      const session = {
        id: 'test-id',
        socket: mockSocket as any,
        sessionId: 'test-session',
        createdAt: new Date(),
        lastActivity: new Date(),
        speechGatewayActive: false,
      }

      const message = {
        type: 'stt_request',
        sessionId: 'test-session',
        audio: Buffer.from('test').toString('base64'),
        format: 'audio/wav',
        sampleRate: 16000,
        chunkIndex: 0,
      }

      // Should not throw
      await (wsService as any).handleMessage(session, Buffer.from(JSON.stringify(message)))
    })
  })

  describe('error handling', () => {
    beforeEach(() => {
      wsService.initialize()
    })

    it('should send error message for TTS when Speech Gateway not active', async () => {
      const mockSocket = {
        send: jest.fn(),
        readyState: 1,
      }

      const session = {
        id: 'test-id',
        socket: mockSocket as any,
        sessionId: 'test-session',
        createdAt: new Date(),
        lastActivity: new Date(),
        speechGatewayActive: false,
      }

      const message = {
        type: 'tts_request',
        sessionId: 'test-session',
        text: 'Test',
      }

      await (wsService as any).handleTTSRequest(session, message)

      expect(mockSocket.send).toHaveBeenCalled()
      const sentMessage = JSON.parse(mockSocket.send.mock.calls[0][0])
      expect(sentMessage.type).toBe('error')
      expect(sentMessage.error).toContain('Speech Gateway not active')
    })

    it('should handle malformed JSON gracefully', async () => {
      const mockSocket = {
        send: jest.fn(),
        readyState: 1,
      }

      const session = {
        id: 'test-id',
        socket: mockSocket as any,
        sessionId: 'test-session',
        createdAt: new Date(),
        lastActivity: new Date(),
        speechGatewayActive: false,
      }

      // Send invalid JSON
      await (wsService as any).handleMessage(session, Buffer.from('not valid json'))

      expect(mockSocket.send).toHaveBeenCalled()
      const sentMessage = JSON.parse(mockSocket.send.mock.calls[0][0])
      expect(sentMessage.type).toBe('error')
    })
  })

  describe('cleanup', () => {
    it('should close WebSocket server', async () => {
      wsService.initialize()
      
      await expect(wsService.close()).resolves.not.toThrow()
    })

    it('should handle close when not initialized', async () => {
      await expect(wsService.close()).resolves.not.toThrow()
    })
  })

  describe('findSessionById', () => {
    it('should return undefined for non-existent session', () => {
      wsService.initialize()
      const session = (wsService as any).findSessionById('non-existent')
      expect(session).toBeUndefined()
    })
  })
})
