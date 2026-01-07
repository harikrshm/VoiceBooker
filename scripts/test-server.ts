/**
 * Voice Agent Test Server
 * 
 * A standalone WebSocket server for testing the Speech Gateway.
 * Run with: npx tsx --env-file=.env.local scripts/test-server.ts
 * 
 * Then open test-client.html in a browser to test voice interaction.
 */
import { createServer } from 'http'
import { WebSocketServer, WebSocket } from 'ws'
import * as fs from 'fs'
import * as path from 'path'
import { SpeechGateway } from '../src/services/speechGateway'
import { VoiceConversationOrchestrator } from '../src/services/voiceConversationOrchestrator'
import { GroqService } from '../src/services/groqService'
import { DialogManager } from '../src/services/dialogManager'
import { BookingService } from '../src/services/bookingService'
import { WaitlistService } from '../src/services/waitlistService'
import { SlotManager } from '../src/services/slotManager'

const PORT = 3001
const HTTP_PORT = 3002

// Create Speech Gateway with API keys from environment
const speechGateway = new SpeechGateway({
  assemblyAIApiKey: process.env.ASSEMBLYAI_API_KEY,
  elevenLabsApiKey: process.env.ELEVENLABS_API_KEY,
  elevenLabsVoiceId: process.env.ELEVENLABS_VOICE_ID,
  enableBargein: true,
  enableLogging: true,
})

// Initialize Voice Conversation Orchestrator
let orchestrator: VoiceConversationOrchestrator | null = null
try {
  const groqService = new GroqService()
  const dialogManager = new DialogManager()
  const bookingService = new BookingService(groqService, new SlotManager())
  const waitlistService = new WaitlistService()
  const slotManager = new SlotManager()
  
  orchestrator = new VoiceConversationOrchestrator(
    groqService,
    dialogManager,
    bookingService,
    waitlistService,
    slotManager,
    {
      enableLogging: true,
    }
  )
  console.log('Voice Conversation Orchestrator initialized')
} catch (error: any) {
  console.error('Failed to initialize orchestrator:', error.message)
  console.log('Will use echo mode instead')
}

// Track sessions
const sessions = new Map<string, { ws: WebSocket; sessionId: string }>()

// Setup Speech Gateway event handlers
speechGateway.on('partialTranscript', (sessionId: string, text: string, confidence: number) => {
  console.log(`[${sessionId}] Partial: "${text}"`)
  broadcastToSession(sessionId, {
    type: 'partial_transcript',
    sessionId,
    text,
    confidence,
  })
})

speechGateway.on('finalTranscript', async (sessionId: string, text: string, confidence: number) => {
  console.log(`[${sessionId}] Final: "${text}"`)
  broadcastToSession(sessionId, {
    type: 'final_transcript',
    sessionId,
    text,
    confidence,
  })

  // Generate AI agent response using Voice Conversation Orchestrator
  if (text.trim()) {
    let response: string
    
    if (orchestrator) {
      try {
        const result = await orchestrator.processTranscription(text, sessionId)
        response = result.response
        console.log(`[${sessionId}] AI Response: "${response}"`)
        console.log(`[${sessionId}] Dialog State: ${result.state}`)
        if (result.functionCall) {
          console.log(`[${sessionId}] Function called: ${result.functionCall.name}`)
        }
      } catch (error: any) {
        console.error(`[${sessionId}] Orchestrator error:`, error.message)
        response = `I'm sorry, I encountered an error. Please try again.`
      }
    } else {
      // Fallback to echo if orchestrator not available
      response = `You said: ${text}`
      console.log(`[${sessionId}] Echo Response: "${response}"`)
    }
    
    broadcastToSession(sessionId, {
      type: 'tts_start',
      sessionId,
      text: response,
    })

    try {
      for await (const chunk of speechGateway.synthesizeSpeech(sessionId, response)) {
        broadcastToSession(sessionId, {
          type: 'tts_audio_chunk',
          sessionId,
          audio: chunk.toString('base64'),
          isComplete: false,
        })
      }
      
      broadcastToSession(sessionId, {
        type: 'tts_audio_chunk',
        sessionId,
        audio: '',
        isComplete: true,
      })
    } catch (error: any) {
      console.error(`[${sessionId}] TTS error:`, error.message)
      broadcastToSession(sessionId, {
        type: 'error',
        sessionId,
        error: error.message,
      })
    }
  }
})

