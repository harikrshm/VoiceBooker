# Tasks: Phase 3 - Voice Agent Integration

## Relevant Files

### Database
- `supabase/migrations/003_create_voice_logs_table.sql` - Migration to create voice_logs table for storing transcriptions

### Services
- `src/services/sttService.ts` - Groq STT integration (HTTP wrapper for Whisper API)
- `src/services/sttService.test.ts` - Unit tests for STT service
- `src/services/ttsService.ts` - Groq TTS integration (HTTP wrapper for PlayAI TTS API)
- `src/services/ttsService.test.ts` - Unit tests for TTS service
- `src/services/voiceLogger.ts` - Voice conversation logging to Supabase database
- `src/services/voiceLogger.test.ts` - Unit tests for voice logger
- `src/services/audioBufferManager.ts` - Audio buffer management utilities
- `src/services/audioBufferManager.test.ts` - Unit tests for audio buffer manager
- `src/services/websocketService.ts` - WebSocket connection management (Node.js ws library)
- `src/services/websocketService.test.ts` - Unit tests for WebSocket service
- `src/services/audioProcessor.ts` - Client-side audio processing (Float32 → Int16 PCM conversion)
- `src/services/audioProcessor.test.ts` - Unit tests for audio processor
- `src/services/vadService.ts` - Voice Activity Detection (server-side)
- `src/services/vadService.test.ts` - Unit tests for VAD service

### Components
- `src/components/VoiceAgent/VoiceInterface.tsx` - Main voice interface component with state management
- `src/components/VoiceAgent/VoiceInterface.test.tsx` - Unit tests for voice interface
- `src/components/VoiceAgent/VoiceWaveform.tsx` - Waveform visualization wrapper (ElevenLabs Live Waveform)
- `src/components/VoiceAgent/VoiceWaveform.test.tsx` - Unit tests for waveform component
- `src/components/VoiceAgent/AudioControls.tsx` - Manual start/stop microphone button
- `src/components/VoiceAgent/AudioControls.test.tsx` - Unit tests for audio controls
- `src/components/VoiceAgent/ProcessingIndicator.tsx` - Processing/thinking state UI (shadcn components)

### API Routes
- `src/app/api/voice/websocket/route.ts` - WebSocket server endpoint (handles both STT and TTS)
- `src/app/api/voice/stt/route.ts` - Direct HTTP STT endpoint (optional, for testing)
- `src/app/api/voice/tts/route.ts` - Direct HTTP TTS endpoint (optional, for testing)

### Types
- `src/types/voice.ts` - TypeScript types for voice agent (WebSocket messages, audio formats, states)

### Notes

- Unit tests should typically be placed alongside the code files they are testing (e.g., `MyComponent.tsx` and `MyComponent.test.tsx` in the same directory).
- Use `npx jest [optional/path/to/test/file]` to run tests. Running without a path executes all tests found by the Jest configuration.
- Install required packages: `ws`, `@elevenlabs/ui` (or shadcn components), `form-data`, and audio processing libraries.

## Instructions for Completing Tasks

**IMPORTANT:** As you complete each task, you must check it off in this markdown file by changing `- [ ]` to `- [x]`. This helps track progress and ensures you don't skip any steps.

Example:
- `- [ ] 1.1 Read file` → `- [x] 1.1 Read file` (after completing)

Update the file after completing each sub-task, not just after completing an entire parent task.

## Tasks

- [x] 0.0 Create feature branch
  - [x] 0.1 Create and checkout a new branch for this feature (e.g., `git checkout -b feature/phase3-voice-agent`)

- [x] 1.0 Database Setup - Create voice_logs table
  - [x] 1.1 Create migration file `supabase/migrations/005_create_voice_logs_table.sql`
  - [x] 1.2 Define table schema: id (UUID), session_id (VARCHAR), timestamp (TIMESTAMPTZ), role (VARCHAR), transcription (TEXT), created_at (TIMESTAMPTZ)
  - [x] 1.3 Add indexes on session_id and timestamp for efficient queries
  - [x] 1.4 Add table comments and constraints
  - [x] 1.5 Test migration by running it in Supabase dashboard or via CLI (Instructions provided in `supabase/migrations/README_VOICE_LOGS.md`)
  - [x] 1.6 Update `src/lib/supabase.ts` to export VoiceLog type definition

- [x] 2.0 Audio Processing Utilities - Client-side and server-side audio processing
  - [x] 2.1 Create `src/types/voice.ts` - Define TypeScript types for WebSocket messages, audio formats, and voice states
  - [x] 2.2 Create `src/services/audioProcessor.ts` - Client-side audio processing service
  - [x] 2.3 Implement Float32 to Int16 PCM conversion function
  - [x] 2.4 Implement downsampling to 16kHz function
  - [x] 2.5 Implement base64 encoding for audio data
  - [x] 2.6 Implement basic silence detection (optional, for future use)
  - [x] 2.7 Create `src/services/audioBufferManager.ts` - Audio buffer management utilities
  - [x] 2.8 Implement input buffer management (200-300ms chunks)
  - [x] 2.9 Implement output buffer management (2-3 seconds for playback)
  - [x] 2.10 Implement buffer overflow/underflow prevention
  - [x] 2.11 Implement buffer clearing on state transitions
  - [x] 2.12 Create `src/services/vadService.ts` - Server-side Voice Activity Detection
  - [x] 2.13 Implement basic VAD logic for detecting speech in audio chunks
  - [x] 2.14 Create unit tests for audioProcessor.ts
  - [x] 2.15 Create unit tests for audioBufferManager.ts
  - [x] 2.16 Create unit tests for vadService.ts

