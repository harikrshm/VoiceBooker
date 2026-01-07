# Testing Checklist

Use this checklist to track your manual testing progress.

## Pre-Testing Setup

- [ ] Environment variables configured (`.env.local`)
- [ ] Dependencies installed (`npm install`)
- [ ] Database migrations run (if needed)
- [ ] Development server started (`npm run dev`)
- [ ] WebSocket server started (if using custom server)

## Browser Compatibility

- [ ] Chrome - Voice interface loads
- [ ] Chrome - Microphone permission works
- [ ] Chrome - All features functional
- [ ] Firefox - Voice interface loads
- [ ] Firefox - Microphone permission works
- [ ] Firefox - All features functional
- [ ] Safari - Voice interface loads
- [ ] Safari - Microphone permission works
- [ ] Safari - All features functional
- [ ] Edge - Voice interface loads
- [ ] Edge - Microphone permission works
- [ ] Edge - All features functional

## Microphone Permission

- [ ] Grant permission - Works correctly
- [ ] Deny permission - Error state shown
- [ ] Already denied - Error state shown immediately
- [ ] Permission revoked - Error state shown

## Voice Interface States

- [ ] Idle state - Gray color, static waveform
- [ ] Listening state - Blue color, animated waveform
- [ ] Speaking state - Green color, animated waveform
- [ ] Error state - Red color, error message
- [ ] Processing state - Yellow color, processing indicator
- [ ] State transitions - Smooth (300-500ms)

## STT (Speech-to-Text)

- [ ] Basic transcription - Accurate
- [ ] Multiple languages - Accurate (if supported)
- [ ] Long speech - Handles correctly
- [ ] STT error - Error state shown
- [ ] STT retry - Works after error

## TTS (Text-to-Speech)

- [ ] Basic speech generation - Clear audio
- [ ] Long responses - Handles correctly
- [ ] TTS error - Error state shown
- [ ] TTS retry - Works after error

## WebSocket Connection

- [ ] Successful connection - Connects
- [ ] Connection failure - Error state shown
- [ ] Automatic reconnection - Works
- [ ] Manual retry - Works

## Complete Flows

- [ ] New booking flow - End-to-end works
- [ ] Reschedule flow - End-to-end works
- [ ] Cancellation flow - End-to-end works
- [ ] Waitlist flow - End-to-end works

## Conversation Context

- [ ] Context maintained - Across turns
- [ ] Session ID - Consistent
- [ ] Timeout handling - Works (5 seconds)

## Voice Logging

- [ ] User transcriptions logged - In Supabase
- [ ] Agent responses logged - In Supabase
- [ ] Session ID consistent - In logs
- [ ] Timestamps correct - In logs
- [ ] Complete conversation - Reconstructable from logs

## Performance

- [ ] Audio latency - < 2 seconds
- [ ] Buffer management - No overflow
- [ ] Network throttling - Handles gracefully
- [ ] Long conversations - No memory leaks

## Error Recovery

- [ ] STT failure recovery - Manual retry works
- [ ] TTS failure recovery - Manual retry works
- [ ] WebSocket failure recovery - Reconnection works
- [ ] Network failure recovery - Graceful handling

## Integration

- [ ] Email workflow - Triggers after booking
- [ ] Calendar workflow - Triggers after booking
- [ ] Voice + Text interface - Works together (if both available)

## Notes

Use this section to document any issues found:

### Issues Found:
1. 
2. 
3. 

### Browser-Specific Issues:
- Chrome: 
- Firefox: 
- Safari: 
- Edge: 

### Performance Observations:
- Average latency: 
- Buffer issues: 
- Network handling: 

## Test Completion

- [ ] All critical tests passed
- [ ] All major flows tested
- [ ] Issues documented
- [ ] Test results reviewed

**Test Date:** _______________
**Tester:** _______________
**Browser Used:** _______________
**OS:** _______________

