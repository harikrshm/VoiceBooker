import { DialogState, UserIntent, RescheduleChangeType, SlotAvailability } from './dialog'

/**
 * Conversation Context
 * Stores all collected information during a conversation session
 */
export interface ConversationContext {
  // Current state
  currentState: DialogState
  
  // User intent
  intent?: UserIntent
  
  // Booking information
  topic?: string
  dateTime?: {
    date: string // ISO date string (YYYY-MM-DD)
    time: string // HH:mm format
  }
  bookingCode?: string
  userEmail?: string
  
  // Reschedule information
  rescheduleChangeType?: RescheduleChangeType
  originalBooking?: {
    bookingCode: string
    topic: string
    date: string
    time: string
  }
  
  // Availability information
  availabilityResult?: SlotAvailability
  alternateSlots?: Array<{
    date: string
    time: string
  }>
  
  // Waitlist information
  waitlistPosition?: number
  
  // Error information
  error?: string
  
  // Timestamp tracking for timeout
  lastUserInput?: Date
  timeoutCount?: number
}

/**
 * Booking Topic Types
 */
export enum BookingTopic {
  KYC_ONBOARDING = 'KYC/Onboarding',
  SIP_MANDATES = 'SIP/Mandates',
  STATEMENTS_TAX_DOCS = 'Statements/Tax Docs',
  WITHDRAWALS_TIMELINES = 'Withdrawals & Timelines',
  ACCOUNT_CHANGES_NOMINEE = 'Account Changes/Nominee',
}

/**
 * Booking Status
 */
export enum BookingStatus {
  ACTIVE = 'active',
  CANCELLED = 'cancelled',
}

/**
 * User Response Type
 */
export interface UserResponse {
  text: string
  timestamp: Date
}

/**
 * Agent Response Type
 */
export interface AgentResponse {
  text: string
  timestamp: Date
  state: DialogState
  requiresInput: boolean
}


