/**
 * Voice Interface Test Page
 * 
 * Test page for manual testing of the voice agent interface.
 * Access at: http://localhost:3000/voice-test
 */

'use client'

import { VoiceInterface } from '@/components/VoiceAgent/VoiceInterface'
import { ErrorBoundary } from '@/components/ErrorBoundary'

export default function VoiceTestPage() {
  return (
    <main className="h-screen w-screen bg-gray-100">
      <ErrorBoundary>
        <div className="h-full w-full flex flex-col">
          <header className="bg-white shadow-sm p-4">
            <h1 className="text-2xl font-bold text-gray-800">Voice Agent Test Interface</h1>
            <p className="text-sm text-gray-600 mt-1">
              Test the voice booking agent. Click Start to begin.
            </p>
          </header>
          <div className="flex-1">
            <VoiceInterface
              websocketUrl={process.env.NEXT_PUBLIC_WEBSOCKET_URL || 'ws://localhost:3001/voice'}
              onTranscription={(text) => {
                console.log('User transcription:', text)
              }}
              onError={(error) => {
                console.error('Voice interface error:', error)
              }}
            />
          </div>
          <footer className="bg-white border-t p-4 text-sm text-gray-600">
            <p>
              <strong>Testing Instructions:</strong>
            </p>
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>Click "Start" button and grant microphone permission</li>
              <li>Speak clearly into your microphone</li>
              <li>Click "Stop" when finished speaking</li>
              <li>Wait for agent response</li>
              <li>Check browser console for logs</li>
            </ul>
          </footer>
        </div>
      </ErrorBoundary>
    </main>
  )
}

