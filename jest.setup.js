// Learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom'
import dotenv from 'dotenv'
import { resolve } from 'path'

// Load environment variables from .env.local
dotenv.config({ path: resolve(__dirname, '.env.local') })

// Polyfill fetch for Node.js environment (required for Supabase client)
// Use node-fetch v2 which is compatible with Jest
if (typeof globalThis.fetch === 'undefined') {
  const fetch = require('node-fetch')
  globalThis.fetch = fetch
  // Also polyfill Headers, Request, Response if needed
  if (typeof globalThis.Headers === 'undefined') {
    globalThis.Headers = fetch.Headers
  }
  if (typeof globalThis.Request === 'undefined') {
    globalThis.Request = fetch.Request
  }
  if (typeof globalThis.Response === 'undefined') {
    globalThis.Response = fetch.Response
  }
}

