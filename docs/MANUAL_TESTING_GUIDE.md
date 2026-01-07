# Manual Testing Guide - Phase 3 Voice Agent

This guide provides step-by-step instructions for manually testing the Voice Agent functionality.

## Prerequisites

1. **Environment Setup**
   - Ensure all environment variables are set in `.env.local`:
     - `NEXT_PUBLIC_GROQ_API_KEY` or `GROQ_API_KEY`
     - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - Install all dependencies: `npm install`
   - Run database migrations (if not already done)

2. **Browser Requirements**
   - Chrome, Firefox, Safari, or Edge (latest 2 versions)
   - Microphone access enabled
   - Web Audio API support

3. **Server Setup**
   - Start Next.js development server: `npm run dev`
   - Start WebSocket server (if using custom server): `npx tsx server.ts` or `npm run dev:server` (if script added)
   - Or use the integrated server setup

## Test Scenarios

### 1. Browser Compatibility Testing

#### Test 1.1: Chrome
1. Open Chrome browser
2. Navigate to `http://localhost:3000`
3. Open voice interface
4. Verify microphone permission prompt appears
5. Grant permission
6. Verify voice interface loads correctly
7. Check browser console for errors

**Expected Result:** Voice interface loads, microphone permission works, no console errors

#### Test 1.2: Firefox
1. Repeat Test 1.1 in Firefox
2. Verify all functionality works

**Expected Result:** Same as Chrome

#### Test 1.3: Safari
1. Repeat Test 1.1 in Safari
2. Note any Safari-specific issues

**Expected Result:** Same as Chrome (may have minor differences)

#### Test 1.4: Edge
1. Repeat Test 1.1 in Edge
2. Verify all functionality works

**Expected Result:** Same as Chrome

### 2. Microphone Permission Testing

#### Test 2.1: Grant Permission
1. Open voice interface
2. Click "Start" button
3. When prompted, click "Allow" for microphone access
4. Verify interface changes to "listening" state (blue)
5. Verify waveform visualization appears

**Expected Result:** Microphone access granted, interface enters listening state

#### Test 2.2: Deny Permission
1. Open voice interface in incognito/private window
2. Click "Start" button
3. When prompted, click "Block" or "Deny" for microphone access
4. Verify error state appears (red)
5. Verify error message displays: "Microphone permission denied"

**Expected Result:** Error state shown, clear error message displayed

#### Test 2.3: Permission Already Denied
1. In browser settings, permanently deny microphone access
2. Open voice interface
3. Click "Start" button
4. Verify error state appears immediately
5. Verify error message suggests checking browser settings

**Expected Result:** Error state shown immediately, helpful error message

### 3. Voice Interface State Testing

#### Test 3.1: State Transitions
1. Open voice interface
2. Verify initial state is "idle" (gray)
3. Click "Start" button
4. Verify state changes to "listening" (blue) with smooth transition
5. Speak into microphone
6. Stop recording
7. Verify state changes to "processing" (yellow) during transcription
8. Verify state changes to "speaking" (green) when agent responds
9. Verify state returns to "idle" after playback completes

**Expected Result:** Smooth state transitions (300-500ms), correct color schemes

#### Test 3.2: Waveform Visualization
1. Start recording
2. Verify waveform shows real-time audio input (blue bars)
3. Stop recording and wait for response
4. Verify waveform shows audio output during playback (green bars)
5. Verify waveform shows static pattern in idle state

**Expected Result:** Waveform accurately reflects audio input/output

#### Test 3.3: Error State
1. Simulate an error (e.g., disconnect WebSocket)
2. Verify error state appears (red)
3. Verify "Error" message is displayed
4. Verify "Retry" button appears
5. Click "Retry"
6. Verify state returns to "idle"

**Expected Result:** Error state clearly visible, retry functionality works

### 4. STT (Speech-to-Text) Testing

#### Test 4.1: Basic Transcription
1. Start recording
2. Speak clearly: "I want to book an appointment"
3. Stop recording
4. Wait for transcription
5. Verify transcription appears in console/logs
6. Verify transcription is accurate

**Expected Result:** Speech accurately transcribed to text

#### Test 4.2: Multiple Languages
1. Test with English speech
2. Test with Hindi speech (if supported)
3. Verify transcriptions are accurate

**Expected Result:** Accurate transcriptions for supported languages

