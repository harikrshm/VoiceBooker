# Product Requirements Document: Phase 3 - Voice Agent Integration

## 1. Introduction/Overview

Phase 3 transforms VoiceBooker from a text-based conversation interface into a fully voice-enabled agent. This phase integrates speech-to-text (STT) and text-to-speech (TTS) capabilities using Groq's audio models, enabling users to interact with the booking system entirely through voice. The system will process user speech input, route it through the existing conversation engine, and respond with synthesized speech, creating a natural voice conversation experience.

**Problem Statement:** Users want a hands-free, natural voice interaction experience for booking appointments without typing or reading text. The current text-based interface requires visual attention and manual input, which limits accessibility and convenience.

**Solution:** A voice-first interface that captures user speech, converts it to text for processing through the existing conversation engine, generates natural language responses, and converts those responses to speech for audio playback. The interface uses visual waveform animations to indicate listening and speaking states, with no text displayed during normal operation.

---

## 2. Goals

1. **Enable voice-based interaction** by integrating Groq STT to convert user speech to text
2. **Provide audio responses** by integrating Groq TTS to convert agent responses to speech
3. **Maintain conversation flow** by seamlessly routing voice input through existing conversation engine
4. **Create immersive voice UI** with waveform visualizations and state-based transitions
5. **Ensure audio quality** with proper buffer management and WebSocket streaming
6. **Enable voice logging** for debugging and conversation analysis
7. **Handle errors gracefully** with visual feedback when voice operations fail

---

## 3. User Stories

### Voice Interaction
- **US-V1:** As a user, I want to speak my booking request instead of typing so that I can book appointments hands-free.
- **US-V2:** As a user, I want to hear the agent's responses as speech so that I don't need to read text on screen.
- **US-V3:** As a user, I want to see visual feedback (waveform) when I'm speaking so that I know my voice is being captured.
- **US-V4:** As a user, I want to see visual feedback (waveform) when the agent is speaking so that I know when to listen.
- **US-V5:** As a user, I want smooth transitions between listening and speaking states so that the conversation feels natural.

### Audio Quality & Reliability
- **US-V6:** As a user, I want clear audio quality for both input and output so that I can communicate effectively.
- **US-V7:** As a user, I want to see error messages if voice processing fails so that I understand what went wrong.
- **US-V8:** As a user, I want the system to handle background noise gracefully so that my voice is still understood.

### Technical Experience
- **US-V9:** As a developer, I want voice conversations logged to files so that I can debug issues and analyze interactions.
- **US-V10:** As a developer, I want proper audio buffer management so that audio playback is smooth without glitches.

---

## 4. Functional Requirements

### 4.1 Speech-to-Text (STT) Integration

| ID | Requirement |
|----|-------------|
| FR-V1 | The system must capture user audio input from the browser microphone using Web Audio API |
| FR-V2 | The system must convert captured audio to text using Groq STT API |
| FR-V3 | The system must use request-response WebSocket pattern: send complete audio chunk, wait for full transcription response |
| FR-V4 | The system must support standard audio quality: 16kHz sample rate, 16-bit depth, mono channel |
| FR-V5 | The system must handle microphone permissions and request access when needed |
| FR-V6 | The system must process audio in chunks with proper buffer management |
| FR-V7 | The system must handle STT errors gracefully and display visual error feedback |
| FR-V8 | The system must pass transcribed text to the existing conversation engine (GroqService) |

### 4.2 Text-to-Speech (TTS) Integration

| ID | Requirement |
|----|-------------|
| FR-V9 | The system must convert agent text responses to speech using Groq TTS API |
| FR-V10 | The system must stream TTS audio output to the browser for playback |
| FR-V11 | The system must use Web Audio API for audio playback with proper buffer management |
| FR-V12 | The system must handle TTS errors gracefully and display visual error feedback |
| FR-V13 | The system must ensure audio playback is synchronized and smooth without glitches |
| FR-V14 | The system must support audio format conversion if needed for browser compatibility |

### 4.3 WebSocket Audio Streaming

