import { DialogState } from '../types/dialog'

/**
 * Response Validator
 * Validates LLM responses against expected patterns for each dialog state
 * Prevents the LLM from jumping ahead in the conversation flow
 */

// Patterns that indicate the LLM is trying to skip ahead
const FORBIDDEN_PATTERNS: Record<DialogState, RegExp[]> = {
  [DialogState.GREETING]: [
    /booking.*confirm/i,
    /appointment.*booked/i,
    /booking code/i,
    /XX-\d{4}/i,
    /[A-Z]{2}-\d{4}/,
  ],
  [DialogState.ASK_INTENT]: [
    /booking.*confirm/i,
    /appointment.*booked/i,
    /booking code/i,
    /XX-\d{4}/i,
    /[A-Z]{2}-\d{4}/,
    /your appointment is/i,
  ],
  [DialogState.BOOKING_ASK_TOPIC]: [
    /booking.*confirm/i,
    /appointment.*booked/i,
    /booking code/i,
    /[A-Z]{2}-\d{4}/,
    /your appointment is scheduled/i,
    /successfully booked/i,
    // Prevent premature confirmation
    /\bconfirmed?\b/i,
    /\bbooked\b/i,
    /appointment is set/i,
    /see you (on|at)/i,
    // Prevent asking about intent again
    /would you like to.*book.*reschedule.*cancel/i,
    /how can i help/i,
  ],
  [DialogState.BOOKING_ASK_DATETIME]: [
    /booking.*confirm/i,
    /appointment.*booked/i,
    /booking code/i,
    /[A-Z]{2}-\d{4}/,
    /your appointment is scheduled/i,
    /successfully booked/i,
    // Prevent asking about intent again
    /would you like to.*book.*reschedule.*cancel/i,
    /reschedule.*existing/i,
    /cancel.*appointment/i,
    /how can i help/i,
  ],
  [DialogState.BOOKING_CHECK_AVAILABILITY]: [
    /booking code/i,
    /[A-Z]{2}-\d{4}/,
    /successfully booked/i,
  ],
  [DialogState.BOOKING_OFFER_ALTERNATES]: [
    /booking code/i,
    /[A-Z]{2}-\d{4}/,
    /successfully booked/i,
  ],
  [DialogState.BOOKING_OFFER_WAITLIST]: [
    /booking code/i,
    /[A-Z]{2}-\d{4}/,
    /successfully booked/i,
  ],
  [DialogState.BOOKING_CONFIRM_DETAILS]: [
    /booking code/i,
    /[A-Z]{2}-\d{4}/,
    /successfully booked/i,
    // Prevent premature confirmation (booking not yet created)
    /appointment.*has been.*booked/i,
    /appointment is set/i,
    /see you (on|at)/i,
    /you will receive.*confirmation/i,
    /booking has been created/i,
  ],
  [DialogState.BOOKING_ASK_EMAIL]: [
    /booking code/i,
    /[A-Z]{2}-\d{4}/,
    /successfully booked/i,
    // Prevent premature confirmation (booking not yet created)
    /appointment.*has been.*booked/i,
    /appointment is set/i,
    /see you (on|at)/i,
    /you will receive.*confirmation/i,
    /booking has been created/i,
    /\bconfirmed\b/i,
  ],
  [DialogState.BOOKING_GENERATE_CODE]: [],
  [DialogState.BOOKING_CONFIRM]: [],
  [DialogState.RESCHEDULE_ASK_CODE]: [
    /reschedul.*confirm/i,
    /successfully reschedul/i,
  ],
  [DialogState.RESCHEDULE_CONFIRM_DETAILS]: [
    /successfully reschedul/i,
  ],
  [DialogState.RESCHEDULE_ASK_CHANGE_TYPE]: [
    /successfully reschedul/i,
  ],
  [DialogState.RESCHEDULE_ASK_NEW_TOPIC]: [
    /successfully reschedul/i,
  ],
  [DialogState.RESCHEDULE_ASK_NEW_DATETIME]: [
    /successfully reschedul/i,
  ],
  [DialogState.RESCHEDULE_CHECK_AVAILABILITY]: [],
  [DialogState.RESCHEDULE_OFFER_ALTERNATES]: [],
  [DialogState.RESCHEDULE_OFFER_WAITLIST]: [],
  [DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL]: [],
  [DialogState.RESCHEDULE_CONFIRM]: [],
  [DialogState.CANCEL_ASK_CODE]: [
    /cancel.*confirm/i,
    /successfully cancel/i,
  ],
  [DialogState.CANCEL_CONFIRM_DETAILS]: [
    /successfully cancel/i,
  ],
  [DialogState.CANCEL_FINAL_CONFIRM]: [],
  [DialogState.END]: [],
  [DialogState.ERROR]: [],
}

