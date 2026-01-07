# Quick Start Guide for Manual Testing

## Quick Setup (5 minutes)

### 1. Start the Development Server

```bash
# Terminal 1: Start Next.js server
npm run dev
```

The server will start on `http://localhost:3000`

### 2. Start WebSocket Server (if using custom server)

```bash
# Terminal 2: Start WebSocket server
npx tsx server.ts
# Or if you added the script: npm run dev:server
```

Or if using the integrated setup, the WebSocket server will start automatically.

### 3. Open Voice Interface

1. Navigate to `http://localhost:3000` in your browser
2. Navigate to the voice interface page (or create a test page)

### 4. Basic Test (2 minutes)

1. Click "Start" button
2. Grant microphone permission when prompted
3. Say: "Hello, I want to book an appointment"
4. Wait for agent response
5. Verify audio plays back

**Success Criteria:**
- ✅ Microphone permission granted
- ✅ Voice interface shows "listening" state (blue)
- ✅ Speech is transcribed
- ✅ Agent responds with audio

## Common Test Scenarios

### Scenario 1: Complete Booking (5 minutes)

1. Start voice interface
2. Say: "I want to book an appointment"
3. When asked for topic, say: "KYC and Onboarding"
4. When asked for date/time, say: "Tomorrow at 2 PM"
5. When asked for email, say: "test@example.com"
6. Verify booking code is generated
7. Check email inbox for confirmation

### Scenario 2: Error Handling (3 minutes)

1. Start voice interface
2. Disconnect internet
3. Try to speak
4. Verify error state appears
5. Reconnect internet
6. Click "Retry"
7. Verify it works again

### Scenario 3: Check Logs (2 minutes)

1. Complete a conversation
2. Open Supabase dashboard
3. Navigate to `voice_logs` table
4. Verify conversation is logged
5. Check session_id consistency

## Troubleshooting

### Server won't start
- Check if port 3000 is already in use
- Verify all dependencies are installed: `npm install`
- Check `.env.local` file exists with required variables

### WebSocket connection fails
- Verify WebSocket server is running (if using custom server)
- Check browser console for connection errors
- Verify WebSocket URL is correct

### Microphone not working
- Check browser permissions (Settings → Privacy → Microphone)
- Try a different browser
- Check microphone hardware

## Next Steps

For comprehensive testing, see [MANUAL_TESTING_GUIDE.md](./MANUAL_TESTING_GUIDE.md)

