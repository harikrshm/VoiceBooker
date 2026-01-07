/**
 * Fallback Responses Module
 * Provides hardcoded fallback responses for each dialog state
 * Used when LLM generates invalid or empty responses
 */

import { DialogState } from '../types/dialog'
import { StructuredContext } from './promptTemplates'

/**
 * Base fallback responses for each state (TTS-friendly, natural voice)
 */
const BASE_FALLBACKS: Record<DialogState, string> = {
  [DialogState.GREETING]: 
    "Hello! Welcome to VoiceBooker. I can help you book, reschedule, or cancel an appointment with our financial advisors. What would you like to do today?",

  [DialogState.ASK_INTENT]: 
    "I'd be happy to help! Would you like to book a new appointment, reschedule an existing one, or cancel an appointment?",

  [DialogState.BOOKING_ASK_TOPIC]: 
    "Great! What topic would you like to discuss? I can help with KYC and onboarding, SIP and mandates, statements and tax documents, withdrawals and timelines, or account changes and nominees.",

  [DialogState.BOOKING_ASK_DATETIME]: 
    "When would you like to schedule your appointment? Our advisors are available Monday through Friday, 9 AM to 6 PM.",

  [DialogState.BOOKING_CHECK_AVAILABILITY]: 
    "Let me check if that time is available for you.",

  [DialogState.BOOKING_OFFER_ALTERNATES]: 
    "I'm sorry, that time slot isn't available. Would you like to try one of these alternate times, or should I check a different day?",

  [DialogState.BOOKING_OFFER_WAITLIST]: 
    "Unfortunately, no slots are available for that time. Would you like me to add you to the waitlist? I'll notify you if a slot opens up.",

  [DialogState.BOOKING_CONFIRM_DETAILS]: 
    "Let me confirm the details. Is everything correct? Just say yes to confirm, or let me know what you'd like to change.",

  [DialogState.BOOKING_ASK_EMAIL]: 
    "Perfect! What email address should I send the confirmation to?",

  [DialogState.BOOKING_GENERATE_CODE]: 
    "Just a moment while I finalize your booking.",

  [DialogState.BOOKING_CONFIRM]: 
    "Wonderful! Your appointment is confirmed. You'll receive a confirmation email shortly. Is there anything else I can help you with?",

  [DialogState.RESCHEDULE_ASK_CODE]: 
    "Sure, I can help you reschedule. What's your booking code? It should be something like KY-1234.",

  [DialogState.RESCHEDULE_CONFIRM_DETAILS]: 
    "I found your booking. Would you like to change the topic or the date and time?",

  [DialogState.RESCHEDULE_ASK_CHANGE_TYPE]: 
    "Would you like to change the topic or the date and time?",

  [DialogState.RESCHEDULE_ASK_NEW_TOPIC]: 
    "What new topic would you like to discuss? Options are KYC and onboarding, SIP and mandates, statements and tax documents, withdrawals and timelines, or account changes and nominees.",

  [DialogState.RESCHEDULE_ASK_NEW_DATETIME]: 
    "When would you like to reschedule to? Remember, our advisors are available Monday through Friday, 9 AM to 6 PM.",

  [DialogState.RESCHEDULE_CHECK_AVAILABILITY]: 
    "Let me check if that new time is available.",

  [DialogState.RESCHEDULE_OFFER_ALTERNATES]: 
    "That time isn't available. Would you like to try one of these alternate times instead?",

  [DialogState.RESCHEDULE_OFFER_WAITLIST]: 
    "No slots are available for that time. Would you like to join the waitlist?",

  [DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL]: 
    "Let me confirm the changes. Does everything look correct?",

  [DialogState.RESCHEDULE_CONFIRM]: 
    "Your appointment has been rescheduled. You'll receive a confirmation email shortly. Is there anything else I can help with?",

  [DialogState.CANCEL_ASK_CODE]: 
    "I can help you cancel your appointment. What's your booking code?",

  [DialogState.CANCEL_CONFIRM_DETAILS]: 
    "I found your booking. Are you sure you want to cancel this appointment?",

  [DialogState.CANCEL_FINAL_CONFIRM]: 
    "Your appointment has been cancelled. You'll receive a confirmation email. Is there anything else I can help with?",

  [DialogState.END]: 
    "Thank you for using VoiceBooker. Have a great day!",

  [DialogState.ERROR]: 
    "I'm sorry, something went wrong. Would you like to try again?",
}

/**
 * Get fallback response with context substitution
 */
