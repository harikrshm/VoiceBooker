# Voice Agent Testing Guide

This guide explains how to test the Speech Gateway integration with AssemblyAI (ASR) and ElevenLabs (TTS).

## Prerequisites

1. **API Keys**: Ensure you have the following environment variables set in `.env.local`:
   ```
   ASSEMBLYAI_API_KEY=your_assemblyai_key
   ELEVENLABS_API_KEY=your_elevenlabs_key
   ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM  # Optional, defaults to Rachel
   ```

   **Getting API Keys:**
   - **AssemblyAI**: Sign up at https://www.assemblyai.com/ and get your API key from the dashboard
   - **ElevenLabs**: Sign up at https://elevenlabs.io/ and get your API key from Profile Settings → API Keys

2. **Dependencies**: Make sure all dependencies are installed:
   ```bash
   npm install
   ```

3. **Microphone**: A working microphone for voice input testing.

4. **Audio Requirements for AssemblyAI v3 API**:
   - Sample rate: 16kHz (required)
   - Format: PCM16 (16-bit signed little-endian)
   - Chunk duration: **50-1000ms** (important! chunks outside this range will be rejected)

---

## Quick Start

### 1. Run the Test Server

```bash
npx tsx scripts/test-server.ts
```

You should see:
```
=== Voice Agent Test Server ===
WebSocket server: ws://localhost:3001
Test client: http://localhost:3002

Environment:
  ASSEMBLYAI_API_KEY: ✅ Set
  ELEVENLABS_API_KEY: ✅ Set
  ELEVENLABS_VOICE_ID: 21m00Tcm4TlvDq8ikWAM (default)

Waiting for connections...
```

### 2. Open the Test Client

Open your browser and navigate to:
```
http://localhost:3002
```

### 3. Test Voice Interaction

1. Click **"Start Listening"** to begin voice capture
2. Speak clearly into your microphone
3. Watch the partial transcription appear in real-time
4. After you pause, the final transcription will appear
5. The agent will respond with TTS audio (echoing what you said)

---

## Individual Component Tests

### Test AssemblyAI (ASR) Only

```bash
npx tsx scripts/test-assemblyai.ts
```

Expected output:
```
=== AssemblyAI Integration Test ===

✅ API key found

✅ AssemblyAI service created

--- Test 1: Connection ---
Connecting to AssemblyAI...
📡 State changed: connecting
📡 State changed: connected
🎬 Session started: <session-id>
✅ Connected in <time>ms

--- Test 2: Send Audio ---
Sending test audio (1 second of silence)...
✅ Sent <n> audio chunks
Waiting for transcription (3 seconds)...

--- Test 3: Disconnect ---
✅ Disconnected

=== All Tests Passed ===
```

### Test ElevenLabs (TTS) Only

```bash
npx tsx scripts/test-elevenlabs.ts
```

Expected output:
```
=== ElevenLabs Integration Test ===

✅ API key found
   Voice ID: 21m00Tcm4TlvDq8ikWAM (default)

✅ ElevenLabs service created

--- Test 1: Non-streaming Synthesis ---
Text: "Hello! This is a test..."
Synthesizing...
✅ Synthesis completed in <time>ms
   Audio size: <bytes> bytes
   Saved to: test-output/elevenlabs-test.mp3

--- Test 2: Streaming Synthesis ---
Text: "This is a streaming test..."
✅ Streaming completed
   First chunk latency: <time>ms
   Total time: <time>ms
   Saved to: test-output/elevenlabs-stream-test.mp3

--- Test 3: Get Available Voices ---
✅ Found <n> voices

=== All Tests Passed ===
```

The test audio files are saved to `test-output/` directory. You can play them to verify TTS quality.

---

## Test Scenarios

### 1. Basic Transcription (Task 9.2)

**Steps:**
1. Start the test server
2. Open the test client
3. Click "Start Listening"
4. Say: "Hello, can you hear me?"
5. Pause and wait for final transcription

