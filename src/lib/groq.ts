import Groq from 'groq-sdk'

// For client-side usage in Phase 1, we need NEXT_PUBLIC_ prefix
// In production, this should be moved to API routes for security
const groqApiKey = process.env.NEXT_PUBLIC_GROQ_API_KEY || process.env.GROQ_API_KEY

if (!groqApiKey || groqApiKey.trim() === '') {
  // Only throw error in non-browser environments or if explicitly required
  if (typeof window === 'undefined') {
    throw new Error(
      'Missing GROQ_API_KEY environment variable. Please set NEXT_PUBLIC_GROQ_API_KEY in your .env.local file for client-side usage.'
    )
  } else {
    // In browser, log warning but don't throw (allows UI to load)
    console.error(
      'Missing GROQ_API_KEY environment variable. Please set NEXT_PUBLIC_GROQ_API_KEY in your .env.local file.'
    )
  }
}

// WARNING: dangerouslyAllowBrowser is enabled for Phase 1 testing only
// In production, Groq API calls should be moved to server-side API routes
// to prevent exposing API keys in client-side code
export const groq = groqApiKey ? new Groq({
  apiKey: groqApiKey,
  dangerouslyAllowBrowser: true, // Required for client-side usage in Phase 1
}) : null as any // Type assertion for development - will fail at runtime if used without key


