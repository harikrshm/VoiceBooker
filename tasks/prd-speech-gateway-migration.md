# Product Requirements Document: Speech Gateway Migration - AssemblyAI & ElevenLabs Integration

## 1. Introduction/Overview

This PRD outlines the migration of VoiceBooker's speech processing architecture from Groq Whisper (STT) and Groq PlayAI (TTS) to AssemblyAI (ASR) and ElevenLabs (TTS). The migration introduces a dedicated Speech Gateway service that handles all audio processing, enabling real-time streaming, lower latency, and better conversational quality.

**Problem Statement:** The current Groq-based STT/TTS implementation has limitations in streaming capabilities, latency, and real-time conversation quality. The system needs a more robust, streaming-first architecture that supports real-time transcription and low-latency audio playback.

**Solution:** Implement a Speech Gateway that uses AssemblyAI for real-time streaming ASR via WebSocket and ElevenLabs for streaming TTS, with proper audio preprocessing and barge-in support. The gateway acts as an abstraction layer, keeping the core conversation engine unchanged.

---

## 2. Goals

1. **Migrate from Groq STT to AssemblyAI** - Replace Groq Whisper API with AssemblyAI WebSocket streaming ASR
2. **Migrate from Groq TTS to ElevenLabs** - Replace Groq PlayAI TTS with ElevenLabs streaming TTS
3. **Implement Speech Gateway Architecture** - Create a dedicated gateway service that abstracts audio processing from the conversation engine
4. **Enable Real-Time Streaming** - Support WebSocket-based streaming for both ASR and TTS
5. **Maintain Backward Compatibility** - Ensure existing voice logs remain accessible and readable
6. **Remove Groq STT/TTS Dependencies** - Clean up all Groq-specific STT/TTS code and dependencies
7. **Optimize Audio Processing** - Implement proper audio preprocessing (Float32→Int16, downsampling, mono conversion)

---

## 3. User Stories

### ASR (AssemblyAI) Integration
- **US-1:** As a system, I want to receive real-time partial transcripts from AssemblyAI so that users see immediate feedback while speaking.
- **US-2:** As a system, I want to receive final transcripts only when the user finishes speaking so that I can process complete thoughts.
- **US-3:** As a system, I want to stream audio chunks (20-40ms) to AssemblyAI via WebSocket so that transcription latency is minimized.

### TTS (ElevenLabs) Integration
- **US-4:** As a system, I want to stream TTS audio chunks as they arrive from ElevenLabs so that agent responses start playing immediately.
- **US-5:** As a system, I want to interrupt TTS playback when the user starts speaking so that conversations feel natural (barge-in - medium priority).

### Speech Gateway
- **US-6:** As a developer, I want the Speech Gateway to abstract all audio processing so that the conversation engine doesn't need to know about ASR/TTS implementation details.
- **US-7:** As a system, I want to preprocess audio (Float32→Int16, 16kHz, mono) before sending to AssemblyAI so that transcription accuracy is maximized.

### Migration & Cleanup
- **US-8:** As a system, I want to remove all Groq STT/TTS code so that the codebase is clean and maintainable.
- **US-9:** As a user, I want existing voice logs to remain accessible so that historical data is preserved.

---

## 4. Functional Requirements

### 4.1 Audio Preprocessing (Critical - Fixes 90% of Failures)

| ID | Requirement |
|----|-------------|
| FR-1 | The system MUST convert Float32 audio samples to Int16 PCM format |
| FR-2 | The system MUST downsample audio to 16kHz sample rate |
| FR-3 | The system MUST ensure mono channel audio (single channel) |
| FR-4 | The system MUST send audio chunks of 20-40ms duration to AssemblyAI |
| FR-5 | The system MUST validate audio format before sending to AssemblyAI (PCM16, 16kHz, mono) |

### 4.2 AssemblyAI ASR Integration

| ID | Requirement |
|----|-------------|
| FR-6 | The system MUST use AssemblyAI WebSocket API for real-time transcription |
| FR-7 | The system MUST establish a WebSocket connection to AssemblyAI when a voice session starts |
| FR-8 | The system MUST send binary PCM16 audio chunks (20-40ms) via WebSocket frames |
| FR-9 | The system MUST handle `partial_transcript` events from AssemblyAI (for UI feedback) |
| FR-10 | The system MUST handle `final_transcript` events from AssemblyAI (for dialog processing) |
| FR-11 | The system MUST only send final transcripts to the conversation engine (not partial) |
| FR-12 | The system MUST handle WebSocket connection errors and reconnect automatically |
| FR-13 | The system MUST close WebSocket connection when voice session ends |

