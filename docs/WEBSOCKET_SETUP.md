# WebSocket Setup Guide

## Overview

The Voice Agent uses WebSocket for real-time bidirectional audio communication between the client and server. Since Next.js API routes don't support WebSocket servers directly, you need to use a custom server setup.

## Option 1: Custom Next.js Server (Recommended for Development)

Use the provided `server.ts` file that integrates WebSocket with Next.js.

### Setup Steps:

1. Install required dependencies:
```bash
npm install express ws
npm install --save-dev tsx
```

2. Update `package.json` scripts (optional, for convenience):
```json
{
  "scripts": {
    "dev": "cross-env NODE_OPTIONS=--openssl-legacy-provider next dev --webpack",
    "dev:server": "tsx server.ts",
    "build": "next build",
    "start": "cross-env NODE_OPTIONS=--openssl-legacy-provider next start"
  }
}
```

3. Run the development server:
```bash
# Option 1: Using npm script (if added)
npm run dev:server

# Option 2: Direct command
npx tsx server.ts
```

The server will start on:
- HTTP: `http://localhost:3000`
- WebSocket: `ws://localhost:3001/voice`

## Option 2: Separate WebSocket Server

Run WebSocket server separately from Next.js.

### Setup Steps:

1. Create a separate WebSocket server file (e.g., `ws-server.ts`):
```typescript
import { WebSocketService } from './src/services/websocketService'

const wsService = new WebSocketService({
  port: 3001,
  path: '/voice',
})

wsService.initialize()

console.log('WebSocket server running on ws://localhost:3001/voice')
```

2. Run both servers:
```bash
# Terminal 1: Next.js
npm run dev

# Terminal 2: WebSocket server
npx tsx ws-server.ts
```

## Option 3: Production Deployment

For production, consider:

1. **Vercel/Netlify**: Use Serverless Functions with WebSocket support (may require upgrade)
2. **Docker**: Run custom server in container
3. **Separate Service**: Deploy WebSocket server as separate microservice
4. **Cloud Services**: Use managed WebSocket services (AWS API Gateway, Pusher, etc.)

## WebSocket Connection

### Client Connection

```javascript
const ws = new WebSocket('ws://localhost:3001/voice')

ws.onopen = () => {
  console.log('WebSocket connected')
}

ws.onmessage = (event) => {
  const message = JSON.parse(event.data)
  // Handle message
}

ws.onerror = (error) => {
  console.error('WebSocket error:', error)
}

ws.onclose = () => {
  console.log('WebSocket closed')
}
```

### Message Protocol

See `src/types/voice.ts` for complete message type definitions.

**STT Request:**
```json
{
  "type": "stt_request",
  "sessionId": "uuid",
  "audio": "base64_encoded_audio",
  "format": "audio/wav",
  "sampleRate": 16000,
  "chunkIndex": 0
}
```

**TTS Request:**
```json
{
  "type": "tts_request",
  "sessionId": "uuid",
  "text": "Hello, world!",
  "voice": "alloy"
}
```

## Security Considerations

1. **Authentication**: Add authentication tokens to WebSocket connections
2. **Rate Limiting**: Implement rate limiting to prevent abuse
3. **CORS**: Configure CORS properly for production
4. **WSS**: Use secure WebSocket (WSS) in production with SSL/TLS
5. **Input Validation**: Validate all incoming messages
6. **Session Management**: Implement proper session timeout and cleanup

## Troubleshooting

### Connection Refused
- Ensure WebSocket server is running
- Check firewall settings
- Verify port is not in use

### Message Not Received
- Check WebSocket connection state
- Verify message format matches protocol
- Check server logs for errors

### Audio Issues
- Verify audio format (16kHz WAV for STT, 48kHz WAV for TTS)
- Check base64 encoding/decoding
- Ensure audio data is not empty