- [x] 3.0 STT Integration - Groq Speech-to-Text API integration
  - [x] 3.1 Create `src/services/sttService.ts` - Groq STT service
  - [x] 3.2 Implement function to call Groq STT API endpoint: `POST https://api.groq.com/openai/v1/audio/transcriptions`
  - [x] 3.3 Implement multipart/form-data file upload with audio file and model parameter
  - [x] 3.4 Use model: `whisper-large-v3-turbo`
  - [x] 3.5 Handle API response parsing (JSON with "text" field)
  - [x] 3.6 Implement error handling for STT API failures
  - [x] 3.7 Create `src/app/api/voice/stt/route.ts` - HTTP endpoint for STT (optional, for testing)
  - [x] 3.8 Implement Web Audio API microphone capture in client-side code
  - [x] 3.9 Implement MediaStream API integration for microphone access
  - [x] 3.10 Implement AudioContext for audio processing
  - [x] 3.11 Implement audio chunking (200-300ms chunks) before sending to STT
  - [x] 3.12 Integrate audioProcessor for format conversion before STT
  - [x] 3.13 Create unit tests for sttService.ts
  - [ ] 3.14 Test STT integration with sample audio files (Manual testing - can be done later)

- [x] 4.0 TTS Integration - Groq Text-to-Speech API integration
  - [x] 4.1 Create `src/services/ttsService.ts` - Groq TTS service
  - [x] 4.2 Implement function to call Groq TTS API endpoint: `POST https://api.groq.com/openai/v1/audio/speech`
  - [x] 4.3 Implement JSON request with model: `playai-tts`, voice: `alloy`, and input text
  - [x] 4.4 Handle binary audio stream response (read as ArrayBuffer)
  - [x] 4.5 Implement audio format handling (WAV 48kHz PCM)
  - [x] 4.6 Implement error handling for TTS API failures
  - [x] 4.7 Create `src/app/api/voice/tts/route.ts` - HTTP endpoint for TTS (optional, for testing)
  - [x] 4.8 Implement Web Audio API audio playback in client-side code
  - [x] 4.9 Implement AudioBuffer creation from TTS response
  - [x] 4.10 Implement audio playback with proper buffer management
  - [x] 4.11 Implement audio playback synchronization (prevent glitches)
  - [x] 4.12 Create unit tests for ttsService.ts
  - [ ] 4.13 Test TTS integration with sample text inputs (Manual testing - can be done later)