// Required patterns - response should contain at least one of these
const REQUIRED_PATTERNS: Record<DialogState, RegExp[]> = {
  [DialogState.GREETING]: [
    /hello/i,
    /hi/i,
    /welcome/i,
    /help/i,
    /assist/i,
    /good/i,
  ],
  [DialogState.ASK_INTENT]: [
    /book/i,
    /reschedule/i,
    /cancel/i,
    /appointment/i,
    /help/i,
    /what.*like/i,
    /how.*help/i,
  ],
  [DialogState.BOOKING_ASK_TOPIC]: [
    /topic/i,
    /discuss/i,
    /kyc/i,
    /sip/i,
    /statement/i,
    /withdrawal/i,
    /account/i,
    /onboard/i,
    /mandat/i,
    /tax/i,
    /nominee/i,
    /which/i,
    /what/i,
  ],
  [DialogState.BOOKING_ASK_DATETIME]: [
    /date/i,
    /time/i,
    /when/i,
    /prefer/i,
    /\bschedul(?:e|ed|ing)?\b/i, // Matches "schedule", "scheduled", "scheduling" but NOT "reschedule"
    /slot/i,
    /available/i,
  ],
  [DialogState.BOOKING_CHECK_AVAILABILITY]: [
    /check/i,
    /availab/i,
    /moment/i,
    /look/i,
    /see/i,
  ],
  [DialogState.BOOKING_OFFER_ALTERNATES]: [
    /alternate/i,
    /other/i,
    /instead/i,
    /available/i,
    /slot/i,
    /option/i,
  ],
  [DialogState.BOOKING_OFFER_WAITLIST]: [
    /waitlist/i,
    /wait/i,
    /notify/i,
    /available/i,
  ],
  [DialogState.BOOKING_CONFIRM_DETAILS]: [
    /confirm/i,
    /correct/i,
    /detail/i,
    /topic/i,
    /date/i,
    /time/i,
  ],
  [DialogState.BOOKING_ASK_EMAIL]: [
    /email/i,
    /address/i,
    /send/i,
    /confirm/i,
  ],
  [DialogState.BOOKING_GENERATE_CODE]: [
    /[A-Z]{2}-\d{4}/,
    /code/i,
    /book/i,
  ],
  [DialogState.BOOKING_CONFIRM]: [
    /confirm/i,
    /book/i,
    /success/i,
    /schedul/i,
    /[A-Z]{2}-\d{4}/,
  ],
  [DialogState.RESCHEDULE_ASK_CODE]: [
    /code/i,
    /booking/i,
    /provide/i,
  ],
  [DialogState.RESCHEDULE_CONFIRM_DETAILS]: [
    /detail/i,
    /confirm/i,
    /change/i,
    /topic/i,
    /date/i,
    /time/i,
  ],
  [DialogState.RESCHEDULE_ASK_CHANGE_TYPE]: [
    /change/i,
    /topic/i,
    /date/i,
    /time/i,
    /what/i,
  ],
  [DialogState.RESCHEDULE_ASK_NEW_TOPIC]: [
    /topic/i,
    /new/i,
    /which/i,
  ],
  [DialogState.RESCHEDULE_ASK_NEW_DATETIME]: [
    /date/i,
    /time/i,
    /when/i,
    /new/i,
    /prefer/i,
  ],
  [DialogState.RESCHEDULE_CHECK_AVAILABILITY]: [
    /check/i,
    /availab/i,
  ],
  [DialogState.RESCHEDULE_OFFER_ALTERNATES]: [
    /alternate/i,
    /other/i,
    /slot/i,
  ],
  [DialogState.RESCHEDULE_OFFER_WAITLIST]: [
    /waitlist/i,
    /wait/i,
  ],
  [DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL]: [
    /confirm/i,
    /detail/i,
  ],
  [DialogState.RESCHEDULE_CONFIRM]: [
    /reschedul/i,
    /success/i,
    /confirm/i,
    /updat/i,
  ],
  [DialogState.CANCEL_ASK_CODE]: [
    /code/i,
    /booking/i,
    /cancel/i,
  ],
  [DialogState.CANCEL_CONFIRM_DETAILS]: [
    /confirm/i,
    /cancel/i,
    /detail/i,
  ],
  [DialogState.CANCEL_FINAL_CONFIRM]: [
    /cancel/i,
    /success/i,
  ],
  [DialogState.END]: [
    /thank/i,
    /good/i,
    /bye/i,
    /help/i,
    /day/i,
  ],
  [DialogState.ERROR]: [
    /sorry/i,
    /error/i,
    /problem/i,
    /help/i,
  ],
}

