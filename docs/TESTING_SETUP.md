# Testing Setup Instructions

## Server Setup

### Option 1: Standard Next.js Server (Recommended for Testing)

The development server is already starting. Once it's ready:

1. **Check server status:**
   - Look for: `> Ready on http://localhost:3000`
   - The server should be accessible at `http://localhost:3000`

2. **Access Voice Test Page:**
   - Navigate to: `http://localhost:3000/voice-test`
   - This is the dedicated test page for voice interface

### Option 2: Custom Server with WebSocket (For Full Testing)

If you need WebSocket functionality:

1. **Start Custom Server:**
   ```bash
   # Option 1: Using tsx with --env-file flag (recommended)
   npx tsx --env-file=.env.local server.ts
   
   # Option 2: Direct command (env vars loaded in server.ts)
   npx tsx server.ts
   ```
   Or add to package.json scripts:
   ```json
   "dev:server": "tsx --env-file=.env.local server.ts"
   ```
   Then run: `npm run dev:server`
   
   This will start both Next.js (port 3000) and WebSocket server (port 3001)

2. **Verify WebSocket Server:**
   - Check console for: `> WebSocket server ready on ws://localhost:3001/voice`

## Testing URLs

- **Voice Test Page:** `http://localhost:3000/voice-test`
- **Main Chat Interface:** `http://localhost:3000` (text-based)
- **WebSocket Endpoint:** `ws://localhost:3001/voice` (if using custom server)

## Quick Test Steps

1. **Open Browser:**
   - Navigate to `http://localhost:3000/voice-test`

2. **Start Testing:**
   - Click "Start" button
   - Grant microphone permission
   - Speak: "Hello, I want to book an appointment"
   - Wait for response

3. **Check Console:**
   - Open browser DevTools (F12)
   - Check Console tab for logs
   - Check Network tab for WebSocket connections

4. **Verify Logs:**
   - Check Supabase dashboard
   - Navigate to `voice_logs` table
   - Verify conversation is logged

## Environment Variables Required

Make sure `.env.local` has:
```
NEXT_PUBLIC_GROQ_API_KEY=your_groq_api_key
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
```

## Troubleshooting

### Server Not Starting
- Check if port 3000 is in use
- Verify all dependencies: `npm install`
- Check for errors in terminal

### WebSocket Connection Issues
- Verify WebSocket server is running (if using custom server)
- Check browser console for connection errors
- Verify WebSocket URL in VoiceInterface component

### Microphone Issues
- Check browser permissions
- Try different browser
- Verify microphone hardware

## Next Steps

1. Follow [TESTING_QUICK_START.md](./TESTING_QUICK_START.md) for basic tests
2. Use [TESTING_CHECKLIST.md](./TESTING_CHECKLIST.md) to track progress
3. Refer to [MANUAL_TESTING_GUIDE.md](./MANUAL_TESTING_GUIDE.md) for detailed scenarios

