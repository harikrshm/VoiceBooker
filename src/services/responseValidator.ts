/**
 * Response Validator Module
 * Performs light validation on LLM responses to prevent forbidden content
 * Focus: Booking codes in wrong states, premature confirmations
 */

import { DialogState } from '../types/dialog'
import { StructuredContext } from './promptTemplates'

/**
 * Validation result
 */
export interface ValidationResult {
  isValid: boolean
  reason?: string
}

/**
 * Forbidden patterns per state
 * These patterns indicate the LLM is jumping ahead or providing incorrect information
 */
const FORBIDDEN_PATTERNS: Partial<Record<DialogState, RegExp[]>> = {
  // Early booking states - no booking codes or confirmations
  [DialogState.GREETING]: [
    /[A-Z]{2}-\d{4}/,                    // Booking code format
    /\bconfirmed?\b/i,                   // Confirmation language
    /\bbooked\b/i,                       // Booking language
    /appointment is set/i,
    /you will receive.*confirmation/i,
  ],

  [DialogState.ASK_INTENT]: [
    /[A-Z]{2}-\d{4}/,
    /\bconfirmed?\b/i,
    /\bbooked\b/i,
    /appointment is set/i,
    /you will receive.*confirmation/i,
  ],

  [DialogState.BOOKING_ASK_TOPIC]: [
    /[A-Z]{2}-\d{4}/,
    /\bconfirmed?\b/i,
    /\bbooked\b/i,
    /appointment is set/i,
    /you will receive.*confirmation/i,
    // Should not ask about intent again
    /would you like to.*book.*reschedule.*cancel/i,
    /book.*reschedule.*or.*cancel/i,
  ],

  [DialogState.BOOKING_ASK_DATETIME]: [
    /[A-Z]{2}-\d{4}/,
    /\bconfirmed?\b/i,
    /\bbooked\b/i,
    /appointment is set/i,
    /you will receive.*confirmation/i,
    // Should not ask about topic again
    /what topic/i,
    /which topic/i,
    // Should not ask about intent again
    /would you like to.*book.*reschedule.*cancel/i,
  ],

  [DialogState.BOOKING_CHECK_AVAILABILITY]: [
    /[A-Z]{2}-\d{4}/,
    /\bconfirmed?\b/i,
    /\bbooked\b/i,
    /you will receive.*confirmation/i,
  ],

  [DialogState.BOOKING_OFFER_ALTERNATES]: [
    /[A-Z]{2}-\d{4}/,
    /\bconfirmed?\b/i,
    /\bbooked\b/i,
    /you will receive.*confirmation/i,
  ],

  [DialogState.BOOKING_OFFER_WAITLIST]: [
    /[A-Z]{2}-\d{4}/,
    /\bconfirmed?\b/i,
    /\bbooked\b/i,
    /you will receive.*confirmation/i,
  ],

  [DialogState.BOOKING_CONFIRM_DETAILS]: [
    /[A-Z]{2}-\d{4}/,                    // No booking code yet
    /appointment.*has been.*booked/i,    // Not booked yet
    /booking has been created/i,
    /you will receive.*confirmation/i,   // Too early
  ],

  [DialogState.BOOKING_ASK_EMAIL]: [
    /[A-Z]{2}-\d{4}/,                    // No booking code yet
    /appointment.*has been.*booked/i,
    /\bconfirmed\b/i,                    // Not confirmed yet
    /you will receive.*confirmation/i,
  ],

  // Reschedule states
  [DialogState.RESCHEDULE_ASK_CODE]: [
    /successfully reschedul/i,
    /has been reschedul/i,
  ],

  [DialogState.RESCHEDULE_CONFIRM_DETAILS]: [
    /successfully reschedul/i,
    /has been reschedul/i,
  ],

  [DialogState.RESCHEDULE_ASK_NEW_TOPIC]: [
    /successfully reschedul/i,
    /has been reschedul/i,
  ],

  [DialogState.RESCHEDULE_ASK_NEW_DATETIME]: [
    /successfully reschedul/i,
    /has been reschedul/i,
  ],

  [DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL]: [
    /successfully reschedul/i,
    /has been reschedul/i,
  ],

  // Cancel states
  [DialogState.CANCEL_ASK_CODE]: [
    /successfully cancel/i,
    /has been cancel/i,
  ],

  [DialogState.CANCEL_CONFIRM_DETAILS]: [
    /successfully cancel/i,
    /has been cancel/i,
  ],
}