### 4.3 Speech Gateway Architecture

| ID | Requirement |
|----|-------------|
| FR-14 | The system MUST implement a Speech Gateway service that abstracts ASR/TTS from the conversation engine |
| FR-15 | The Speech Gateway MUST NOT be directly integrated into the dialog engine |
| FR-16 | The Speech Gateway MUST handle all audio preprocessing before sending to AssemblyAI |
| FR-17 | The Speech Gateway MUST handle all audio post-processing from ElevenLabs |
| FR-18 | The Speech Gateway MUST manage WebSocket connections to AssemblyAI |
| FR-19 | The Speech Gateway MUST manage HTTP streaming connections to ElevenLabs |
| FR-20 | The Speech Gateway MUST provide a clean API interface for the conversation engine |

### 4.4 ElevenLabs TTS Integration

| ID | Requirement |
|----|-------------|
| FR-21 | The system MUST use ElevenLabs streaming TTS API (`POST /v1/text-to-speech/{voice_id}/stream`) |
| FR-22 | The system MUST use voice ID `21m00Tcm4TlvDq8ikWAM` (Rachel) as the default voice |
| FR-23 | The system MUST start audio playback as soon as the first audio chunk arrives from ElevenLabs |
| FR-24 | The system MUST NOT wait for full audio synthesis before starting playback |
| FR-25 | The system MUST handle MP3 or PCM audio chunks from ElevenLabs |
| FR-26 | The system MUST stream audio chunks to the client for immediate playback |

### 4.5 Barge-In (Interruption Handling) - Medium Priority

| ID | Requirement |
|----|-------------|
| FR-27 | The system SHOULD stop ElevenLabs playback when the user starts speaking |
| FR-28 | The system SHOULD flush the audio buffer when interruption occurs |
| FR-29 | The system SHOULD resume ASR listening immediately after interruption |
| FR-30 | The system SHOULD handle partial TTS responses gracefully when interrupted |

### 4.6 Integration with Conversation Engine

| ID | Requirement |
|----|-------------|
| FR-31 | The Speech Gateway MUST send only final transcripts to the dialog state manager |
| FR-32 | The Speech Gateway MUST receive text responses from the conversation engine |
| FR-33 | The Speech Gateway MUST maintain session context for audio processing |
| FR-34 | The existing conversation engine (GroqService, DialogManager, BookingService, etc.) MUST remain unchanged |
| FR-35 | The Speech Gateway MUST integrate with existing VoiceConversationOrchestrator |

### 4.7 Groq STT/TTS Removal

| ID | Requirement |
|----|-------------|
| FR-36 | The system MUST remove `src/services/sttService.ts` (Groq STT implementation) |
| FR-37 | The system MUST remove `src/services/ttsService.ts` (Groq TTS implementation) |
| FR-38 | The system MUST remove all Groq STT/TTS API calls from WebSocket service |
| FR-39 | The system MUST remove Groq STT/TTS dependencies from `package.json` (if any) |
| FR-40 | The system MUST update all references to Groq STT/TTS in documentation |
| FR-41 | The system MUST remove Groq STT/TTS test files (`sttService.test.ts`, `ttsService.test.ts`) |
| FR-42 | The system MUST update `src/services/websocketService.ts` to use Speech Gateway instead of direct STT/TTS calls |

### 4.8 Backward Compatibility

| ID | Requirement |
|----|-------------|
| FR-43 | The system MUST maintain existing voice log format in Supabase database |
| FR-44 | The system MUST ensure existing voice logs remain readable and accessible |
| FR-45 | The system MUST not break existing voice log queries or displays |

### 4.9 Error Handling

| ID | Requirement |
|----|-------------|
| FR-46 | The system MUST handle AssemblyAI WebSocket connection failures gracefully |
| FR-47 | The system MUST handle ElevenLabs API failures gracefully |
| FR-48 | The system MUST provide error messages to the user when ASR fails |
| FR-49 | The system MUST provide error messages to the user when TTS fails |
| FR-50 | The system MUST retry failed WebSocket connections with exponential backoff |

---

## 5. Non-Goals (Out of Scope)

