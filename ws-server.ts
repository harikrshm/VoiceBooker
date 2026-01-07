/**
 * Standalone WebSocket Server
 * 
 * This file runs ONLY the WebSocket server without Next.js.
 * Use this when you want to run Next.js and WebSocket server separately.
 * 
 * To use:
 * 1. Terminal 1: npm run dev (Next.js)
 * 2. Terminal 2: npm run dev:server (WebSocket server only)
 * 
 * OR use the combined server.ts which runs both together.
 */

// Load environment variables from .env.local BEFORE any other imports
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
    process.exit(1)
  }
})()

import { createServer } from 'http'
import { WebSocketService } from './src/services/websocketService'

const wsPort = parseInt(process.env.WS_PORT || '3001', 10)
const wsPath = process.env.WS_PATH || '/voice'

console.log('🚀 Starting standalone WebSocket server...')
console.log(`   Port: ${wsPort}`)
console.log(`   Path: ${wsPath}`)

// Create HTTP server for WebSocket
const server = createServer()

// Initialize WebSocket service
const wsService = new WebSocketService({
  port: wsPort,
  path: wsPath,
})

// Attach WebSocket server to HTTP server
wsService.initialize(server)

server
  .once('error', (err) => {
    console.error('❌ Server error:', err)
    process.exit(1)
  })
  .listen(wsPort, () => {
    console.log(`✅ WebSocket server ready on ws://localhost:${wsPort}${wsPath}`)
    console.log('   Waiting for connections...')
  })

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...')
  server.close(() => {
    console.log('WebSocket server closed')
    process.exit(0)
  })
})

process.on('SIGINT', () => {
  console.log('SIGINT received, shutting down gracefully...')
  server.close(() => {
    console.log('WebSocket server closed')
    process.exit(0)
  })
})

