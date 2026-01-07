/**
 * Voice Waveform Component
 * 
 * Displays audio waveform visualization for listening and speaking states.
 * Uses a simple canvas-based waveform visualization.
 */

'use client'

import { useEffect, useRef, useState } from 'react'
import { VoiceState } from '@/types/voice'

interface VoiceWaveformProps {
  state: VoiceState
  isActive: boolean
}

export function VoiceWaveform({ state, isActive }: VoiceWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationFrameRef = useRef<number | null>(null)
  const intervalRef = useRef<NodeJS.Timeout | null>(null)
  const waveformDataRef = useRef<number[]>([])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const width = canvas.width
    const height = canvas.height

    const drawWaveform = (data: number[]) => {
      ctx.clearRect(0, 0, width, height)

      if (!isActive || data.length === 0) {
        // Draw static waveform when inactive
        drawStaticWaveform(ctx, width, height, state)
        return
      }

      // Draw animated waveform
      drawAnimatedWaveform(ctx, width, height, data, state)
    }

    const animate = (data: number[]) => {
      drawWaveform(data)
      if (isActive) {
        animationFrameRef.current = requestAnimationFrame(() => animate(data))
      }
    }

    if (isActive) {
      // Generate random waveform data for visualization
      const generateWaveformData = () => {
        const data: number[] = []
        const bars = 50
        for (let i = 0; i < bars; i++) {
          data.push(Math.random() * 0.5 + 0.3)
        }
        waveformDataRef.current = data
        return data
      }

      // Initial data generation
      const initialData = generateWaveformData()

      // Update data periodically (stored in ref, no re-render)
      intervalRef.current = setInterval(() => {
        generateWaveformData()
      }, 100)

      // Start animation loop
      const animateLoop = () => {
        drawWaveform(waveformDataRef.current)
        if (isActive) {
          animationFrameRef.current = requestAnimationFrame(animateLoop)
        }
      }
      animateLoop()

      return () => {
        if (intervalRef.current) {
          clearInterval(intervalRef.current)
        }
        if (animationFrameRef.current) {
          cancelAnimationFrame(animationFrameRef.current)
        }
      }
    } else {
      // Draw static waveform when inactive
      drawWaveform([])
    }
  }, [state, isActive]) // Removed waveformData from dependencies to prevent infinite loop

  const drawStaticWaveform = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: VoiceState
  ) => {
    ctx.fillStyle = state === 'error' ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.2)'
    const centerY = height / 2
    const barWidth = width / 50
    const spacing = 2

    for (let i = 0; i < 50; i++) {
      const x = i * (barWidth + spacing)
      const barHeight = state === 'error' ? height * 0.1 : height * 0.05
      ctx.fillRect(x, centerY - barHeight / 2, barWidth, barHeight)
    }
  }

  const drawAnimatedWaveform = (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    data: number[],
    state: VoiceState
  ) => {
    const centerY = height / 2
    const barWidth = width / data.length
    const spacing = 2
    const maxBarHeight = height * 0.8

    // Determine color based on state
    let color: string
    switch (state) {
      case 'listening':
        color = 'rgba(59, 130, 246, 0.8)' // Blue
        break
      case 'speaking':
        color = 'rgba(16, 185, 129, 0.8)' // Green
        break
      case 'error':
        color = 'rgba(239, 68, 68, 0.8)' // Red
        break
      default:
        color = 'rgba(255, 255, 255, 0.6)'
    }

    ctx.fillStyle = color

    data.forEach((value, index) => {
      const x = index * (barWidth + spacing)
      const barHeight = value * maxBarHeight
      ctx.fillRect(x, centerY - barHeight / 2, barWidth, barHeight)
    })
  }

  return (
    <div className="voice-waveform-container">
      <canvas
        ref={canvasRef}
        width={600}
        height={200}
        className="voice-waveform-canvas"
      />
      <style jsx>{`
        .voice-waveform-container {
          width: 100%;
          max-width: 600px;
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .voice-waveform-canvas {
          width: 100%;
          height: auto;
          border-radius: 8px;
          background: rgba(255, 255, 255, 0.1);
          backdrop-filter: blur(10px);
        }
      `}</style>
    </div>
  )
}