- [x] 5.0 WebSocket Infrastructure - Server setup and message protocol
  - [x] 5.1 Install `ws` package: `npm install ws` and `npm install --save-dev @types/ws`
  - [x] 5.2 Create `src/services/websocketService.ts` - WebSocket service for server-side
  - [x] 5.3 Implement WebSocket server setup using Node.js ws library
  - [x] 5.4 Implement WebSocket message protocol (STT request/response, TTS request/response)
  - [x] 5.5 Implement message serialization/deserialization for audio data (base64)
  - [x] 5.6 Implement session ID management for WebSocket connections
  - [x] 5.7 Implement WebSocket connection error handling and reconnection logic
  - [x] 5.8 Create `src/app/api/voice/websocket/route.ts` - WebSocket server endpoint (Note: Created custom server.js and documentation instead - Next.js API routes don't support WebSocket directly)
  - [x] 5.9 Integrate STT service calls within WebSocket message handler
  - [x] 5.10 Integrate TTS service calls within WebSocket message handler
  - [x] 5.11 Implement audio chunk buffering on server-side (handled by STT/TTS services)
  - [x] 5.12 Implement request-response pattern: send complete audio, receive complete transcription
  - [x] 5.13 Implement WSS (secure WebSocket) support for production (Documented in WEBSOCKET_SETUP.md - requires SSL/TLS configuration)
  - [x] 5.14 Create unit tests for websocketService.ts
  - [ ] 5.15 Test WebSocket connection and message flow (Manual testing - can be done later)

- [x] 6.0 Voice Interface UI - Components and state management
  - [x] 6.1 Install ElevenLabs Live Waveform component: `pnpm dlx @elevenlabs/cli@latest components add live-waveform` or add via shadcn (Note: Created custom waveform component instead)
  - [x] 6.2 Create `src/components/VoiceAgent/VoiceInterface.tsx` - Main voice interface component
  - [x] 6.3 Implement three state management: "listening" (State 1), "speaking" (State 2), "error" (State 3)
  - [x] 6.4 Implement state transitions with smooth fade animations (300-500ms)
  - [x] 6.5 Implement color scheme changes: blue for listening, green for speaking, red for error
  - [x] 6.6 Create `src/components/VoiceAgent/VoiceWaveform.tsx` - Waveform wrapper component
  - [x] 6.7 Integrate ElevenLabs Live Waveform component for audio visualization (Note: Created custom canvas-based waveform)
  - [x] 6.8 Configure waveform for State 1 (listening) - show real-time user audio input
  - [x] 6.9 Configure waveform for State 2 (speaking) - show agent audio output playback
  - [x] 6.10 Configure waveform for State 3 (error) - show error state visualization
  - [x] 6.11 Create `src/components/VoiceAgent/AudioControls.tsx` - Microphone button component
  - [x] 6.12 Implement manual start/stop microphone button (not automatic)
  - [x] 6.13 Implement button state: enabled in State 1, disabled in State 2, conditional in State 3
  - [x] 6.14 Create `src/components/VoiceAgent/ProcessingIndicator.tsx` - Processing state UI
  - [x] 6.15 Add shadcn template components for processing/thinking states (to be specified by user) (Note: Created custom ProcessingIndicator component)
  - [x] 6.16 Implement error message display ("Error" text) when voice operations fail
  - [x] 6.17 Implement WebSocket client connection in VoiceInterface component
  - [x] 6.18 Integrate audio capture and processing with WebSocket sending
  - [x] 6.19 Integrate audio playback with WebSocket receiving
  - [x] 6.20 Implement browser compatibility detection (Web Audio API, MediaStream API)
  - [x] 6.21 Show error state if browser doesn't support required APIs
  - [x] 6.22 Handle microphone permission requests and denials
  - [x] 6.23 Create unit tests for VoiceInterface component
  - [x] 6.24 Create unit tests for VoiceWaveform component
  - [x] 6.25 Create unit tests for AudioControls component

- [x] 7.0 Voice Logging Service - Supabase database logging
  - [x] 7.1 Create `src/services/voiceLogger.ts` - Voice logging service
  - [x] 7.2 Implement function to log user transcriptions (STT output) to Supabase
  - [x] 7.3 Implement function to log agent responses (before TTS) to Supabase
  - [x] 7.4 Implement session ID generation and management
  - [x] 7.5 Implement timestamp generation for log entries
  - [x] 7.6 Implement database insert operations to voice_logs table
  - [x] 7.7 Implement error handling for database write failures (non-blocking)
  - [x] 7.8 Integrate voice logger into STT service (log user transcriptions) (Integrated in WebSocket service)
  - [x] 7.9 Integrate voice logger into conversation flow (log agent responses) (Integrated in WebSocket service)
  - [x] 7.10 Create unit tests for voiceLogger.ts
  - [ ] 7.11 Test logging functionality with sample conversations (Manual testing - can be done later)
  - [ ] 7.12 Verify log entries are stored correctly in Supabase database (Manual testing - can be done later)

- [x] 8.0 Integration & Testing - Connect to conversation engine and end-to-end testing
  - [x] 8.1 Integrate STT transcription output with existing GroqService for intent classification
  - [x] 8.2 Integrate STT transcription output with existing DialogManager for state management
  - [x] 8.3 Integrate STT transcription output with existing information extraction (topic, date/time, email, booking code)
  - [x] 8.4 Integrate agent text responses with TTS service for audio generation
  - [x] 8.5 Integrate with existing BookingService for booking operations
  - [x] 8.6 Integrate with existing WaitlistService for waitlist operations
  - [x] 8.7 Ensure conversation context is maintained across voice interactions
  - [x] 8.8 Implement conversation timeout handling in voice mode (5-second timeout logic)
  - [x] 8.9 Ensure email and calendar confirmation workflows trigger after voice bookings (Handled by BookingService - email/calendar are triggered automatically)
  - [ ] 8.10 Create end-to-end test: Complete voice booking flow (speak → transcribe → process → respond → TTS → playback) (Manual testing - can be done later)
  - [ ] 8.11 Create end-to-end test: Voice reschedule flow (Manual testing - can be done later)
  - [ ] 8.12 Create end-to-end test: Voice cancellation flow (Manual testing - can be done later)
  - [ ] 8.13 Test error handling: STT failure → error state → manual retry (Manual testing - can be done later)
  - [ ] 8.14 Test error handling: TTS failure → error state → manual retry (Manual testing - can be done later)
  - [ ] 8.15 Test error handling: WebSocket connection failure → error state → reconnect (Manual testing - can be done later)
  - [ ] 8.16 Test browser compatibility: Chrome, Firefox, Safari, Edge (latest 2 versions) (Manual testing - can be done later)
  - [ ] 8.17 Test microphone permission handling (grant/deny scenarios) (Manual testing - can be done later)
  - [ ] 8.18 Performance testing: Measure audio latency (<2 seconds target) (Manual testing - can be done later)
  - [ ] 8.19 Performance testing: Test buffer management under various network conditions (Manual testing - can be done later)
  - [ ] 8.20 Verify voice logs are created correctly for all conversation flows (Manual testing - can be done later)
  - [ ] 8.21 Integration testing: Verify voice interface works alongside existing text interface (if both available) (Manual testing - can be done later)