/**
 * Validate an LLM response for a specific dialog state
 * Uses light validation - only checks for forbidden content
 */
export function validateResponse(
  response: string,
  state: DialogState,
  context: StructuredContext
): ValidationResult {
  // Empty response is invalid
  if (!response || response.trim() === '') {
    return {
      isValid: false,
      reason: 'Empty response'
    }
  }

  // Check forbidden patterns for this state
  const patterns = FORBIDDEN_PATTERNS[state]
  if (patterns) {
    for (const pattern of patterns) {
      if (pattern.test(response)) {
        return {
          isValid: false,
          reason: `Response contains forbidden pattern: ${pattern.source}`
        }
      }
    }
  }

  // Special validation: Don't repeat already-collected information
  if (context.topic && state === DialogState.BOOKING_ASK_DATETIME) {
    // Should not ask about topic when we already have it
    if (/what.*topic|which.*topic|choose.*topic/i.test(response)) {
      return {
        isValid: false,
        reason: 'Asked about topic when already collected'
      }
    }
  }

  if (context.intent && state !== DialogState.GREETING) {
    // Should not ask about intent when we already have it
    if (/would you like to.*book.*reschedule.*cancel/i.test(response)) {
      return {
        isValid: false,
        reason: 'Asked about intent when already collected'
      }
    }
  }

  return { isValid: true }
}

/**
 * Sanitize response for TTS
 * Removes problematic content while preserving meaning
 */
export function sanitizeForTTS(text: string): string {
  if (!text || text.trim() === '') {
    return text
  }

  let sanitized = text

  // Remove XML-style thinking blocks (Qwen models)
  sanitized = sanitized.replace(/<think>[\s\S]*?<\/think>/gi, '')
  sanitized = sanitized.replace(/<think>[\s\S]*$/gi, '')
  sanitized = sanitized.replace(/<\/?think>/gi, '')

  // Remove markdown formatting
  sanitized = sanitized.replace(/\*\*([^*]+)\*\*/g, '$1')  // Bold
  sanitized = sanitized.replace(/\*([^*]+)\*/g, '$1')      // Italic
  sanitized = sanitized.replace(/`([^`]+)`/g, '$1')        // Code
  sanitized = sanitized.replace(/#{1,6}\s/g, '')           // Headers
  sanitized = sanitized.replace(/\[(.*?)\]\(.*?\)/g, '$1') // Links

  // Remove emojis and special characters (keep basic punctuation)
  sanitized = sanitized.replace(/[^\w\s.,!?;:'"()\-@]/g, '')

  // Clean up whitespace
  sanitized = sanitized.replace(/\s+/g, ' ')
  sanitized = sanitized.replace(/\n+/g, ' ')
  sanitized = sanitized.trim()

  return sanitized
}

/**
 * Check if a string looks like a booking code
 */
export function containsBookingCode(text: string): boolean {
  return /[A-Z]{2}-\d{4}/.test(text)
}

/**
 * Check if a string contains confirmation language
 */
export function containsConfirmationLanguage(text: string): boolean {
  const patterns = [
    /\bconfirmed?\b/i,
    /\bbooked\b/i,
    /appointment is set/i,
    /successfully.*booked/i,
    /booking.*complete/i,
  ]
  return patterns.some(p => p.test(text))
}

