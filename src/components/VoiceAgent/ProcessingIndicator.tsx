/**
 * Processing Indicator Component
 * 
 * Displays processing state UI for STT, LLM, and TTS stages.
 * Uses shadcn-style loading indicators.
 */

'use client'

import { useState, useEffect } from 'react'

interface ProcessingIndicatorProps {
  stage: 'stt' | 'llm' | 'tts'
}

export function ProcessingIndicator({ stage }: ProcessingIndicatorProps) {
  const [dots, setDots] = useState('')

  useEffect(() => {
    const interval = setInterval(() => {
      setDots((prev) => {
        if (prev.length >= 3) return ''
        return prev + '.'
      })
    }, 500)

    return () => clearInterval(interval)
  }, [])

  const getStageLabel = () => {
    switch (stage) {
      case 'stt':
        return 'Transcribing'
      case 'llm':
        return 'Processing'
      case 'tts':
        return 'Generating Speech'
      default:
        return 'Processing'
    }
  }

  return (
    <div className="processing-indicator">
      <div className="processing-spinner" />
      <p className="processing-text">
        {getStageLabel()}{dots}
      </p>

      <style jsx>{`
        .processing-indicator {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 1rem;
          padding: 1.5rem;
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.2);
        }

        .processing-spinner {
          width: 40px;
          height: 40px;
          border: 3px solid rgba(255, 255, 255, 0.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }

        .processing-text {
          color: white;
          font-size: 1rem;
          font-weight: 500;
          margin: 0;
          min-width: 120px;
          text-align: center;
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  )
}