export function getFallbackResponse(state: DialogState, context: StructuredContext): string {
  let response = BASE_FALLBACKS[state] || "I'm sorry, I didn't understand that. Could you please try again?"

  // Context-aware substitutions for specific states
  switch (state) {
    case DialogState.BOOKING_ASK_DATETIME:
      if (context.topic) {
        response = `Great choice! You've selected ${context.topic}. When would you like to schedule your appointment? Our advisors are available Monday through Friday, 9 AM to 6 PM.`
      }
      break

    case DialogState.BOOKING_CONFIRM_DETAILS:
      if (context.topic && context.dateTime) {
        response = `Let me confirm the details. You want to book an appointment for ${context.topic} on ${formatDate(context.dateTime.date)} at ${formatTime(context.dateTime.time)}. Is that correct?`
      }
      break

    case DialogState.BOOKING_OFFER_ALTERNATES:
      if (context.alternateSlots && context.alternateSlots.length > 0) {
        const slots = context.alternateSlots
          .map((s, i) => `${i + 1}. ${formatDate(s.date)} at ${formatTime(s.time)}`)
          .join(', or ')
        response = `I'm sorry, that time isn't available. Would you prefer ${slots}?`
      }
      break

    case DialogState.BOOKING_CONFIRM:
      if (context.bookingCode) {
        response = `Wonderful! Your appointment is confirmed. Your booking code is ${context.bookingCode}. You'll receive a confirmation email shortly. Is there anything else I can help you with?`
      }
      break

    case DialogState.RESCHEDULE_CONFIRM_DETAILS:
      if (context.originalBooking) {
        const { topic, date, time } = context.originalBooking
        response = `I found your booking for ${topic} on ${formatDate(date)} at ${formatTime(time)}. Would you like to change the topic or the date and time?`
      }
      break

    case DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL:
      const newTopic = context.topic || context.originalBooking?.topic
      const newDate = context.dateTime?.date || context.originalBooking?.date
      const newTime = context.dateTime?.time || context.originalBooking?.time
      if (newTopic && newDate && newTime) {
        response = `Let me confirm the changes. Your appointment will be for ${newTopic} on ${formatDate(newDate)} at ${formatTime(newTime)}. Does that look correct?`
      }
      break

    case DialogState.RESCHEDULE_OFFER_ALTERNATES:
      if (context.alternateSlots && context.alternateSlots.length > 0) {
        const slots = context.alternateSlots
          .map((s, i) => `${i + 1}. ${formatDate(s.date)} at ${formatTime(s.time)}`)
          .join(', or ')
        response = `That time isn't available. Would you prefer ${slots}?`
      }
      break

    case DialogState.CANCEL_CONFIRM_DETAILS:
      if (context.originalBooking) {
        const { topic, date, time } = context.originalBooking
        response = `I found your booking for ${topic} on ${formatDate(date)} at ${formatTime(time)}. Are you sure you want to cancel this appointment?`
      }
      break

    case DialogState.ERROR:
      if (context.error) {
        response = `I'm sorry, there was a problem: ${context.error}. Would you like to try again?`
      }
      break
  }

  return response
}

/**
 * Format date for speech (YYYY-MM-DD to natural format)
 */
function formatDate(dateStr: string): string {
  if (!dateStr) return 'the selected date'
  
  try {
    const [year, month, day] = dateStr.split('-').map(Number)
    const date = new Date(year, month - 1, day)
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    
    return `${days[date.getDay()]}, ${months[date.getMonth()]} ${day}`
  } catch {
    return dateStr
  }
}

/**
 * Format time for speech (HH:mm to natural format)
 */
function formatTime(timeStr: string): string {
  if (!timeStr) return 'the selected time'
  
  try {
    const [hours, minutes] = timeStr.split(':').map(Number)
    const period = hours >= 12 ? 'PM' : 'AM'
    const hour12 = hours % 12 || 12
    
    if (minutes === 0) {
      return `${hour12} ${period}`
    }
    return `${hour12}:${minutes.toString().padStart(2, '0')} ${period}`
  } catch {
    return timeStr
  }
}

/**
 * Get a reprompt message when user input is unclear
 */
export function getRepromptMessage(state: DialogState): string {
  const reprompts: Partial<Record<DialogState, string>> = {
    [DialogState.ASK_INTENT]: 
      "I didn't quite catch that. Would you like to book a new appointment, reschedule an existing one, or cancel?",
    
    [DialogState.BOOKING_ASK_TOPIC]: 
      "I'm not sure which topic you meant. Could you choose from: KYC and onboarding, SIP and mandates, statements and tax documents, withdrawals and timelines, or account changes and nominees?",
    
    [DialogState.BOOKING_ASK_DATETIME]: 
      "I couldn't understand the date and time. Could you say something like 'tomorrow at 10 AM' or 'next Monday at 2 PM'?",
    
    [DialogState.BOOKING_ASK_EMAIL]: 
      "I didn't catch your email address. Could you please repeat it?",
    
    [DialogState.RESCHEDULE_ASK_CODE]: 
      "I didn't catch the booking code. It should be two letters, a dash, and four numbers, like KY-1234.",
    
    [DialogState.CANCEL_ASK_CODE]: 
      "I didn't catch the booking code. Could you please repeat it? It should be something like KY-1234.",
    
    [DialogState.BOOKING_CONFIRM_DETAILS]: 
      "I need you to confirm the details. Is everything correct? Just say yes or no.",
    
    [DialogState.CANCEL_CONFIRM_DETAILS]: 
      "I need you to confirm the cancellation. Are you sure you want to cancel? Just say yes or no.",
  }

  return reprompts[state] || "I'm sorry, I didn't understand that. Could you please try again?"
}

/**
 * Get an error message for specific error types
 */
export function getErrorMessage(errorType: 'booking_not_found' | 'slot_unavailable' | 'invalid_datetime' | 'general'): string {
  const errors: Record<string, string> = {
    booking_not_found: "I couldn't find a booking with that code. Could you double-check and try again?",
    slot_unavailable: "I'm sorry, that time slot is no longer available. Would you like to try a different time?",
    invalid_datetime: "That time is outside our business hours. We're available Monday through Friday, 9 AM to 6 PM. Could you choose another time?",
    general: "I'm sorry, something went wrong. Let's try again.",
  }

  return errors[errorType] || errors.general
}