#### Test 4.3: STT Error Handling
1. Disconnect internet connection
2. Start recording and speak
3. Stop recording
4. Verify error state appears
5. Verify error message: "STT processing failed"
6. Reconnect internet
7. Click "Retry"
8. Verify transcription works

**Expected Result:** Error handled gracefully, retry works

### 5. TTS (Text-to-Speech) Testing

#### Test 5.1: Basic Speech Generation
1. Complete a conversation turn
2. Verify agent response is converted to speech
3. Verify audio plays through speakers
4. Verify audio quality is clear

**Expected Result:** Text responses converted to clear speech

#### Test 5.2: TTS Error Handling
1. Simulate TTS API failure (e.g., invalid API key)
2. Verify error state appears
3. Verify error message: "TTS processing failed"
4. Fix the issue
5. Click "Retry"
6. Verify TTS works

**Expected Result:** Error handled gracefully, retry works

### 6. WebSocket Connection Testing

#### Test 6.1: Successful Connection
1. Open voice interface
2. Check browser console
3. Verify WebSocket connection message: "WebSocket connected"
4. Verify connection status is "connected"

**Expected Result:** WebSocket connects successfully

#### Test 6.2: Connection Failure
1. Stop WebSocket server
2. Open voice interface
3. Verify error state appears
4. Verify error message about connection failure
5. Start WebSocket server
6. Verify automatic reconnection (or manual retry)

**Expected Result:** Connection failure detected, reconnection works

#### Test 6.3: Reconnection
1. Establish connection
2. Disconnect network briefly
3. Reconnect network
4. Verify automatic reconnection
5. Verify conversation continues

**Expected Result:** Automatic reconnection works, conversation state maintained

### 7. Complete Voice Booking Flow

#### Test 7.1: New Booking
1. Start voice interface
2. Click "Start" button
3. Say: "I want to book an appointment"
4. Wait for agent response
5. Say: "KYC and Onboarding"
6. Wait for agent response
7. Say: "Tomorrow at 2 PM"
8. Wait for agent response
9. Say: "john.doe@example.com"
10. Wait for confirmation
11. Verify booking code is generated
12. Verify email confirmation sent
13. Verify calendar event created

**Expected Result:** Complete booking flow works end-to-end

#### Test 7.2: Reschedule Flow
1. Start voice interface
2. Say: "I want to reschedule my appointment"
3. Provide booking code when asked
4. Confirm existing booking details
5. Specify new date/time
6. Verify booking updated
7. Verify confirmation email sent

**Expected Result:** Reschedule flow works correctly

#### Test 7.3: Cancellation Flow
1. Start voice interface
2. Say: "I want to cancel my appointment"
3. Provide booking code when asked
4. Confirm cancellation
5. Verify booking cancelled
6. Verify cancellation email sent
7. Verify calendar event removed

**Expected Result:** Cancellation flow works correctly

### 8. Conversation Context Testing

#### Test 8.1: Context Maintenance
1. Start a booking conversation
2. Provide topic
3. Provide date/time
4. Verify context is maintained throughout
5. Verify agent remembers previous inputs
6. Complete booking
7. Verify all information is correct

**Expected Result:** Conversation context maintained across turns

#### Test 8.2: Session Management
1. Start conversation
2. Note session ID in logs
3. Complete multiple conversation turns
4. Verify all turns are logged with same session ID
5. Verify session persists across page refreshes (if implemented)

**Expected Result:** Session ID consistent, context maintained

### 9. Voice Logging Testing

#### Test 9.1: User Transcription Logging
1. Complete a conversation
2. Check Supabase `voice_logs` table
3. Verify user transcriptions are logged
4. Verify role is "user"
5. Verify session_id matches
6. Verify timestamps are correct

**Expected Result:** User transcriptions logged correctly

#### Test 9.2: Agent Response Logging
1. Complete a conversation
2. Check Supabase `voice_logs` table
3. Verify agent responses are logged
4. Verify role is "agent"
5. Verify session_id matches
6. Verify timestamps are correct

**Expected Result:** Agent responses logged correctly

#### Test 9.3: Complete Conversation Logging
1. Complete a full booking flow
2. Check Supabase `voice_logs` table
3. Verify all conversation turns are logged
4. Verify conversation can be reconstructed from logs
5. Verify logs are in chronological order

**Expected Result:** Complete conversation accurately logged

### 10. Performance Testing

#### Test 10.1: Audio Latency
1. Start recording
2. Speak a phrase
3. Stop recording
4. Measure time from stop to audio playback
5. Verify latency is < 2 seconds