| ID | Requirement |
|----|-------------|
| FR-V15 | The system must establish WebSocket connection for bidirectional audio communication |
| FR-V16 | The system must implement request-response pattern: send complete audio, receive complete transcription |
| FR-V17 | The system must handle WebSocket connection errors and reconnection logic |
| FR-V18 | The system must manage audio buffer queues to prevent overflow or underflow |
| FR-V19 | The system must support audio chunking for large audio streams |
| FR-V20 | The system must handle WebSocket message serialization/deserialization for audio data |

### 4.4 Browser Web Audio API Integration

| ID | Requirement |
|----|-------------|
| FR-V21 | The system must use MediaStream API to capture microphone input |
| FR-V22 | The system must use AudioContext API for audio processing and analysis |
| FR-V23 | The system must use AudioBuffer for managing audio data in memory |
| FR-V24 | The system must implement proper audio context lifecycle management (create, suspend, close) |
| FR-V25 | The system must handle browser audio context limitations (autoplay policies, user interaction requirements) |
| FR-V26 | The system must support audio format conversion (if needed) using Web Audio API nodes |

### 4.5 Audio Buffer Management

| ID | Requirement |
|----|-------------|
| FR-V27 | The system must implement audio input buffer to queue microphone data before sending to STT |
| FR-V28 | The system must implement audio output buffer to queue TTS audio before playback |
| FR-V29 | The system must prevent buffer overflow by implementing size limits and flow control |
| FR-V30 | The system must prevent buffer underflow by maintaining minimum buffer levels |
| FR-V31 | The system must clear buffers appropriately when transitioning between states |
| FR-V32 | The system must handle buffer errors gracefully without crashing the audio pipeline |

### 4.6 Voice Agent Interface

| ID | Requirement |
|----|-------------|
| FR-V33 | The system must create a completely separate voice interface from the existing text chat interface |
| FR-V34 | The system must display no text during normal voice operation (only waveforms and visual states) |
| FR-V35 | The system must implement three primary states: "listening" (State 1), "speaking" (State 2), and "error" (State 3) |
| FR-V36 | The system must use ElevenLabs Live Waveform component (shadcn template) for audio visualization |
| FR-V37 | The system must show waveform animation when user is speaking (State 1 - listening) |
| FR-V38 | The system must show waveform animation when agent is speaking (State 2 - speaking) |
| FR-V39 | The system must implement smooth fade/transition animations between listening and speaking states |
| FR-V40 | The system must provide visual color indicators for different states (e.g., blue for listening, green for speaking, red for error) |
| FR-V41 | The system must display "Error" message visually when voice operations fail (exception to no-text rule) |
| FR-V42 | The system must provide a manual start/stop microphone button (not automatic voice activation) |
| FR-V43 | The system must enable microphone button in State 1 (listening) to allow user to start/stop recording |
| FR-V44 | The system must disable microphone button in State 2 (speaking) to prevent recording during agent response |
| FR-V45 | The system must show processing/thinking states using shadcn template components (to be specified by user) |
| FR-V46 | The system must use color changes to help users understand current state (when to speak vs when to listen) |

### 4.7 Voice Logging

| ID | Requirement |
|----|-------------|
| FR-V42 | The system must log all user audio inputs (STT transcriptions) to Supabase database |
| FR-V43 | The system must log all agent text responses (before TTS conversion) to Supabase database |
| FR-V44 | The system must include timestamps for each logged entry |
| FR-V45 | The system must include session identifiers to group related conversations |
| FR-V46 | The system must store logs in Supabase `voice_logs` table with columns: id, session_id, timestamp, role, transcription, created_at |
| FR-V47 | The system must handle database write errors gracefully without interrupting voice flow |
| FR-V48 | The system must store only transcriptions (text), not audio files |
| FR-V49 | The system must format log entries with role (user/agent), timestamp, and transcription text |

### 4.8 Conversation Flow Integration

| ID | Requirement |
|----|-------------|
| FR-V49 | The system must route STT-transcribed text through existing GroqService for intent classification |
| FR-V50 | The system must route STT-transcribed text through existing DialogManager for state management |
| FR-V51 | The system must route STT-transcribed text through existing information extraction (topic, date/time, email, booking code) |
| FR-V52 | The system must use existing BookingService, WaitlistService for backend operations |
| FR-V53 | The system must maintain conversation context across voice interactions |
| FR-V54 | The system must handle conversation timeouts in voice mode (5-second timeout logic) |
| FR-V55 | The system must trigger existing email and calendar confirmation workflows after voice bookings |