// Fallback responses for each state when validation fails
export const FALLBACK_RESPONSES: Record<DialogState, string> = {
  [DialogState.GREETING]: 'Hello! Welcome to VoiceBooker. How can I assist you today? You can book a new appointment, reschedule an existing one, or cancel an appointment.',
  [DialogState.ASK_INTENT]: 'How can I help you today? Would you like to book a new appointment, reschedule an existing one, or cancel an appointment?',
  [DialogState.BOOKING_ASK_TOPIC]: 'What topic would you like to discuss? Our available topics are: KYC/Onboarding, SIP/Mandates, Statements/Tax Docs, Withdrawals & Timelines, or Account Changes/Nominee.',
  [DialogState.BOOKING_ASK_DATETIME]: 'What date and time works best for you? Our business hours are Monday to Friday, 9 AM to 6 PM IST. Appointments are 30 minutes long and can be booked up to 30 days in advance.',
  [DialogState.BOOKING_CHECK_AVAILABILITY]: 'Let me check the availability for your requested slot.',
  [DialogState.BOOKING_OFFER_ALTERNATES]: 'That time slot is not available. Would any of these alternate times work for you?',
  [DialogState.BOOKING_OFFER_WAITLIST]: 'Unfortunately, no alternate slots are available for that day. Would you like to join the waitlist? We will notify you if a slot opens up.',
  [DialogState.BOOKING_CONFIRM_DETAILS]: 'Please confirm your booking details. Is everything correct? Reply yes to confirm or let me know what you would like to change.',
  [DialogState.BOOKING_ASK_EMAIL]: 'Please provide your email address so we can send you the booking confirmation.',
  [DialogState.BOOKING_GENERATE_CODE]: 'Generating your booking code...',
  [DialogState.BOOKING_CONFIRM]: 'Your appointment has been successfully booked! You will receive a confirmation email shortly.',
  [DialogState.RESCHEDULE_ASK_CODE]: 'Please provide your booking code to reschedule your appointment. The booking code is in the format XX-1234.',
  [DialogState.RESCHEDULE_CONFIRM_DETAILS]: 'Here are your current booking details. Would you like to change the topic or the date and time?',
  [DialogState.RESCHEDULE_ASK_CHANGE_TYPE]: 'What would you like to change - the topic or the date and time?',
  [DialogState.RESCHEDULE_ASK_NEW_TOPIC]: 'What new topic would you like to discuss? Our available topics are: KYC/Onboarding, SIP/Mandates, Statements/Tax Docs, Withdrawals & Timelines, or Account Changes/Nominee.',
  [DialogState.RESCHEDULE_ASK_NEW_DATETIME]: 'What new date and time would you prefer? Our business hours are Monday to Friday, 9 AM to 6 PM IST.',
  [DialogState.RESCHEDULE_CHECK_AVAILABILITY]: 'Let me check the availability for your requested slot.',
  [DialogState.RESCHEDULE_OFFER_ALTERNATES]: 'That time slot is not available. Would any of these alternate times work for you?',
  [DialogState.RESCHEDULE_OFFER_WAITLIST]: 'Unfortunately, no alternate slots are available. Would you like to join the waitlist?',
  [DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL]: 'Please confirm your reschedule details. Is everything correct?',
  [DialogState.RESCHEDULE_CONFIRM]: 'Your appointment has been successfully rescheduled! You will receive a confirmation email shortly.',
  [DialogState.CANCEL_ASK_CODE]: 'Please provide your booking code to cancel your appointment. The booking code is in the format XX-1234.',
  [DialogState.CANCEL_CONFIRM_DETAILS]: 'Here are your booking details. Are you sure you want to cancel this appointment?',
  [DialogState.CANCEL_FINAL_CONFIRM]: 'Your appointment has been cancelled successfully.',
  [DialogState.END]: 'Thank you for using VoiceBooker. Have a great day!',
  [DialogState.ERROR]: 'I apologize, but something went wrong. How can I help you?',
}