**Expected Result:** Audio latency < 2 seconds

#### Test 10.2: Buffer Management
1. Start recording
2. Speak continuously for 30 seconds
3. Verify no buffer overflow errors
4. Verify smooth audio processing
5. Stop recording
6. Verify all audio is processed

**Expected Result:** Buffer management works correctly, no overflow

#### Test 10.3: Network Conditions
1. Test with good network connection
2. Test with slow network (throttle in DevTools)
3. Test with intermittent connection
4. Verify graceful handling of network issues
5. Verify recovery when connection improves

**Expected Result:** Works under various network conditions

### 11. Error Recovery Testing

#### Test 11.1: STT Failure Recovery
1. Simulate STT API failure
2. Verify error state appears
3. Verify "Retry" button appears
4. Fix the issue
5. Click "Retry"
6. Verify transcription works

**Expected Result:** Error recovery works, manual retry successful

#### Test 11.2: TTS Failure Recovery
1. Simulate TTS API failure
2. Verify error state appears
3. Verify "Retry" button appears
4. Fix the issue
5. Click "Retry"
6. Verify TTS works

**Expected Result:** Error recovery works, manual retry successful

#### Test 11.3: WebSocket Failure Recovery
1. Disconnect WebSocket
2. Verify error state appears
3. Verify reconnection attempt
4. Reconnect WebSocket
5. Verify connection restored
6. Verify conversation can continue

**Expected Result:** WebSocket recovery works

### 12. Integration Testing

#### Test 12.1: Voice + Text Interface
1. If both interfaces are available, test switching between them
2. Verify conversation context is shared (if implemented)
3. Verify no conflicts between interfaces

**Expected Result:** Both interfaces work independently or share context correctly

#### Test 12.2: Email Workflow
1. Complete a voice booking
2. Verify confirmation email is sent
3. Verify email contains correct booking details
4. Verify email format is correct

**Expected Result:** Email workflow triggers correctly

#### Test 12.3: Calendar Workflow
1. Complete a voice booking
2. Verify calendar event is created
3. Verify event details are correct
4. Verify event is in correct calendar

**Expected Result:** Calendar workflow triggers correctly

## Test Checklist

Use this checklist to track testing progress:

- [ ] Browser Compatibility (Chrome, Firefox, Safari, Edge)
- [ ] Microphone Permission (Grant, Deny, Already Denied)
- [ ] Voice Interface States (Idle, Listening, Speaking, Error, Processing)
- [ ] Waveform Visualization (Input, Output, Static)
- [ ] STT Transcription (Basic, Multiple Languages, Error Handling)
- [ ] TTS Speech Generation (Basic, Error Handling)
- [ ] WebSocket Connection (Success, Failure, Reconnection)
- [ ] Complete Booking Flow (New, Reschedule, Cancel)
- [ ] Conversation Context (Maintenance, Session Management)
- [ ] Voice Logging (User, Agent, Complete Conversation)
- [ ] Performance (Latency, Buffer Management, Network Conditions)
- [ ] Error Recovery (STT, TTS, WebSocket)
- [ ] Integration (Voice + Text, Email, Calendar)

## Common Issues and Solutions

### Issue: Microphone not working
**Solution:** 
- Check browser permissions
- Check microphone hardware
- Try different browser
- Check browser console for errors

### Issue: WebSocket connection fails
**Solution:**
- Verify WebSocket server is running
- Check server logs for errors
- Verify port is not blocked
- Check firewall settings

### Issue: STT transcription inaccurate
**Solution:**
- Speak clearly and slowly
- Check microphone quality
- Verify audio format is correct
- Check STT API key is valid

### Issue: TTS audio not playing
**Solution:**
- Check speaker/headphone connection
- Check browser audio settings
- Verify TTS API key is valid
- Check browser console for errors

### Issue: Conversation context lost
**Solution:**
- Verify session ID is consistent
- Check WebSocket connection is stable
- Verify orchestrator is initialized correctly

## Reporting Issues

When reporting issues, include:
1. Browser and version
2. Operating system
3. Steps to reproduce
4. Expected vs actual behavior
5. Browser console errors
6. Server logs (if applicable)
7. Screenshots/videos (if helpful)

## Next Steps

After completing manual testing:
1. Document any issues found
2. Create bug reports for critical issues
3. Verify fixes for reported issues
4. Re-test after fixes
5. Update this guide with any new test scenarios