### 4.9 Error Handling & Fallbacks

| ID | Requirement |
|----|-------------|
| FR-V56 | The system must display "Error" message and change UI to error state when STT fails |
| FR-V57 | The system must display "Error" message and change UI to error state when TTS fails |
| FR-V58 | The system must display "Error" message and change UI to error state when WebSocket connection fails |
| FR-V59 | The system must handle microphone permission denial gracefully with error state and clear message |
| FR-V60 | The system must handle browser compatibility issues with error state and clear messages |
| FR-V61 | The system must support modern browsers only (Chrome, Firefox, Safari, Edge - latest 2 versions) |
| FR-V62 | The system must detect Web Audio API support and show error state if unsupported |
| FR-V63 | The system must not implement automatic retry logic for failed STT/TTS calls |
| FR-V64 | The system must allow user to manually retry after error state is displayed |

---

## 5. Non-Goals (Out of Scope)

1. **Mobile browser support** - Phase 3 focuses on desktop browsers only
2. **Offline voice processing** - All STT/TTS processing requires internet connection to Groq API
3. **Voice authentication** - No voice-based user identification or authentication
4. **Multi-language support** - English only for Phase 3
5. **Voice commands for navigation** - Only booking-related conversations, no UI navigation via voice
6. **Voice activity detection (VAD)** - Manual start/stop of recording, no automatic detection
7. **Noise cancellation** - Basic audio handling only, no advanced noise reduction
8. **Voice recording playback** - Users cannot replay their own voice recordings
9. **Conversation history in voice mode** - No display of previous conversation turns
10. **Voice quality settings** - Fixed audio quality settings, no user-configurable options
11. **Real-time transcription display** - No live text display of what user is saying (waveform only)
12. **Voice cloning or custom voices** - Standard Groq TTS voices only

---

## 6. Design Considerations

### 6.1 Voice Interface UI Components

**Primary Component: Live Waveform**
- Use ElevenLabs Live Waveform component from shadcn template: https://ui.elevenlabs.io/docs/components/live-waveform
- Configure for three states:
  - **State 1 - Listening (Audio Input):** Active waveform showing user audio input in real-time
  - **State 2 - Speaking (Audio Output):** Active waveform showing agent audio output (animated playback)
  - **State 3 - Error:** Error state with distinct visual styling

**Microphone Button:**
- Manual start/stop button for microphone control
- **State 1 (Listening):** Button enabled/active - user can click to start/stop recording
- **State 2 (Speaking):** Button disabled (grayed out) - user cannot record while agent speaks
- **State 3 (Error):** Button state depends on error type (enabled for retry or disabled)

**State Management with Color Changes:**
- **State 1 - Listening:** Blue color scheme with pulsing animation - indicates user should speak
- **State 2 - Speaking:** Green color scheme with playing animation - indicates user should listen
- **State 3 - Error:** Red color scheme - indicates error condition

**State Transitions:**
- Smooth fade animations between listening and speaking states
- Visual color changes to distinguish states
- Transition duration: 300-500ms for smooth user experience

**Processing States:**
- Visual indicators for processing/thinking states using shadcn template components
- User will specify exact shadcn components for processing stages
- Processing states should be visually distinct from listening/speaking/error states

**Error Display:**
- Display "Error" message when voice operations fail
- Change UI to error state (red color scheme)
- Allow user to manually retry (no automatic retry)
- Error messages should be clear and actionable

### 6.2 Audio Flow Architecture

**Client-Side:**
```
User Microphone → Web Audio API (MediaStream) 
  → Float32 Audio Data 
  → Convert to Int16 PCM 
  → Downsample to 16kHz 
  → Encode to base64 
  → WebSocket (200-300ms chunks)
```

**Server-Side:**
```
WebSocket Receive → Decode base64 → Create WAV file 
  → HTTP POST to Groq STT API (https://api.groq.com/openai/v1/audio/transcriptions)
  → Receive JSON transcription
  → Send transcription via WebSocket
```