export interface ValidationResult {
  isValid: boolean
  hasForbiddenPattern: boolean
  hasRequiredPattern: boolean
  forbiddenMatches: string[]
  failureReason?: string
}

/**
 * Validate an LLM response for a specific dialog state
 */
export function validateResponse(
  response: string,
  state: DialogState
): ValidationResult {
  const result: ValidationResult = {
    isValid: true,
    hasForbiddenPattern: false,
    hasRequiredPattern: true,
    forbiddenMatches: [],
  }

  // Check for empty response
  if (!response || response.trim() === '') {
    result.isValid = false
    result.failureReason = 'Empty response'
    return result
  }

  // Check for forbidden patterns
  const forbiddenPatterns = FORBIDDEN_PATTERNS[state] || []
  for (const pattern of forbiddenPatterns) {
    if (pattern.test(response)) {
      result.hasForbiddenPattern = true
      result.forbiddenMatches.push(pattern.source)
    }
  }

  if (result.hasForbiddenPattern) {
    result.isValid = false
    result.failureReason = `Response contains forbidden patterns for state ${state}: ${result.forbiddenMatches.join(', ')}`
  }

  // Check for required patterns (at least one should match)
  const requiredPatterns = REQUIRED_PATTERNS[state] || []
  if (requiredPatterns.length > 0) {
    result.hasRequiredPattern = requiredPatterns.some(pattern => pattern.test(response))
    
    if (!result.hasRequiredPattern) {
      result.isValid = false
      result.failureReason = `Response does not contain any required patterns for state ${state}`
    }
  }

  return result
}

/**
 * Get fallback response for a state
 */
export function getFallbackResponse(state: DialogState): string {
  return FALLBACK_RESPONSES[state] || 'How can I help you?'
}

/**
 * Get fallback response with context substitution
 */
export function getFallbackResponseWithContext(
  state: DialogState,
  context: {
    topic?: string
    date?: string
    time?: string
    bookingCode?: string
    alternateSlots?: Array<{ date: string; time: string }>
  }
): string {
  let response = FALLBACK_RESPONSES[state] || 'How can I help you?'

  // Substitute context values
  if (context.topic) {
    response = response.replace(/\{topic\}/g, context.topic)
  }
  if (context.date) {
    response = response.replace(/\{date\}/g, context.date)
  }
  if (context.time) {
    response = response.replace(/\{time\}/g, context.time)
  }
  if (context.bookingCode) {
    response = response.replace(/\{bookingCode\}/g, context.bookingCode)
  }

  // Handle alternate slots for specific states
  if (context.alternateSlots && context.alternateSlots.length > 0) {
    if (state === DialogState.BOOKING_OFFER_ALTERNATES || state === DialogState.RESCHEDULE_OFFER_ALTERNATES) {
      const slotsList = context.alternateSlots
        .map(s => `${s.date} at ${s.time}`)
        .join(', ')
      response = `That time slot is not available. Would any of these alternate times work for you: ${slotsList}?`
    }
  }

  // Special handling for confirm details states
  if (state === DialogState.BOOKING_CONFIRM_DETAILS && context.topic && context.date && context.time) {
    response = `Please confirm your booking details: Topic: ${context.topic}, Date: ${context.date}, Time: ${context.time}. Is everything correct? Reply yes to confirm or let me know what you would like to change.`
  }

  if (state === DialogState.BOOKING_CONFIRM && context.bookingCode) {
    response = `Your appointment has been successfully booked! Your booking code is ${context.bookingCode}. You will receive a confirmation email shortly.`
  }

  return response
}