**Expected:**
- Partial transcriptions appear as you speak
- Final transcription shows complete sentence
- Console shows: `[session-id] Final: "Hello, can you hear me?"`

### 2. TTS Playback (Task 9.3)

**Steps:**
1. Complete a transcription (step 1)
2. Wait for the agent response

**Expected:**
- Agent responds with: "You said: Hello, can you hear me?"
- Audio plays through speakers
- Status shows "Speaking..."

### 3. Full Conversation Flow (Task 9.4)

**Steps:**
1. Say: "Book an appointment for tomorrow"
2. Wait for response
3. Say: "At 2 PM"
4. Wait for response

**Expected:**
- Each utterance is transcribed
- Agent responds to each message
- Conversation flows naturally

### 4. Partial Transcript Feedback (Task 9.5)

**Steps:**
1. Start speaking slowly: "I... would... like... to..."
2. Watch the transcript area

**Expected:**
- Partial text appears in gray/italic
- Updates in real-time as you speak
- Final text appears in green when you pause

### 5. Barge-in Test (Task 9.6)

**Steps:**
1. Say something to trigger a long TTS response
2. While the agent is speaking, say "Stop"
3. Observe the behavior

**Expected:**
- Agent audio stops immediately
- Console shows: `[session-id] Barge-in detected!`
- Your new speech is transcribed

### 6. Latency Measurement (Task 9.7)

**Steps:**
1. Open browser developer tools (F12)
2. Go to Network tab
3. Start listening and speak
4. Measure time from speech end to:
   - Final transcript (target: < 500ms)
   - First TTS audio chunk (target: < 300ms)

**Expected:**
- STT latency: < 500ms
- TTS first chunk: < 300ms

### 7. Reconnection Test (Task 9.9)

**Steps:**
1. Start the test server
2. Connect with test client
3. Stop the test server (Ctrl+C)
4. Observe reconnection attempts in console
5. Restart the test server

**Expected:**
- Client shows "Disconnected"
- Reconnection attempts with exponential backoff
- Connection restored when server is back

---

## Troubleshooting

### "ASSEMBLYAI_API_KEY not set"
Make sure your `.env.local` file contains the API key and restart the server.

### "Failed to start session"
- Check your API key is valid
- Verify internet connection
- Check AssemblyAI service status

### No audio playback
- Check browser audio permissions
- Verify speakers/headphones are working
- Check console for errors

### Transcription not appearing
- Speak clearly and close to microphone
- Check microphone permissions in browser
- Verify audio is being sent (check visualizer)

### High latency
- Check internet connection
- Try a different AssemblyAI region
- Reduce audio chunk size

---

## Unit Tests

Run all Speech Gateway unit tests:

```bash
npx jest src/services/audioPreprocessor.test.ts \
         src/services/assemblyAIService.test.ts \
         src/services/elevenLabsService.test.ts \
         src/services/speechGateway.test.ts \
         src/services/websocketService.test.ts \
         --no-coverage --forceExit
```

Expected: **129 tests passing**

---

## Architecture Overview

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Test Client   │────▶│   Test Server    │────▶│ Speech Gateway  │
│  (Browser)      │◀────│  (WebSocket)     │◀────│                 │
└─────────────────┘     └──────────────────┘     └────────┬────────┘
                                                          │
                              ┌───────────────────────────┼───────────────────────────┐
                              │                           │                           │
                              ▼                           ▼                           ▼
                    ┌─────────────────┐        ┌─────────────────┐        ┌─────────────────┐
                    │  AssemblyAI     │        │   ElevenLabs    │        │  Conversation   │
                    │  (ASR)          │        │   (TTS)         │        │  Orchestrator   │
                    └─────────────────┘        └─────────────────┘        └─────────────────┘
```

---

## Support

If you encounter issues:
1. Check the console logs for detailed error messages
2. Verify API keys are correct and have sufficient credits
3. Test individual components using the separate test scripts
4. Review the unit tests for expected behavior

