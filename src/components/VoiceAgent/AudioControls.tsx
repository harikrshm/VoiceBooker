/**
 * Audio Controls Component
 * 
 * Microphone button for starting/stopping audio recording.
 * Button state changes based on voice interface state.
 */

'use client'

import { VoiceState } from '@/types/voice'
import { Button } from '@/components/ui/button'

interface AudioControlsProps {
  state: VoiceState
  onStart: () => void
  onStop: () => void
  onRetry?: () => void
}

export function AudioControls({ state, onStart, onStop, onRetry }: AudioControlsProps) {
  const isRecording = state === 'listening'
  const isPlaying = state === 'speaking'
  const isProcessing = state === 'processing'
  const isError = state === 'error'

  const handleClick = () => {
    if (isError && onRetry) {
      onRetry()
    } else if (isRecording) {
      onStop()
    } else if (!isPlaying && !isProcessing) {
      onStart()
    }
  }

  const getButtonText = () => {
    if (isError) return 'Retry'
    if (isRecording) return 'Stop'
    if (isPlaying || isProcessing) return '...'
    return 'Start'
  }

  const isDisabled = isPlaying || isProcessing

  return (
    <div className="audio-controls-container">
      <Button
        onClick={handleClick}
        disabled={isDisabled}
        className={`audio-control-button audio-control-${state}`}
        size="lg"
      >
        <MicrophoneIcon isRecording={isRecording} />
        <span>{getButtonText()}</span>
      </Button>

      <style jsx>{`
        .audio-controls-container {
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .audio-control-button {
          width: 120px;
          height: 120px;
          border-radius: 50%;
          font-size: 1.25rem;
          font-weight: 600;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          transition: all 0.3s ease;
          border: 3px solid white;
        }

        .audio-control-button:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .audio-control-listening {
          background: rgba(59, 130, 246, 0.9);
          color: white;
          box-shadow: 0 0 20px rgba(59, 130, 246, 0.5);
        }

        .audio-control-listening:hover:not(:disabled) {
          background: rgba(59, 130, 246, 1);
          transform: scale(1.05);
        }

        .audio-control-speaking {
          background: rgba(16, 185, 129, 0.9);
          color: white;
        }

        .audio-control-error {
          background: rgba(239, 68, 68, 0.9);
          color: white;
        }

        .audio-control-error:hover:not(:disabled) {
          background: rgba(239, 68, 68, 1);
          transform: scale(1.05);
        }

        .audio-control-idle,
        .audio-control-processing {
          background: rgba(107, 114, 128, 0.9);
          color: white;
        }
      `}</style>
    </div>
  )
}

/**
 * Simple microphone icon component
 */
function MicrophoneIcon({ isRecording }: { isRecording: boolean }) {
  return (
    <svg
      width="32"
      height="32"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={isRecording ? 'pulse-animation' : ''}
    >
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
      <style jsx>{`
        .pulse-animation {
          animation: pulse 1.5s ease-in-out infinite;
        }

        @keyframes pulse {
          0%, 100% {
            opacity: 1;
            transform: scale(1);
          }
          50% {
            opacity: 0.7;
            transform: scale(1.1);
          }
        }
      `}</style>
    </svg>
  )
}

