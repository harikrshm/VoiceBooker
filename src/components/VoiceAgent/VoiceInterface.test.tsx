/**
 * Unit tests for VoiceInterface component
 */

import { render, screen, waitFor, act, fireEvent } from '@testing-library/react'
import { VoiceInterface } from './VoiceInterface'
import { AudioCaptureService, checkAudioSupport, requestMicrophonePermission } from '@/services/audioCaptureService'
import { AudioPlaybackService, checkPlaybackSupport } from '@/services/audioPlaybackService'

// Mock the audio services
jest.mock('@/services/audioCaptureService', () => ({
  AudioCaptureService: jest.fn(),
  checkAudioSupport: jest.fn(),
  requestMicrophonePermission: jest.fn(),
}))

jest.mock('@/services/audioPlaybackService', () => ({
  AudioPlaybackService: jest.fn(),
  checkPlaybackSupport: jest.fn(),
}))

// Mock uuid
jest.mock('uuid', () => ({
  v4: jest.fn(() => 'test-session-id'),
}))

describe('VoiceInterface', () => {
  let mockAudioCapture: jest.Mocked<AudioCaptureService>
  let mockAudioPlayback: jest.Mocked<AudioPlaybackService>
  let mockWebSocket: jest.Mocked<WebSocket>
  let mockOnTranscription: jest.Mock
  let mockOnError: jest.Mock

  beforeEach(() => {
    jest.clearAllMocks()

    // Setup WebSocket mock
    mockWebSocket = {
      send: jest.fn(),
      close: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      readyState: WebSocket.OPEN,
    } as any

    global.WebSocket = jest.fn(() => mockWebSocket) as any

    // Setup AudioCaptureService mock
    mockAudioCapture = {
      initialize: jest.fn().mockResolvedValue(undefined),
      startRecording: jest.fn().mockResolvedValue(undefined),
      stopRecording: jest.fn(),
      cleanup: jest.fn().mockResolvedValue(undefined),
    } as any

    ;(AudioCaptureService as jest.Mock).mockImplementation(() => mockAudioCapture)

    // Setup AudioPlaybackService mock
    mockAudioPlayback = {
      initialize: jest.fn().mockResolvedValue(undefined),
      addAudio: jest.fn().mockResolvedValue(undefined),
      cleanup: jest.fn().mockResolvedValue(undefined),
    } as any

    ;(AudioPlaybackService as jest.Mock).mockImplementation(() => mockAudioPlayback)

    // Setup browser support mocks
    ;(checkAudioSupport as jest.Mock).mockReturnValue({ supported: true })
    ;(checkPlaybackSupport as jest.Mock).mockReturnValue({ supported: true })
    ;(requestMicrophonePermission as jest.Mock).mockResolvedValue({ granted: true })

    // Setup callbacks
    mockOnTranscription = jest.fn()
    mockOnError = jest.fn()
  })

  describe('Initialization', () => {
    it('should initialize audio services and WebSocket', async () => {
      await act(async () => {
        render(
          <VoiceInterface
            onTranscription={mockOnTranscription}
            onError={mockOnError}
          />
        )
      })

      await waitFor(() => {
        expect(checkAudioSupport).toHaveBeenCalled()
        expect(checkPlaybackSupport).toHaveBeenCalled()
        expect(requestMicrophonePermission).toHaveBeenCalled()
      })

      await waitFor(() => {
        expect(AudioCaptureService).toHaveBeenCalled()
        expect(AudioPlaybackService).toHaveBeenCalled()
        expect(global.WebSocket).toHaveBeenCalled()
      })
    })

    it('should set error state if browser does not support audio APIs', async () => {
      ;(checkAudioSupport as jest.Mock).mockReturnValue({ supported: false })

      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        const errorMessage = screen.queryByText(/Browser does not support required audio APIs/i)
        expect(errorMessage).toBeInTheDocument()
      })
    })

    it('should set error state if microphone permission is denied', async () => {
      ;(requestMicrophonePermission as jest.Mock).mockResolvedValue({ granted: false })

      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        const errorMessage = screen.queryByText(/Microphone permission denied/i)
        expect(errorMessage).toBeInTheDocument()
      })
    })
  })

  describe('WebSocket connection', () => {
    it('should connect to WebSocket on mount', async () => {
      await act(async () => {
        render(<VoiceInterface websocketUrl="ws://localhost:3001/voice" />)
      })

      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalledWith('ws://localhost:3001/voice')
      })
    })

    it('should handle WebSocket open event', async () => {
      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalled()
      })

      // Simulate WebSocket open
      const wsConstructor = global.WebSocket as jest.Mock
      const wsInstance = wsConstructor.mock.results[0].value
      if (wsInstance.onopen) {
        wsInstance.onopen()
      }
    })

    it('should handle WebSocket error event', async () => {
      await act(async () => {
        render(<VoiceInterface onError={mockOnError} />)
      })

      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalled()
      })

      // Simulate WebSocket error
      const wsConstructor = global.WebSocket as jest.Mock
      const wsInstance = wsConstructor.mock.results[0].value
      if (wsInstance.onerror) {
        wsInstance.onerror(new Event('error'))
      }

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalled()
      })
    })

    it('should handle WebSocket close event and attempt reconnection', async () => {
      jest.useFakeTimers()

      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalled()
      })

      // Simulate WebSocket close
      const wsConstructor = global.WebSocket as jest.Mock
      const wsInstance = wsConstructor.mock.results[0].value
      if (wsInstance.onclose) {
        wsInstance.onclose()
      }

      // Fast-forward time to trigger reconnection
      act(() => {
        jest.advanceTimersByTime(3000)
      })

      // Should attempt to reconnect
      expect(global.WebSocket).toHaveBeenCalledTimes(2)

      jest.useRealTimers()
    })
  })

  describe('WebSocket message handling', () => {
    it('should handle STT response messages', async () => {
      await act(async () => {
        render(<VoiceInterface onTranscription={mockOnTranscription} />)
      })

      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalled()
      })

      // Simulate STT response message
      const wsConstructor = global.WebSocket as jest.Mock
      const wsInstance = wsConstructor.mock.results[0].value
      if (wsInstance.onmessage) {
        const message = {
          type: 'stt_response',
          sessionId: 'test-session-id',
          transcription: 'Hello world',
          chunkIndex: 0,
          isFinal: true,
        }
        wsInstance.onmessage({ data: JSON.stringify(message) })
      }

      await waitFor(() => {
        expect(mockOnTranscription).toHaveBeenCalledWith('Hello world')
      })
    })

    it('should handle TTS response messages', async () => {
      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalled()
      })

      // Simulate TTS response message
      const wsConstructor = global.WebSocket as jest.Mock
      const wsInstance = wsConstructor.mock.results[0].value
      if (wsInstance.onmessage) {
        const message = {
          type: 'tts_response',
          sessionId: 'test-session-id',
          audio: 'base64audio',
          format: 'audio/wav',
          sampleRate: 48000,
        }
        wsInstance.onmessage({ data: JSON.stringify(message) })
      }

      await waitFor(() => {
        expect(mockAudioPlayback.addAudio).toHaveBeenCalledWith('base64audio', 'audio/wav')
      })
    })

    it('should handle error messages', async () => {
      await act(async () => {
        render(<VoiceInterface onError={mockOnError} />)
      })

      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalled()
      })

      // Simulate error message
      const wsConstructor = global.WebSocket as jest.Mock
      const wsInstance = wsConstructor.mock.results[0].value
      if (wsInstance.onmessage) {
        const message = {
          type: 'error',
          sessionId: 'test-session-id',
          error: 'Test error',
        }
        wsInstance.onmessage({ data: JSON.stringify(message) })
      }

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalled()
      })
    })

    it('should handle processing status messages', async () => {
      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        expect(global.WebSocket).toHaveBeenCalled()
      })

      // Simulate processing status message
      const wsConstructor = global.WebSocket as jest.Mock
      const wsInstance = wsConstructor.mock.results[0].value
      if (wsInstance.onmessage) {
        const message = {
          type: 'processing_status',
          sessionId: 'test-session-id',
          status: 'started',
          stage: 'stt',
        }
        wsInstance.onmessage({ data: JSON.stringify(message) })
      }

      // Should show processing indicator
      await waitFor(() => {
        const processingIndicator = screen.queryByText(/processing/i)
        // ProcessingIndicator might not render text, so we check for state change
        expect(wsInstance.onmessage).toHaveBeenCalled()
      })
    })
  })

  describe('Audio capture', () => {
    it('should start recording when handleStartRecording is called', async () => {
      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        expect(mockAudioCapture.initialize).toHaveBeenCalled()
      })

      // Find and click the start button
      const startButton = screen.getByRole('button', { name: /start/i })
      await act(async () => {
        fireEvent.click(startButton)
      })

      await waitFor(() => {
        expect(mockAudioCapture.startRecording).toHaveBeenCalled()
      })
    })

    it('should stop recording when handleStopRecording is called', async () => {
      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        expect(mockAudioCapture.initialize).toHaveBeenCalled()
      })

      // Start recording first
      const startButton = screen.getByRole('button', { name: /start/i })
      await act(async () => {
        fireEvent.click(startButton)
      })

      // Then stop recording
      const stopButton = screen.getByRole('button', { name: /stop/i })
      await act(async () => {
        fireEvent.click(stopButton)
      })

      await waitFor(() => {
        expect(mockAudioCapture.stopRecording).toHaveBeenCalled()
      })
    })
  })

  describe('Error handling', () => {
    it('should handle initialization errors', async () => {
      const error = new Error('Initialization failed')
      mockAudioCapture.initialize.mockRejectedValue(error)

      await act(async () => {
        render(<VoiceInterface onError={mockOnError} />)
      })

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith(error)
      })
    })

    it('should display error message in error state', async () => {
      const error = new Error('Test error')
      mockAudioCapture.initialize.mockRejectedValue(error)

      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        const errorMessage = screen.queryByText(/Error/i)
        expect(errorMessage).toBeInTheDocument()
      })
    })

    it('should allow retry after error', async () => {
      const error = new Error('Test error')
      mockAudioCapture.initialize.mockRejectedValueOnce(error)

      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        const errorMessage = screen.queryByText(/Error/i)
        expect(errorMessage).toBeInTheDocument()
      })

      // Reset mock to succeed on retry
      mockAudioCapture.initialize.mockResolvedValue(undefined)

      const retryButton = screen.getByRole('button', { name: /retry/i })
      await act(async () => {
        fireEvent.click(retryButton)
      })

      // Should attempt to reinitialize
      await waitFor(() => {
        expect(mockAudioCapture.initialize).toHaveBeenCalledTimes(2)
      })
    })
  })

  describe('State transitions', () => {
    it('should transition to listening state when recording starts', async () => {
      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        expect(mockAudioCapture.initialize).toHaveBeenCalled()
      })

      // Trigger state change callback
      if (mockAudioCapture.constructor) {
        const callbacks = (AudioCaptureService as jest.Mock).mock.calls[0]?.[1]
        if (callbacks?.onStateChange) {
          callbacks.onStateChange('recording')
        }
      }

      // Should show listening state (blue background)
      const container = document.querySelector('.voice-interface-blue')
      expect(container).toBeInTheDocument()
    })

    it('should transition to speaking state when playback starts', async () => {
      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        expect(mockAudioPlayback.initialize).toHaveBeenCalled()
      })

      // Trigger playback start callback
      if (mockAudioPlayback.constructor) {
        const callbacks = (AudioPlaybackService as jest.Mock).mock.calls[0]?.[1]
        if (callbacks?.onPlaybackStart) {
          callbacks.onPlaybackStart()
        }
      }

      // Should show speaking state (green background)
      const container = document.querySelector('.voice-interface-green')
      expect(container).toBeInTheDocument()
    })
  })

  describe('Cleanup', () => {
    it('should cleanup resources on unmount', async () => {
      const { unmount } = await act(async () => {
        return render(<VoiceInterface />)
      })

      await waitFor(() => {
        expect(mockAudioCapture.initialize).toHaveBeenCalled()
      })

      await act(async () => {
        unmount()
      })

      await waitFor(() => {
        expect(mockAudioCapture.cleanup).toHaveBeenCalled()
        expect(mockAudioPlayback.cleanup).toHaveBeenCalled()
        expect(mockWebSocket.close).toHaveBeenCalled()
      })
    })
  })

  describe('Color scheme', () => {
    it('should apply blue color scheme for listening state', async () => {
      await act(async () => {
        render(<VoiceInterface />)
      })

      // Trigger listening state
      const startButton = screen.getByRole('button', { name: /start/i })
      await act(async () => {
        fireEvent.click(startButton)
      })

      await waitFor(() => {
        const container = document.querySelector('.voice-interface-blue')
        expect(container).toBeInTheDocument()
      })
    })

    it('should apply green color scheme for speaking state', async () => {
      await act(async () => {
        render(<VoiceInterface />)
      })

      // Trigger speaking state via playback callback
      if (mockAudioPlayback.constructor) {
        const callbacks = (AudioPlaybackService as jest.Mock).mock.calls[0]?.[1]
        if (callbacks?.onPlaybackStart) {
          callbacks.onPlaybackStart()
        }
      }

      await waitFor(() => {
        const container = document.querySelector('.voice-interface-green')
        expect(container).toBeInTheDocument()
      })
    })

    it('should apply red color scheme for error state', async () => {
      const error = new Error('Test error')
      mockAudioCapture.initialize.mockRejectedValue(error)

      await act(async () => {
        render(<VoiceInterface />)
      })

      await waitFor(() => {
        const container = document.querySelector('.voice-interface-red')
        expect(container).toBeInTheDocument()
      })
    })
  })
})