speechGateway.on('bargein', (sessionId: string) => {
  console.log(`[${sessionId}] Barge-in detected!`)
  broadcastToSession(sessionId, {
    type: 'bargein',
    sessionId,
  })
})

speechGateway.on('asrError', (error: Error) => {
  console.error('ASR Error:', error.message)
})

speechGateway.on('ttsError', (sessionId: string, error: Error) => {
  console.error(`[${sessionId}] TTS Error:`, error.message)
})

function broadcastToSession(sessionId: string, message: any) {
  const session = Array.from(sessions.values()).find(s => s.sessionId === sessionId)
  if (session && session.ws.readyState === WebSocket.OPEN) {
    session.ws.send(JSON.stringify(message))
  }
}

function generateSessionId(): string {
  return `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

// Create WebSocket server
const wss = new WebSocketServer({ port: PORT })

wss.on('connection', async (ws: WebSocket) => {
  const sessionId = generateSessionId()
  sessions.set(sessionId, { ws, sessionId })
  
  console.log(`\n[${sessionId}] Client connected`)
  
  // Start Speech Gateway session
  try {
    await speechGateway.startSession(sessionId)
    console.log(`[${sessionId}] Speech Gateway session started`)
    
    ws.send(JSON.stringify({
      type: 'connected',
      sessionId,
      message: 'Connected to Voice Agent Test Server',
    }))
  } catch (error: any) {
    console.error(`[${sessionId}] Failed to start session:`, error.message)
    ws.send(JSON.stringify({
      type: 'error',
      sessionId,
      error: `Failed to start session: ${error.message}`,
    }))
  }

  let audioChunkCount = 0
  
  ws.on('message', async (data: Buffer) => {
    try {
      const message = JSON.parse(data.toString())
      
      switch (message.type) {
        case 'audio_chunk':
          audioChunkCount++
          const audioBuffer = Buffer.from(message.audio, 'base64')
          
          // Log every 50 chunks to avoid spam
          if (audioChunkCount % 50 === 1) {
            console.log(`[${sessionId}] Received audio chunk #${audioChunkCount}, size: ${audioBuffer.length} bytes, sampleRate: ${message.sampleRate}`)
          }
          
          await speechGateway.processAudioChunk(
            sessionId,
            audioBuffer,
            message.sampleRate || 48000,
            message.channels || 1
          )
          break
          
        case 'stop_playback':
          speechGateway.stopPlayback(sessionId)
          break
          
        default:
          console.log(`[${sessionId}] Unknown message type: ${message.type}`)
      }
    } catch (error: any) {
      console.error(`[${sessionId}] Message error:`, error.message)
    }
  })

  ws.on('close', async () => {
    console.log(`[${sessionId}] Client disconnected`)
    await speechGateway.endSession(sessionId)
    sessions.delete(sessionId)
  })

  ws.on('error', (error: Error) => {
    console.error(`[${sessionId}] WebSocket error:`, error.message)
  })
})

// Create HTTP server for serving test client
const httpServer = createServer((req, res) => {
  if (req.url === '/' || req.url === '/index.html') {
    const clientPath = path.join(__dirname, 'test-client.html')
    if (fs.existsSync(clientPath)) {
      res.writeHead(200, { 'Content-Type': 'text/html' })
      res.end(fs.readFileSync(clientPath))
    } else {
      res.writeHead(200, { 'Content-Type': 'text/html' })
      res.end(`
        <!DOCTYPE html>
        <html>
        <head><title>Voice Agent Test</title></head>
        <body>
          <h1>Voice Agent Test Server</h1>
          <p>Test client not found. Please create scripts/test-client.html</p>
          <p>WebSocket server running on ws://localhost:${PORT}</p>
        </body>
        </html>
      `)
    }
  } else {
    res.writeHead(404)
    res.end('Not found')
  }
})

httpServer.listen(HTTP_PORT)

console.log('=== Voice Agent Test Server ===')
console.log(`WebSocket server: ws://localhost:${PORT}`)
console.log(`Test client: http://localhost:${HTTP_PORT}`)
console.log('')
console.log('Environment:')
console.log(`  ASSEMBLYAI_API_KEY: ${process.env.ASSEMBLYAI_API_KEY ? '✅ Set' : '❌ Missing'}`)
console.log(`  ELEVENLABS_API_KEY: ${process.env.ELEVENLABS_API_KEY ? '✅ Set' : '❌ Missing'}`)
console.log(`  ELEVENLABS_VOICE_ID: ${process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM (default)'}`)
console.log('')
console.log('Waiting for connections...')