**Conversation Processing:**
```
Transcribed Text → Existing Conversation Engine 
  (GroqService, DialogManager, BookingService)
  → Agent Text Response
```

**TTS Flow:**
```
Agent Text Response → HTTP POST to Groq TTS API (https://api.groq.com/openai/v1/audio/speech)
  → Receive Binary Audio Stream (WAV 48kHz PCM)
  → Encode to base64
  → Send via WebSocket
```

**Client-Side Playback:**
```
WebSocket Receive → Decode base64 → AudioBuffer 
  → Web Audio API → Speaker
```

### 6.3 WebSocket Message Protocol

**STT Request (Client → Server via WebSocket):**
```json
{
  "type": "stt_request",
  "sessionId": "uuid",
  "audio": "base64_encoded_pcm_audio",
  "format": "audio/wav",
  "sampleRate": 16000,
  "chunkIndex": 0
}
```

**STT Response (Server → Client via WebSocket):**
```json
{
  "type": "stt_response",
  "sessionId": "uuid",
  "transcription": "user spoken text",
  "chunkIndex": 0,
  "isFinal": false
}
```

**Note:** Server wraps WebSocket messages and makes HTTP calls to Groq STT API:
- Server receives WebSocket message with base64 audio
- Server decodes base64 → creates WAV file
- Server makes HTTP POST to `https://api.groq.com/openai/v1/audio/transcriptions`
- Server sends transcription back via WebSocket

**TTS Request (Client → Server via WebSocket):**
```json
{
  "type": "tts_request",
  "sessionId": "uuid",
  "text": "agent response text",
  "voice": "alloy"
}
```

**TTS Response (Server → Client via WebSocket):**
```json
{
  "type": "tts_response",
  "sessionId": "uuid",
  "audio": "base64_encoded_audio_stream",
  "format": "audio/wav",
  "sampleRate": 48000
}
```

**Note:** Server wraps WebSocket messages and makes HTTP calls to Groq TTS API:
- Server receives WebSocket message with text
- Server makes HTTP POST to `https://api.groq.com/openai/v1/audio/speech`
- Server receives binary audio stream
- Server converts to base64 and sends via WebSocket

### 6.4 Voice Logging Database Schema

**Supabase Table: `voice_logs`**

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | Primary key (auto-generated) |
| session_id | VARCHAR | Session identifier to group related conversations |
| timestamp | TIMESTAMPTZ | Timestamp of the log entry |
| role | VARCHAR | Role: 'user' or 'agent' |
| transcription | TEXT | The transcribed text (user input or agent response) |
| created_at | TIMESTAMPTZ | Record creation timestamp (auto) |

**Log Entry Format:**
- Each conversation turn creates one log entry per role
- User speech → STT transcription → stored as role='user'
- Agent response → text (before TTS) → stored as role='agent'
- Session ID groups all entries from a single conversation session

**Example Log Entries:**
```
session_id: "abc123", timestamp: "2026-01-15 14:30:25", role: "user", transcription: "I want to book an appointment"
session_id: "abc123", timestamp: "2026-01-15 14:30:28", role: "agent", transcription: "Sure! What topic would you like to discuss?"
session_id: "abc123", timestamp: "2026-01-15 14:30:35", role: "user", transcription: "I need help with KYC"
session_id: "abc123", timestamp: "2026-01-15 14:30:38", role: "agent", transcription: "Great! When would you like to schedule this?"
```

**Note:** Audio files are NOT stored, only text transcriptions.

---

## 7. Technical Considerations

### 7.1 Tech Stack Additions

| Component | Technology |
|-----------|------------|
| Speech-to-Text | Groq STT API |
| Text-to-Speech | Groq TTS API |
| WebSocket Server | Node.js WebSocket library (ws) |
| Audio Capture | Browser Web Audio API (MediaStream, AudioContext) |
| Audio Playback | Browser Web Audio API (AudioBuffer, AudioContext) |
| UI Components | ElevenLabs Live Waveform (shadcn) |
| Audio Format | WAV (input), MP3/WAV (output) |

### 7.2 Audio Specifications