1. **Multiple Voice Selection** - Single ElevenLabs voice (Rachel) only, no user selection
2. **Voice Cloning** - No custom voice creation or cloning
3. **Offline ASR/TTS** - Cloud-based services only (AssemblyAI and ElevenLabs)
4. **Barge-In in First Release** - Medium priority, can be implemented later
5. **Audio Quality Customization** - Default quality settings only
6. **Multi-language Support** - English only (same as current system)
7. **Audio Recording/Playback Controls** - Basic start/stop only, no advanced controls
8. **Migration of Existing Audio Files** - Only new conversations use new system

---

## 6. Design Considerations

### 6.1 Architecture Diagram

```
Client (Browser)
   ↓
Microphone → Audio Capture Service
   ↓
Audio Preprocessing (Float32→Int16, 16kHz, mono)
   ↓
WebSocket → Speech Gateway
   ↓
WebSocket → AssemblyAI (ASR)
   ↓
Partial Transcript Events (UI feedback only)
   ↓
Final Transcript Event
   ↓
Speech Gateway → Conversation Engine (DialogManager, GroqService, etc.)
   ↓
Text Response
   ↓
Speech Gateway → ElevenLabs TTS API (HTTP Streaming)
   ↓
Audio Chunks (MP3/PCM)
   ↓
Speech Gateway → Client (WebSocket)
   ↓
Audio Playback Service → Speakers
```

### 6.2 Speech Gateway Interface

The Speech Gateway should expose a clean API:

```typescript
interface SpeechGateway {
  // Start a new voice session
  startSession(sessionId: string): Promise<void>
  
  // Process audio chunk from client
  processAudioChunk(sessionId: string, audioChunk: Buffer): Promise<void>
  
  // Get final transcript (called by conversation engine)
  getFinalTranscript(sessionId: string): Promise<string | null>
  
  // Synthesize and stream TTS audio
  synthesizeSpeech(sessionId: string, text: string): Promise<ReadableStream>
  
  // End voice session
  endSession(sessionId: string): Promise<void>
}
```

### 6.3 Audio Format Specifications

**AssemblyAI Requirements:**
- Encoding: PCM16
- Sample Rate: 16000 Hz
- Channels: Mono
- Chunk Size: 20-40 ms
- Transport: Binary WebSocket frames

**ElevenLabs Requirements:**
- Voice ID: `21m00Tcm4TlvDq8ikWAM` (Rachel)
- Endpoint: `POST /v1/text-to-speech/{voice_id}/stream`
- Output: MP3 or PCM chunks
- Mode: Streaming (low latency)

---

## 7. Technical Considerations

### 7.1 Dependencies

**New Dependencies:**
- `@assemblyai/assemblyai` - AssemblyAI SDK (or WebSocket client)
- `axios` or `undici` - For ElevenLabs HTTP streaming
- `ws` - WebSocket support (already installed)

**Removed Dependencies:**
- Groq STT/TTS specific code (no new packages needed, just remove code)

### 7.2 Environment Variables

**New Environment Variables:**
```env
ASSEMBLYAI_API_KEY=your_assemblyai_api_key
ELEVENLABS_API_KEY=your_elevenlabs_api_key
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM
```

**Removed Environment Variables:**
- `GROQ_API_KEY` (if only used for STT/TTS - keep if used for LLM)

### 7.3 File Structure

**New Files:**
- `src/services/speechGateway.ts` - Main Speech Gateway service
- `src/services/assemblyAIService.ts` - AssemblyAI WebSocket client
- `src/services/elevenLabsService.ts` - ElevenLabs TTS client
- `src/services/audioPreprocessor.ts` - Audio format conversion utilities

**Modified Files:**
- `src/services/websocketService.ts` - Use Speech Gateway instead of direct STT/TTS
- `src/services/voiceConversationOrchestrator.ts` - Integrate with Speech Gateway
- `src/services/audioCaptureService.ts` - Update audio preprocessing
- `src/services/audioProcessor.ts` - Update for AssemblyAI format requirements

**Removed Files:**
- `src/services/sttService.ts` - Groq STT implementation
- `src/services/ttsService.ts` - Groq TTS implementation
- `src/services/sttService.test.ts` - Groq STT tests
- `src/services/ttsService.test.ts` - Groq TTS tests
- `src/app/api/voice/stt/route.ts` - Groq STT HTTP endpoint (if exists)
- `src/app/api/voice/tts/route.ts` - Groq TTS HTTP endpoint (if exists)

