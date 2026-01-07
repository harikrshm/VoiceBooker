/**
 * Voice Interface Component
 * 
 * Main component for voice agent interaction.
 * Manages three states: listening, speaking, and error.
 * Integrates WebSocket, audio capture, and audio playback.
 */

'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { AudioCaptureService, checkAudioSupport, requestMicrophonePermission } from '@/services/audioCaptureService'
import { AudioPlaybackService, checkPlaybackSupport } from '@/services/audioPlaybackService'
import { VoiceState } from '@/types/voice'
import { VoiceWaveform } from './VoiceWaveform'
import { AudioControls } from './AudioControls'
import { ProcessingIndicator } from './ProcessingIndicator'
import { v4 as uuidv4 } from 'uuid'

/**
 * WebSocket message types
 */
type WebSocketMessage = 
  | { type: 'stt_response'; sessionId: string; transcription: string; chunkIndex: number; isFinal: boolean }
  | { type: 'tts_response'; sessionId: string; audio: string; format: string; sampleRate: number }
  | { type: 'error'; error: string; details?: string }
  | { type: 'connection_status'; status: 'connected' | 'disconnected' | 'reconnecting'; message?: string }
  | { type: 'processing_status'; sessionId: string; status: 'started' | 'in_progress' | 'completed'; stage: 'stt' | 'llm' | 'tts'; message?: string }

interface VoiceInterfaceProps {
  websocketUrl?: string
  onTranscription?: (text: string) => void
  onError?: (error: Error) => void
}