**Input Audio (STT):**
- Sample Rate: 16,000 Hz
- Bit Depth: 16-bit
- Channels: Mono
- Format: PCM WAV (recommended), also supports MP3, M4A
- Chunk Size: 200-300ms per chunk (~6.4-9.6 KB)
- Model: `whisper-large-v3-turbo`

**Output Audio (TTS):**
- Sample Rate: 48,000 Hz (PCM WAV for lowest latency)
- Bit Depth: 16-bit
- Channels: Mono
- Format: WAV (PCM) or MPEG
- Model: `playai-tts`
- Voice: `alloy` (default, other voices available)
- Response: Binary audio stream (read as ArrayBuffer)

### 7.3 Browser Compatibility

**Supported Browsers (Latest 2 Versions):**
- Chrome/Edge (Chromium-based)
- Firefox
- Safari

**Required APIs:**
- Web Audio API
- MediaStream API
- WebSocket API
- getUserMedia API

**Browser Detection:**
- Detect Web Audio API support on page load
- Show warning message if browser doesn't support required APIs
- Gracefully degrade or block voice interface if unsupported

### 7.4 Integration Points

**Existing Services to Reuse:**
- `src/services/groqService.ts` - For LLM conversation (intent classification, response generation, information extraction)
- `src/services/dialogManager.ts` - For conversation state management
- `src/services/bookingService.ts` - For booking CRUD operations
- `src/services/waitlistService.ts` - For waitlist management
- `src/services/emailService.ts` - For email confirmations
- `src/services/calendarService.ts` - For calendar event creation

**New Services to Create:**
- `src/services/sttService.ts` - Groq STT integration (HTTP wrapper for Whisper API)
- `src/services/ttsService.ts` - Groq TTS integration (HTTP wrapper for PlayAI TTS API)
- `src/services/voiceLogger.ts` - Voice conversation logging to Supabase database
- `src/services/audioBufferManager.ts` - Audio buffer management utilities
- `src/services/websocketService.ts` - WebSocket connection management (Node.js ws library)
- `src/services/audioProcessor.ts` - Client-side audio processing (Float32 → Int16 PCM conversion)
- `src/services/vadService.ts` - Voice Activity Detection (server-side)

**New Components to Create:**
- `src/components/VoiceAgent/VoiceInterface.tsx` - Main voice interface component with state management
- `src/components/VoiceAgent/VoiceWaveform.tsx` - Waveform visualization wrapper (ElevenLabs Live Waveform)
- `src/components/VoiceAgent/AudioControls.tsx` - Manual start/stop microphone button
- `src/components/VoiceAgent/ProcessingIndicator.tsx` - Processing/thinking state UI (shadcn components, to be specified)

**New Database Migration:**
- `supabase/migrations/003_create_voice_logs_table.sql` - Create voice_logs table for storing transcriptions

**New API Routes:**
- `src/app/api/voice/websocket/route.ts` - WebSocket server endpoint (handles both STT and TTS)
  - Receives audio chunks via WebSocket
  - Makes HTTP calls to Groq STT/TTS APIs
  - Returns responses via WebSocket
- `src/app/api/voice/stt/route.ts` - Direct HTTP STT endpoint (optional, for testing)
- `src/app/api/voice/tts/route.ts` - Direct HTTP TTS endpoint (optional, for testing)

### 7.5 Performance Considerations

**Audio Buffer Sizing:**
- Input buffer: 200-300ms chunks (optimal for Whisper API)
- Output buffer: 2-3 seconds of audio (prevent underflow)
- Buffer management: Clear buffers on state transitions
- Chunk processing: Send micro-batches (200-300ms) to Whisper for real-time feel

**WebSocket Optimization:**
- Compress audio data before transmission (if possible)
- Batch small audio chunks to reduce WebSocket message overhead
- Implement connection pooling for multiple concurrent users

**Memory Management:**
- Release audio buffers when not in use
- Clean up AudioContext on component unmount
- Limit concurrent audio processing to prevent memory leaks

### 7.6 Security Considerations

**Audio Data Privacy:**
- Audio data should not be stored permanently (only temporary buffers)
- Voice logs should be stored securely with access controls
- WebSocket connections should use WSS (secure) in production

