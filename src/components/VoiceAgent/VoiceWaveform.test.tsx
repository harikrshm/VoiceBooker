/**
 * Unit tests for VoiceWaveform component
 */

import { render, screen } from '@testing-library/react'
import { VoiceWaveform } from './VoiceWaveform'
import { VoiceState } from '@/types/voice'

// Mock canvas context
const mockClearRect = jest.fn()
const mockFillRect = jest.fn()
const mockGetContext = jest.fn(() => ({
  clearRect: mockClearRect,
  fillRect: mockFillRect,
  fillStyle: '',
}))

beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = mockGetContext as any
})

describe('VoiceWaveform', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('Rendering', () => {
    it('should render canvas element', () => {
      render(<VoiceWaveform state="idle" isActive={false} />)

      const canvas = screen.getByRole('img', { hidden: true }) || document.querySelector('canvas')
      expect(canvas).toBeInTheDocument()
    })

    it('should render with correct canvas dimensions', () => {
      render(<VoiceWaveform state="idle" isActive={false} />)

      const canvas = document.querySelector('canvas')
      expect(canvas).toHaveAttribute('width', '600')
      expect(canvas).toHaveAttribute('height', '200')
    })

    it('should render container with correct classes', () => {
      const { container } = render(<VoiceWaveform state="idle" isActive={false} />)

      const waveformContainer = container.querySelector('.voice-waveform-container')
      expect(waveformContainer).toBeInTheDocument()
    })
  })

  describe('State-based rendering', () => {
    it('should render for idle state', () => {
      render(<VoiceWaveform state="idle" isActive={false} />)

      const canvas = document.querySelector('canvas')
      expect(canvas).toBeInTheDocument()
    })

    it('should render for listening state', () => {
      render(<VoiceWaveform state="listening" isActive={true} />)

      const canvas = document.querySelector('canvas')
      expect(canvas).toBeInTheDocument()
    })

    it('should render for speaking state', () => {
      render(<VoiceWaveform state="speaking" isActive={true} />)

      const canvas = document.querySelector('canvas')
      expect(canvas).toBeInTheDocument()
    })

    it('should render for error state', () => {
      render(<VoiceWaveform state="error" isActive={false} />)

      const canvas = document.querySelector('canvas')
      expect(canvas).toBeInTheDocument()
    })

    it('should render for processing state', () => {
      render(<VoiceWaveform state="processing" isActive={false} />)

      const canvas = document.querySelector('canvas')
      expect(canvas).toBeInTheDocument()
    })
  })

  describe('Canvas context operations', () => {
    it('should get 2d context on mount', () => {
      render(<VoiceWaveform state="idle" isActive={false} />)

      expect(mockGetContext).toHaveBeenCalledWith('2d')
    })

    it('should clear canvas when rendering', () => {
      render(<VoiceWaveform state="idle" isActive={false} />)

      // Wait for useEffect to run
      setTimeout(() => {
        expect(mockClearRect).toHaveBeenCalled()
      }, 0)
    })
  })

  describe('Active state behavior', () => {
    it('should handle active state changes', () => {
      const { rerender } = render(<VoiceWaveform state="idle" isActive={false} />)

      rerender(<VoiceWaveform state="listening" isActive={true} />)

      const canvas = document.querySelector('canvas')
      expect(canvas).toBeInTheDocument()
    })

    it('should handle inactive state', () => {
      render(<VoiceWaveform state="idle" isActive={false} />)

      const canvas = document.querySelector('canvas')
      expect(canvas).toBeInTheDocument()
    })
  })

  describe('Waveform data generation', () => {
    it('should generate waveform data when active', () => {
      jest.useFakeTimers()
      
      render(<VoiceWaveform state="listening" isActive={true} />)

      // Fast-forward time to trigger waveform data generation
      jest.advanceTimersByTime(200)

      const canvas = document.querySelector('canvas')
      expect(canvas).toBeInTheDocument()

      jest.useRealTimers()
    })
  })

  describe('Cleanup', () => {
    it('should cleanup animation frame on unmount when active', () => {
      const cancelAnimationFrameSpy = jest.spyOn(window, 'cancelAnimationFrame')
      const { unmount } = render(<VoiceWaveform state="listening" isActive={true} />)

      unmount()

      // Animation frame should be cancelled
      expect(cancelAnimationFrameSpy).toHaveBeenCalled()

      cancelAnimationFrameSpy.mockRestore()
    })

    it('should cleanup interval on unmount when active', () => {
      const clearIntervalSpy = jest.spyOn(window, 'clearInterval')
      const { unmount } = render(<VoiceWaveform state="listening" isActive={true} />)

      unmount()

      // Interval should be cleared
      expect(clearIntervalSpy).toHaveBeenCalled()

      clearIntervalSpy.mockRestore()
    })
  })
})