export function VoiceInterface({ 
  websocketUrl = 'ws://localhost:3001/voice',
  onTranscription,
  onError,
}: VoiceInterfaceProps) {
  const [state, setState] = useState<VoiceState>('idle')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [processingStage, setProcessingStage] = useState<'stt' | 'llm' | 'tts' | null>(null)
  const [sessionId] = useState<string>(() => uuidv4())
  
  const audioCaptureRef = useRef<AudioCaptureService | null>(null)
  const audioPlaybackRef = useRef<AudioPlaybackService | null>(null)
  const websocketRef = useRef<WebSocket | null>(null)
  const chunkIndexRef = useRef<number>(0)
  const isInitializedRef = useRef<boolean>(false)

  /**
   * Initialize audio services and check browser support
   */
  useEffect(() => {
    const initialize = async () => {
      try {
        // Check browser support
        const audioSupport = checkAudioSupport()
        const playbackSupport = checkPlaybackSupport()

        if (!audioSupport.supported || !playbackSupport.supported) {
          setState('error')
          setErrorMessage('Browser does not support required audio APIs')
          return
        }

        // Request microphone permission
        const permission = await requestMicrophonePermission()
        if (!permission.granted) {
          setState('error')
          setErrorMessage('Microphone permission denied. Please enable microphone access.')
          return
        }

        // Initialize audio capture service
        const audioCapture = new AudioCaptureService(
          {
            sampleRate: 44100,
            chunkSizeMs: 250,
          },
          {
            onProcessedChunk: (base64Audio, timestamp) => {
              sendSTTRequest(base64Audio)
            },
            onError: (error) => {
              handleError(error)
            },
            onStateChange: (captureState) => {
              if (captureState === 'recording') {
                setState('listening')
              }
            },
          }
        )

        await audioCapture.initialize()
        audioCaptureRef.current = audioCapture

        // Initialize audio playback service
        const audioPlayback = new AudioPlaybackService(
          {
            sampleRate: 48000,
            bufferSizeSeconds: 2.5,
          },
          {
            onPlaybackStart: () => {
              setState('speaking')
            },
            onPlaybackEnd: () => {
              setState('idle')
            },
            onPlaybackError: (error) => {
              handleError(error)
            },
            onStateChange: (playbackState) => {
              if (playbackState === 'playing') {
                setState('speaking')
              } else if (playbackState === 'stopped' && state !== 'listening') {
                setState('idle')
              }
            },
          }
        )

        await audioPlayback.initialize()
        audioPlaybackRef.current = audioPlayback

        // Connect WebSocket
        connectWebSocket()

        isInitializedRef.current = true
        setState('idle')
      } catch (error: any) {
        handleError(error)
      }
    }

    initialize()

    // Cleanup on unmount
    return () => {
      cleanup()
    }
  }, [])

  /**
   * Connect to WebSocket server
   */
  const connectWebSocket = useCallback(() => {
    // Close existing connection if any
    if (websocketRef.current) {
      try {
        websocketRef.current.close()
      } catch (e) {
        // Ignore errors when closing
      }
      websocketRef.current = null
    }

    try {
      console.log(`Attempting to connect to WebSocket: ${websocketUrl}`)
      const ws = new WebSocket(websocketUrl)

      ws.onopen = () => {
        console.log('✅ WebSocket connected successfully')
        setErrorMessage(null)
        // Don't set state to error if connection succeeds
      }

      ws.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data)
          handleWebSocketMessage(message)
        } catch (error) {
          console.error('Error parsing WebSocket message:', error)
        }
      }

      ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        // Don't immediately show error - wait for onclose to determine if it's a connection failure
        // The error event doesn't provide much info, so we'll handle it in onclose
      }

      ws.onclose = (event) => {
        console.log(`WebSocket closed. Code: ${event.code}, Reason: ${event.reason || 'No reason provided'}`)
        
        // Only show error if it wasn't a normal closure
        if (event.code !== 1000 && event.code !== 1001) {
          const errorMsg = event.reason || `WebSocket connection failed (code: ${event.code}). Make sure the WebSocket server is running on ${websocketUrl}`
          console.error('WebSocket connection error:', errorMsg)
          
          // Only set error state if we're still initialized (not unmounting)
          if (isInitializedRef.current) {
            setState('error')
            setErrorMessage(`WebSocket connection failed. Please ensure the server is running on ${websocketUrl}`)
          }
        }
        
        // Attempt to reconnect after delay (only if still initialized)
        if (isInitializedRef.current) {
          setTimeout(() => {
            if (isInitializedRef.current && websocketRef.current?.readyState !== WebSocket.OPEN) {
              console.log('Attempting to reconnect WebSocket...')
              connectWebSocket()
            }
          }, 3000)
        }
      }

      websocketRef.current = ws
    } catch (error: any) {
      console.error('Failed to create WebSocket:', error)
      const errorMsg = `Failed to connect WebSocket: ${error.message}. Please check if the server is running on ${websocketUrl}`
      if (isInitializedRef.current) {
        setState('error')
        setErrorMessage(errorMsg)
        if (onError) {
          onError(new Error(errorMsg))
        }
      }
    }
  }, [websocketUrl, onError])

  /**
   * Handle WebSocket messages
   */
  const handleWebSocketMessage = useCallback((message: WebSocketMessage) => {
    switch (message.type) {
      case 'stt_response':
        handleSTTResponse(message)
        break

      case 'tts_response':
        handleTTSResponse(message)
        break

      case 'error':
        handleError(new Error(message.error))
        break

      case 'connection_status':
        if (message.status === 'connected') {
          console.log('WebSocket connection established')
        }
        break

      case 'processing_status':
        if (message.status === 'started' || message.status === 'in_progress') {
          setProcessingStage(message.stage)
          setState('processing')
        } else if (message.status === 'completed') {
          setProcessingStage(null)
        }
        break
    }
  }, [])

  /**
   * Handle STT response
   */
  const handleSTTResponse = useCallback((message: { transcription: string; isFinal: boolean }) => {
    if (message.transcription && message.isFinal) {
      if (onTranscription) {
        onTranscription(message.transcription)
      }
      // TODO: Integrate with conversation engine
      // For now, we'll just process the transcription
      processTranscription(message.transcription)
    }
  }, [onTranscription])

  /**
   * Process transcription and generate response
   */
  const processTranscription = useCallback(async (text: string) => {
    try {
      setProcessingStage('llm')
      setState('processing')

      // TODO: Integrate with GroqService and DialogManager
      // For now, generate a simple response
      const response = `You said: ${text}`

      // Request TTS
      sendTTSRequest(response)
    } catch (error: any) {
      handleError(error)
    }
  }, [])

  /**
   * Handle TTS response
   */
  const handleTTSResponse = useCallback(async (message: { audio: string; format: string }) => {
    try {
      if (audioPlaybackRef.current) {
        await audioPlaybackRef.current.addAudio(message.audio, message.format)
      }
    } catch (error: any) {
      handleError(error)
    }
  }, [])

  /**
   * Send STT request via WebSocket
   */
  const sendSTTRequest = useCallback((base64Audio: string) => {
    if (websocketRef.current?.readyState === WebSocket.OPEN) {
      const message = {
        type: 'stt_request',
        sessionId,
        audio: base64Audio,
        format: 'audio/wav',
        sampleRate: 16000,
        chunkIndex: chunkIndexRef.current++,
      }

      websocketRef.current.send(JSON.stringify(message))
    }
  }, [sessionId])

  /**
   * Send TTS request via WebSocket
   */
  const sendTTSRequest = useCallback((text: string) => {
    if (websocketRef.current?.readyState === WebSocket.OPEN) {
      const message = {
        type: 'tts_request',
        sessionId,
        text,
        voice: 'alloy',
      }

      websocketRef.current.send(JSON.stringify(message))
    }
  }, [sessionId])

  /**
   * Handle errors
   */
  const handleError = useCallback((error: Error) => {
    console.error('VoiceInterface error:', error)
    setState('error')
    setErrorMessage(error.message || 'An error occurred')
    
    if (onError) {
      onError(error)
    }
  }, [onError])

  /**
   * Start recording
   */
  const handleStartRecording = useCallback(async () => {
    try {
      if (audioCaptureRef.current) {
        chunkIndexRef.current = 0
        await audioCaptureRef.current.startRecording()
        setState('listening')
        setErrorMessage(null)
      }
    } catch (error: any) {
      handleError(error)
    }
  }, [])

  /**
   * Stop recording
   */
  const handleStopRecording = useCallback(() => {
    if (audioCaptureRef.current) {
      audioCaptureRef.current.stopRecording()
      setState('idle')
    }
  }, [])

  /**
   * Retry after error
   */
  const handleRetry = useCallback(() => {
    setErrorMessage(null)
    setState('idle')
  }, [])

  /**
   * Cleanup resources
   */
  const cleanup = useCallback(async () => {
    if (audioCaptureRef.current) {
      await audioCaptureRef.current.cleanup()
    }
    if (audioPlaybackRef.current) {
      await audioPlaybackRef.current.cleanup()
    }
    if (websocketRef.current) {
      websocketRef.current.close()
    }
    isInitializedRef.current = false
  }, [])

  // Determine color scheme based on state
  const getColorScheme = () => {
    switch (state) {
      case 'listening':
        return 'blue'
      case 'speaking':
        return 'green'
      case 'error':
        return 'red'
      case 'processing':
        return 'yellow'
      default:
        return 'gray'
    }
  }

  return (
    <div className={`voice-interface voice-interface-${getColorScheme()}`}>
      <div className="voice-interface-container">
        {/* Waveform Visualization */}
        <VoiceWaveform 
          state={state}
          isActive={state === 'listening' || state === 'speaking'}
        />

        {/* Processing Indicator */}
        {state === 'processing' && processingStage && (
          <ProcessingIndicator stage={processingStage} />
        )}

        {/* Error Message */}
        {state === 'error' && errorMessage && (
          <div className="voice-error-message">
            <p>Error</p>
            <p className="error-details">{errorMessage}</p>
          </div>
        )}

        {/* Audio Controls */}
        <AudioControls
          state={state}
          onStart={handleStartRecording}
          onStop={handleStopRecording}
          onRetry={handleRetry}
        />
      </div>

      <style jsx>{`
        .voice-interface {
          width: 100%;
          height: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background-color 0.3s ease;
        }

        .voice-interface-blue {
          background: linear-gradient(135deg, #3b82f6 0%, #1e40af 100%);
        }

        .voice-interface-green {
          background: linear-gradient(135deg, #10b981 0%, #059669 100%);
        }

        .voice-interface-red {
          background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%);
        }

        .voice-interface-yellow {
          background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
        }

        .voice-interface-gray {
          background: linear-gradient(135deg, #6b7280 0%, #4b5563 100%);
        }

        .voice-interface-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2rem;
          padding: 2rem;
        }

        .voice-error-message {
          text-align: center;
          color: white;
        }

        .voice-error-message p {
          margin: 0.5rem 0;
          font-size: 1.25rem;
          font-weight: 600;
        }

        .error-details {
          font-size: 0.875rem;
          opacity: 0.9;
        }
      `}</style>
    </div>
  )
}