**API Key Security:**
- Groq API keys should remain server-side only
- STT/TTS API calls should be made from server, not client
- Never expose API keys in client-side code

---

## 8. Success Metrics

1. **Voice Recognition Accuracy:** >90% correct transcription of user speech (measured by manual review)
2. **TTS Quality:** >95% user satisfaction with agent voice clarity and naturalness (user feedback)
3. **Conversation Completion Rate:** >80% of voice conversations result in successful booking/reschedule/cancel (same as text interface)
4. **Audio Latency:** <2 seconds from user speech end to agent response start
5. **Error Rate:** <5% of voice interactions encounter STT or TTS errors
6. **Browser Compatibility:** Voice interface works on 95%+ of supported browsers
7. **User Adoption:** >50% of users prefer voice interface over text interface (if both available)

---

## 9. Open Questions (Resolved)

### 9.1 Groq STT/TTS API Details ✅ RESOLVED

**Speech-to-Text (STT) Endpoint:**
- **Endpoint:** `POST https://api.groq.com/openai/v1/audio/transcriptions`
- **Headers:**
  - `Authorization: Bearer GROQ_API_KEY`
  - `Content-Type: multipart/form-data`
- **Request:** HTTP file upload (multipart/form-data)
  - `file`: Audio file (WAV, MP3, M4A)
  - `model`: `whisper-large-v3-turbo`
- **Response:** JSON
  ```json
  {
    "text": "I would like to book an appointment for tomorrow at 4 PM."
  }
  ```
- **Supported Audio Formats:** WAV (best), MP3, M4A
- **Recommended Format:** PCM WAV, 16 kHz, Mono, 16-bit signed

**Text-to-Speech (TTS) Endpoint:**
- **Endpoint:** `POST https://api.groq.com/openai/v1/audio/speech`
- **Headers:**
  - `Authorization: Bearer GROQ_API_KEY`
  - `Content-Type: application/json`
- **Request:** JSON
  ```json
  {
    "model": "playai-tts",
    "voice": "alloy",
    "input": "Your appointment has been booked successfully."
  }
  ```
- **Response:** Binary audio stream (not JSON)
  - Format: `audio/wav` or `audio/mpeg`
  - Recommended: WAV 48kHz PCM for lowest latency
  - Use streaming: `const audioBuffer = await response.arrayBuffer()`

### 9.2 WebSocket vs HTTP ✅ RESOLVED

**Architecture Decision:** Use WebSocket (via backend)

**Flow:**
```
Browser Mic → WebSocket → Backend
Backend chunks audio → Whisper HTTP calls
```

**Implementation:**
- **Backend WebSocket:** Use Node.js with `ws` library
- **Alternative Libraries:** `uWebSockets.js` (high-performance), Fastify + ws (clean API)
- **Optimal Audio Chunk Size:** 200-300ms per chunk
  - Raw PCM @ 16 kHz, mono, 16-bit = 32 KB/sec
  - 200-300ms chunks = ~6.4-9.6 KB per chunk

### 9.3 Audio Processing ✅ RESOLVED

**Client-Side Processing (YES):**
- Microphone capture
- Convert Float32 → Int16 PCM
- Downsample to 16 kHz
- Silence detection (basic)

**Server-Side Processing (YES, minimal):**
- Voice Activity Detection (VAD)
- Chunk buffering
- Retry logic
- Format validation

**Processing Mode:** Real-time processing for voice agents
- Send micro-batches (chunks) to Whisper
- Process continuously as audio arrives

**Audio Format Conversion Flow:**
```
Client: Float32 → Int16 PCM → base64 → WebSocket
Server: Receive base64 → Decode → Validate → Send to Groq
```

### 9.4 Error Recovery ✅ RESOLVED

**Error Handling Strategy:**
- When STT, TTS, or WebSocket errors occur, display "Error" message and change UI to error state
- No automatic retry logic - show error state and allow user to manually retry
- Network interruptions: Show error state, allow user to reconnect/retry
- Error state should be visually distinct (different color/pattern) from listening/speaking states

### 9.5 Voice Logging ✅ RESOLVED