### 7.4 WebSocket Message Flow

**Client → Server (Audio Chunks):**
```json
{
  "type": "audio_chunk",
  "sessionId": "uuid",
  "audio": "base64_encoded_pcm16_chunk"
}
```

**Server → Client (Partial Transcript - UI only):**
```json
{
  "type": "partial_transcript",
  "sessionId": "uuid",
  "text": "partial transcription..."
}
```

**Server → Client (Final Transcript - for processing):**
```json
{
  "type": "final_transcript",
  "sessionId": "uuid",
  "text": "complete transcription"
}
```

**Server → Client (TTS Audio Chunk):**
```json
{
  "type": "tts_audio_chunk",
  "sessionId": "uuid",
  "audio": "base64_encoded_audio_chunk",
  "isComplete": false
}
```

### 7.5 Integration Points

**Speech Gateway → Conversation Engine:**
- Speech Gateway receives final transcript from AssemblyAI
- Speech Gateway calls `VoiceConversationOrchestrator.processUserMessage(finalTranscript)`
- Orchestrator returns text response
- Speech Gateway sends text to ElevenLabs for TTS

**Existing Services (No Changes Required):**
- `GroqService` - Still used for LLM (not STT/TTS)
- `DialogManager` - No changes
- `BookingService` - No changes
- `WaitlistService` - No changes
- `SlotManager` - No changes

---

## 8. Success Metrics

1. **Latency Reduction:** Audio-to-text latency < 500ms (target: 200-300ms)
2. **TTS Latency:** Text-to-audio first chunk < 300ms
3. **Transcription Accuracy:** Maintain or improve accuracy compared to Groq Whisper
4. **Streaming Reliability:** WebSocket connection uptime > 99%
5. **Code Cleanup:** 100% of Groq STT/TTS code removed
6. **Backward Compatibility:** 100% of existing voice logs remain accessible

---

## 9. Open Questions

1. **AssemblyAI SDK vs Custom WebSocket:** Should we use the official AssemblyAI SDK or implement a custom WebSocket client? (Recommendation: Use SDK if available, custom if not)
2. **Audio Buffer Management:** How should we handle audio buffering for AssemblyAI? (Recommendation: 20-40ms chunks, buffer on client side)
3. **Error Recovery:** What should happen if AssemblyAI WebSocket disconnects mid-conversation? (Recommendation: Auto-reconnect, notify user)
4. **ElevenLabs Rate Limits:** What are the rate limits and how should we handle them? (Need to check ElevenLabs documentation)
5. **Voice Log Format:** Should we update voice log format to include ASR/TTS provider info? (Recommendation: Add metadata field)
6. **Testing Strategy:** How should we test WebSocket streaming in development? (Recommendation: Mock WebSocket server for unit tests, real connections for integration tests)

---

## 10. Implementation Notes

### 10.1 Audio Preprocessing Implementation Options

The PRD mentions three options for audio preprocessing:

1. **Browser AudioWorklet** - Best performance, runs in separate thread
2. **Node.js ffmpeg Pipeline** - Most reliable, requires ffmpeg installation
3. **Pure JS PCM Converter** - No dependencies, may be slower

**Recommendation:** Start with Pure JS converter for simplicity, optimize with AudioWorklet if needed.

### 10.2 Migration Strategy

Since the user selected "Big Bang" migration (4A), the implementation should:
- Remove all Groq STT/TTS code in one go
- Implement new Speech Gateway architecture
- Test thoroughly before deployment
- No feature flags or gradual rollout needed

### 10.3 Voice Selection

ElevenLabs Voice ID: `21m00Tcm4TlvDq8ikWAM` (Rachel)
- Professional female voice
- Clear and natural
- Good for conversational AI
- Widely used and tested

---

## 11. Related Documents

- `tasks/tasks-phase3-voice-agent.md` - Original voice integration tasks
- `tasks/prd-voice-booking-agent.md` - Original voice booking PRD
- AssemblyAI Documentation: https://www.assemblyai.com/docs
- ElevenLabs Documentation: https://elevenlabs.io/docs

---

**Document Version:** 1.0  
**Created:** [Current Date]  
**Last Updated:** [Current Date]  
**Status:** Ready for Implementation


