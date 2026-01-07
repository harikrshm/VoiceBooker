/**
 * Custom Next.js Server with WebSocket Support
 * 
 * This file demonstrates how to set up a custom Next.js server with WebSocket support.
 * 
 * To use this server:
 * 1. Install dependencies: npm install express ws tsx dotenv
 * 2. Run with environment file:
 *    npx tsx --env-file=.env.local server.ts
 *    OR
 *    npm run dev:server (if script is configured)
 * 
 * Note: This is a basic example. For production, add proper error handling,
 * authentication, rate limiting, and security measures.
 */

// Load environment variables from .env.local BEFORE any other imports
// This MUST execute synchronously before any ES module imports
// Using require() ensures it runs immediately, not hoisted like ES imports
// Note: You can also use tsx's --env-file flag: npx tsx --env-file=.env.local server.ts
;(function loadEnvVars() {
  try {
    const dotenv = require('dotenv')
    const { resolve } = require('path')
    const path = resolve(process.cwd(), '.env.local')
    const result = dotenv.config({ path })
    
    if (result.error) {
      console.warn('⚠️  Warning: Could not load .env.local:', result.error.message)
      console.warn('   Make sure .env.local exists in the project root')
    } else if (result.parsed) {
      console.log('✅ Loaded environment variables from .env.local')
    }
  } catch (err: any) {
    console.warn('⚠️  Warning: Error loading .env.local:', err.message)
  }
  
  // Verify critical env vars are loaded (after dotenv.config)
  const hasUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
  const hasKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  
  if (!hasUrl || !hasKey) {
    console.error('❌ Error: Missing Supabase environment variables')
    console.error('   Please ensure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set in .env.local')
    console.error('   Or run with: npx tsx --env-file=.env.local server.ts')
    process.exit(1)
  }
})()

import { createServer } from 'http'
import { parse } from 'url'
import next from 'next'

const dev = process.env.NODE_ENV !== 'production'
const hostname = 'localhost'
const port = parseInt(process.env.PORT || '3000', 10)

const app = next({ dev, hostname, port })
const handle = app.getRequestHandler()

// Use dynamic import for WebSocketService AFTER env vars are loaded
app.prepare().then(async () => {
  // Dynamically import WebSocketService after env vars are loaded
  const { WebSocketService } = await import('./src/services/websocketService')

  const server = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url || '', true)
      await handle(req, res, parsedUrl)
    } catch (err) {
      console.error('Error occurred handling', req.url, err)
      res.statusCode = 500
      res.end('internal server error')
    }
  })

  // Initialize WebSocket service
  const wsService = new WebSocketService({
    port: 3001, // WebSocket server port
    path: '/voice',
  })

  // Attach WebSocket server to HTTP server
  wsService.initialize(server)

  server
    .once('error', (err) => {
      console.error(err)
      process.exit(1)
    })
    .listen(port, () => {
      console.log(`> Ready on http://${hostname}:${port}`)
      console.log(`> WebSocket server ready on ws://${hostname}:3001/voice`)
    })
})