**Logging Strategy:**
- Store voice logs in Supabase database (not local files)
- Store only transcriptions (user inputs and agent responses as text)
- Do not store audio files
- Log format: Include timestamps, session IDs, role (user/agent), and transcription text
- Database table: `voice_logs` with columns: `id`, `session_id`, `timestamp`, `role`, `transcription`, `created_at`

### 9.6 UI/UX Details ✅ RESOLVED

**Manual Start/Stop Control:**
- Manual start and stop button for microphone/audio input
- User must click button to start recording, click again to stop
- No automatic voice activation

**State Management with Color Changes:**
- **State 1 - Audio Input (Listening):** 
  - UI shows microphone button (enabled/active)
  - Color indicates user should speak (e.g., blue/pulsing animation)
  - Waveform shows real-time audio input visualization
  - User clicks mic button to start/stop recording
  
- **State 2 - Audio Output (Speaking):**
  - UI shows waveform visualization for agent audio output
  - Microphone button is disabled (grayed out)
  - Color indicates user should listen (e.g., green/playing animation)
  - User cannot record while agent is speaking

- **State 3 - Error:**
  - UI shows error state with distinct color (e.g., red)
  - Error message displayed
  - Microphone button may be enabled for retry or disabled depending on error type

**Processing States:**
- Visual indicators for processing/thinking states using shadcn template components
- User will specify exact shadcn components for processing stages
- Processing states should be visually distinct from listening/speaking states

---

## 10. Implementation Phases

### Phase 3.1: STT Integration
- Integrate Groq STT API
- Implement Web Audio API microphone capture
- Create STT service and API endpoint
- Test audio capture and transcription

### Phase 3.2: TTS Integration
- Integrate Groq TTS API
- Implement audio playback with Web Audio API
- Create TTS service and API endpoint
- Test text-to-speech conversion and playback

### Phase 3.3: WebSocket & Streaming
- Implement WebSocket server for audio streaming
- Create audio buffer management system
- Test bidirectional audio streaming
- Optimize buffer sizes and streaming performance

### Phase 3.4: Voice Interface UI
- Create voice interface component (separate from text chat)
- Integrate ElevenLabs Live Waveform component
- Implement state transitions (listening/speaking)
- Add error handling and visual feedback

### Phase 3.5: Voice Logging
- Implement voice logger service
- Create log file management (rotation, storage)
- Test logging functionality
- Verify log format and readability

### Phase 3.6: Integration & Testing
- Integrate voice flow with existing conversation engine
- End-to-end testing of complete voice booking flow
- Performance optimization
- Browser compatibility testing

---

## 11. Dependencies

**New NPM Packages Required:**
- `ws` - WebSocket library for Node.js (primary)
- `@elevenlabs/ui` or shadcn components - For Live Waveform component
- Audio processing libraries (for Float32 → Int16 PCM conversion on client)
- `form-data` - For multipart/form-data file uploads to Groq STT API

**Groq API Requirements:**
- Groq API key with STT access
- Groq API key with TTS access
- API documentation for STT/TTS endpoints

**Browser Requirements:**
- Web Audio API support
- MediaStream API support
- WebSocket API support
- Microphone permissions

---

## 12. Risk Assessment

**High Risk:**
- Groq STT/TTS API availability and reliability
- Browser compatibility issues with Web Audio API
- Audio quality degradation over network

**Medium Risk:**
- WebSocket connection stability
- Audio buffer management complexity
- Performance issues with real-time audio processing

**Low Risk:**
- Voice logging implementation
- UI component integration
- Error handling implementation

---

## 13. References

- [ElevenLabs Live Waveform Component](https://ui.elevenlabs.io/docs/components/live-waveform)
- [Web Audio API Documentation](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
- [MediaStream API Documentation](https://developer.mozilla.org/en-US/docs/Web/API/MediaStream)
- **Groq STT API:** `POST https://api.groq.com/openai/v1/audio/transcriptions` (Whisper Large V3 Turbo)
- **Groq TTS API:** `POST https://api.groq.com/openai/v1/audio/speech` (PlayAI TTS)
- [Node.js ws Library](https://github.com/websockets/ws) - WebSocket implementation
- [uWebSockets.js](https://github.com/uNetworking/uWebSockets.js) - High-performance WebSocket alternative

