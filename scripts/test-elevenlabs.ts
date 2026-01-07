/**
 * ElevenLabs Integration Test
 * 
 * Tests TTS synthesis with ElevenLabs using actual API.
 * Run with: npx tsx --env-file=.env.local scripts/test-elevenlabs.ts
 */
import * as fs from 'fs'
import * as path from 'path'
import { ElevenLabsService } from '../src/services/elevenLabsService'

async function testElevenLabs() {
  console.log('=== ElevenLabs Integration Test ===\n')

  // Check API key
  if (!process.env.ELEVENLABS_API_KEY) {
    console.error('❌ ELEVENLABS_API_KEY not set in environment')
    process.exit(1)
  }
  console.log('✅ API key found')
  console.log(`   Voice ID: ${process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM (default)'}\n`)

  // Create service
  const service = new ElevenLabsService()
  console.log('✅ ElevenLabs service created\n')

  // Setup event listeners
  service.on('audioChunk', (sessionId, chunk) => {
    if (!chunk.isLast) {
      process.stdout.write('.')
    }
  })

  service.on('complete', (sessionId) => {
    console.log('\n✅ Synthesis complete')
  })

  service.on('error', (sessionId, error) => {
    console.error(`\n❌ Error: ${error.message}`)
  })

  try {
    // Test 1: Non-streaming synthesis
    console.log('--- Test 1: Non-streaming Synthesis ---')
    const testText = 'Hello! This is a test of the ElevenLabs text to speech service.'
    console.log(`Text: "${testText}"`)
    console.log('Synthesizing...')
    
    const startTime = Date.now()
    const result = await service.synthesize({ text: testText })
    const synthesisTime = Date.now() - startTime
    
    console.log(`✅ Synthesis completed in ${synthesisTime}ms`)
    console.log(`   Audio size: ${result.audioData.length} bytes`)
    console.log(`   Format: ${result.format}`)

    // Save to file
    const outputDir = path.join(process.cwd(), 'test-output')
    if (!fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true })
    }
    
    const outputFile = path.join(outputDir, 'elevenlabs-test.mp3')
    fs.writeFileSync(outputFile, result.audioData)
    console.log(`   Saved to: ${outputFile}`)

    // Test 2: Streaming synthesis
    console.log('\n--- Test 2: Streaming Synthesis ---')
    const streamText = 'This is a streaming test. The audio should arrive in chunks for lower latency.'
    console.log(`Text: "${streamText}"`)
    console.log('Streaming: ', '')
    
    const streamStartTime = Date.now()
    const chunks: Buffer[] = []
    let firstChunkTime: number | null = null
    
    for await (const chunk of service.synthesizeStream('test-session', { text: streamText })) {
      if (!firstChunkTime) {
        firstChunkTime = Date.now() - streamStartTime
      }
      chunks.push(chunk.data)
    }
    
    const totalStreamTime = Date.now() - streamStartTime
    const totalSize = chunks.reduce((sum, c) => sum + c.length, 0)
    
    console.log(`\n✅ Streaming completed`)
    console.log(`   First chunk latency: ${firstChunkTime}ms`)
    console.log(`   Total time: ${totalStreamTime}ms`)
    console.log(`   Chunks received: ${chunks.length}`)
    console.log(`   Total size: ${totalSize} bytes`)

    // Save streaming output
    const streamOutputFile = path.join(outputDir, 'elevenlabs-stream-test.mp3')
    fs.writeFileSync(streamOutputFile, Buffer.concat(chunks))
    console.log(`   Saved to: ${streamOutputFile}`)

    // Test 3: Get voices (optional - may fail on free tier)
    console.log('\n--- Test 3: Get Available Voices ---')
    try {
      const voices = await service.getVoices()
      console.log(`✅ Found ${voices.length} voices:`)
      voices.slice(0, 5).forEach(v => {
        console.log(`   - ${v.name} (${v.voice_id})`)
      })
      if (voices.length > 5) {
        console.log(`   ... and ${voices.length - 5} more`)
      }
    } catch (error: any) {
      console.log(`⚠️ Could not fetch voices (may require higher tier): ${error.message}`)
      console.log('   This is optional - TTS synthesis still works!')
    }

    console.log('\n=== All Tests Passed ===')
    console.log(`\nTest audio files saved to: ${outputDir}`)
    console.log('You can play them to verify the TTS quality.')

  } catch (error: any) {
    console.error(`\n❌ Test failed: ${error.message}`)
    process.exit(1)
  }
}

testElevenLabs()

