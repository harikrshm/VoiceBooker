/**
 * AssemblyAI Integration Test
 * 
 * Tests real-time transcription with AssemblyAI using actual API.
 * Run with: npx tsx --env-file=.env.local scripts/test-assemblyai.ts
 */
import { AssemblyAIService } from '../src/services/assemblyAIService'

async function testAssemblyAI() {
  console.log('=== AssemblyAI Integration Test ===\n')

  // Check API key
  if (!process.env.ASSEMBLYAI_API_KEY) {
    console.error('❌ ASSEMBLYAI_API_KEY not set in environment')
    process.exit(1)
  }
  console.log('✅ API key found\n')

  // Create service
  const service = new AssemblyAIService()
  console.log('✅ AssemblyAI service created\n')

  // Setup event listeners
  service.on('stateChange', (state) => {
    console.log(`📡 State changed: ${state}`)
  })

  service.on('sessionStart', (data) => {
    console.log(`🎬 Session started: ${data.sessionId}`)
    console.log(`   Expires at: ${data.expiresAt}`)
  })

  service.on('partialTranscript', (result) => {
    console.log(`📝 Partial: "${result.text}" (confidence: ${result.confidence.toFixed(2)})`)
  })

  service.on('finalTranscript', (result) => {
    console.log(`✅ Final: "${result.text}" (confidence: ${result.confidence.toFixed(2)})`)
  })

  service.on('error', (error) => {
    console.error(`❌ Error: ${error.message}`)
  })

  service.on('reconnecting', (data) => {
    console.log(`🔄 Reconnecting: attempt ${data.attempt}, delay ${data.delay}ms`)
  })

  try {
    // Test 1: Connect to AssemblyAI
    console.log('\n--- Test 1: Connection ---')
    console.log('Connecting to AssemblyAI...')
    
    const startTime = Date.now()
    await service.connect()
    const connectionTime = Date.now() - startTime
    
    console.log(`✅ Connected in ${connectionTime}ms`)
    console.log(`   Session ID: ${service.getSessionId()}`)
    console.log(`   State: ${service.getConnectionState()}`)

    // Test 2: Send test audio (silence)
    console.log('\n--- Test 2: Send Audio ---')
    console.log('Sending test audio (1 second of silence)...')
    
    // Generate 1 second of silence (16kHz, 16-bit, mono)
    const sampleRate = 16000
    const duration = 1 // seconds
    const samples = sampleRate * duration
    const silenceBuffer = Buffer.alloc(samples * 2) // 2 bytes per sample (16-bit)
    
    // Send in chunks (100ms each - v3 API requires 50-1000ms chunks)
    const chunkDurationMs = 100 // 100ms chunks
    const chunkSamples = (sampleRate * chunkDurationMs) / 1000 // 1600 samples for 100ms at 16kHz
    const chunkBytes = chunkSamples * 2
    let sent = 0
    
    for (let i = 0; i < silenceBuffer.length; i += chunkBytes) {
      const chunk = silenceBuffer.slice(i, Math.min(i + chunkBytes, silenceBuffer.length))
      service.sendAudioChunk(chunk)
      sent++
    }
    
    console.log(`✅ Sent ${sent} audio chunks (${chunkDurationMs}ms each)`)

    // Wait a bit for any transcription
    console.log('Waiting for transcription (3 seconds)...')
    await new Promise(resolve => setTimeout(resolve, 3000))

    // Test 3: Disconnect
    console.log('\n--- Test 3: Disconnect ---')
    await service.disconnect()
    console.log(`✅ Disconnected`)
    console.log(`   State: ${service.getConnectionState()}`)

    console.log('\n=== All Tests Passed ===')
    console.log('\nNote: To test actual transcription, use the test server with microphone input.')

  } catch (error: any) {
    console.error(`\n❌ Test failed: ${error.message}`)
    await service.disconnect()
    process.exit(1)
  }
}

testAssemblyAI()

