/**
 * Input Validator Utility
 * Provides functions to validate user input relevance to current dialog state
 */

import { DialogState } from '../types/dialog'

/**
 * Quick pattern-based validation for common input types
 * Returns true if input appears to match expected format for the state
 */
export function validateInputForState(input: string, state: DialogState): boolean {
  const lowerInput = input.toLowerCase().trim()

  switch (state) {
    case DialogState.BOOKING_ASK_TOPIC:
    case DialogState.RESCHEDULE_ASK_NEW_TOPIC:
      // Check if input contains topic keywords
      const topicKeywords = [
        'kyc', 'onboarding', 'sip', 'mandate', 'statement', 'tax', 'document',
        'withdrawal', 'timeline', 'account', 'change', 'nominee'
      ]
      return topicKeywords.some(keyword => lowerInput.includes(keyword))

    case DialogState.BOOKING_ASK_DATETIME:
    case DialogState.RESCHEDULE_ASK_NEW_DATETIME:
      // Check if input contains date/time indicators
      const dateTimeIndicators = [
        /\d{1,2}/, // numbers
        /jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/i, // months
        /monday|tuesday|wednesday|thursday|friday|saturday|sunday/i, // days
        /am|pm|morning|afternoon|evening|noon/i, // time indicators
        /today|tomorrow|next week|next month/i, // relative dates
        /:\d{2}/, // time format like :30
      ]
      return dateTimeIndicators.some(pattern => pattern.test(lowerInput))

    case DialogState.BOOKING_ASK_EMAIL:
    case DialogState.RESCHEDULE_ASK_CODE:
    case DialogState.CANCEL_ASK_CODE:
      // Check if input contains email or booking code format
      const emailPattern = /@.*\./
      const codePattern = /[A-Z]{2}-\d{4}/i // XX-YYYY format
      return emailPattern.test(input) || codePattern.test(input)

    case DialogState.BOOKING_CONFIRM_DETAILS:
    case DialogState.RESCHEDULE_CONFIRM_DETAILS:
    case DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL:
    case DialogState.CANCEL_CONFIRM_DETAILS:
      // Confirmation states accept yes/no/confirm/cancel
      const confirmationKeywords = ['yes', 'no', 'confirm', 'cancel', 'correct', 'right', 'wrong', 'change']
      return confirmationKeywords.some(keyword => lowerInput === keyword || lowerInput.includes(keyword))

    case DialogState.BOOKING_OFFER_ALTERNATES:
    case DialogState.RESCHEDULE_OFFER_ALTERNATES:
      // Accept slot selection (numbers, yes/no, or slot descriptions)
      const slotSelectionPattern = /\b(1|2|first|second|one|two|yes|no|accept|decline)\b/i
      return slotSelectionPattern.test(lowerInput)

    case DialogState.BOOKING_OFFER_WAITLIST:
    case DialogState.RESCHEDULE_OFFER_WAITLIST:
      // Accept yes/no for waitlist
      const waitlistKeywords = ['yes', 'no', 'sure', 'ok', 'alright', 'join', 'add']
      return waitlistKeywords.some(keyword => lowerInput === keyword || lowerInput.includes(keyword))

    default:
      // For other states, be more lenient
      return true
  }
}

/**
 * Check if input is an arbitrary/irrelevant response
 * Returns true if input is just an acknowledgment without relevant information
 */
export function isArbitraryResponse(input: string, state: DialogState): boolean {
  const lowerInput = input.toLowerCase().trim()
  
  // Common arbitrary responses
  const arbitraryPatterns = ['ok', 'okay', 'yes', 'sure', 'alright', 'fine', 'got it', 'understood']
  
  // If input is just an arbitrary word, check if it's relevant to current state
  if (arbitraryPatterns.includes(lowerInput)) {
    // In confirmation states, "yes" is valid
    if (state === DialogState.BOOKING_CONFIRM_DETAILS ||
        state === DialogState.RESCHEDULE_CONFIRM_DETAILS ||
        state === DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL ||
        state === DialogState.CANCEL_CONFIRM_DETAILS ||
        state === DialogState.BOOKING_OFFER_WAITLIST ||
        state === DialogState.RESCHEDULE_OFFER_WAITLIST) {
      return false // "yes" is valid in these states
    }
    
    // In other states, arbitrary responses are not relevant
    return true
  }
  
  return false
}

/**
 * Combined validation result
 */
export interface ValidationResult {
  valid: boolean
  relevant: boolean
  message?: string
}

/**
 * Validate input and check relevance
 * First does quick pattern validation, then checks for arbitrary responses
 */
export function validateInput(
  input: string,
  state: DialogState
): ValidationResult {
  // Check if input is arbitrary
  if (isArbitraryResponse(input, state)) {
    return {
      valid: false,
      relevant: false,
      message: "I can't understand. Can you please repeat or provide more details?"
    }
  }

  // Quick pattern validation
  const patternValid = validateInputForState(input, state)
  
  if (patternValid) {
    return {
      valid: true,
      relevant: true
    }
  }

  // Pattern validation failed, but input might still be relevant (just unclear)
  // Return that it's relevant but not valid format (will need LLM extraction)
  return {
    valid: false,
    relevant: true, // Assume relevant, let LLM extraction handle it
    message: undefined // No error message, let extraction attempt proceed
  }
}

