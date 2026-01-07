/**
 * Function Call Types and Schemas
 * Defines the structure for OpenAI-style function calling with Groq
 */

import { DialogState } from './dialog'

/**
 * Enum of all available function names
 */
export enum FunctionName {
  // Intent classification
  CLASSIFY_INTENT = 'classify_intent',
  
  // Entity extraction
  EXTRACT_TOPIC = 'extract_topic',
  EXTRACT_DATETIME = 'extract_datetime',
  EXTRACT_EMAIL = 'extract_email',
  EXTRACT_BOOKING_CODE = 'extract_booking_code',
  
  // User confirmations
  CONFIRM_BOOKING = 'confirm_booking',
  CONFIRM_RESCHEDULE = 'confirm_reschedule',
  CONFIRM_CANCELLATION = 'confirm_cancellation',
  
  // Slot management
  SELECT_ALTERNATE_SLOT = 'select_alternate_slot',
  JOIN_WAITLIST = 'join_waitlist',
  
  // Flow control
  DECLINE_AND_END = 'decline_and_end',
  REQUEST_CHANGE = 'request_change',
  
  // Response only (no function call needed)
  RESPOND_NATURALLY = 'respond_naturally',
}

/**
 * User intent types
 */
export type IntentType = 'BOOK' | 'RESCHEDULE' | 'CANCEL' | 'OTHER'

/**
 * Available booking topics
 */
export type BookingTopicType = 
  | 'KYC/Onboarding'
  | 'SIP/Mandates'
  | 'Statements/Tax Docs'
  | 'Withdrawals & Timelines'
  | 'Account Changes/Nominee'

/**
 * Change type for reschedule
 */
export type ChangeType = 'topic' | 'datetime'

/**
 * Function call result from LLM
 */
export interface FunctionCall {
  name: FunctionName
  arguments: Record<string, unknown>
}

/**
 * Specific function call argument types
 */
export interface ClassifyIntentArgs {
  intent: IntentType
}

export interface ExtractTopicArgs {
  topic: BookingTopicType
}

export interface ExtractDateTimeArgs {
  date: string  // YYYY-MM-DD format
  time: string  // HH:mm format (24-hour)
}

export interface ExtractEmailArgs {
  email: string
}

export interface ExtractBookingCodeArgs {
  bookingCode: string  // XX-YYYY format
}

export interface SelectAlternateSlotArgs {
  slotIndex: number  // 0-based index of selected slot
}

export interface RequestChangeArgs {
  changeType: ChangeType
}

export interface ConfirmBookingArgs {
  confirmed: boolean
}

export interface ConfirmRescheduleArgs {
  confirmed: boolean
}

export interface ConfirmCancellationArgs {
  confirmed: boolean
}

/**
 * OpenAI-compatible function definition schema
 */
export interface FunctionDefinition {
  name: string
  description: string
  parameters: {
    type: 'object'
    properties: Record<string, {
      type: string
      description?: string
      enum?: string[]
    }>
    required: string[]
  }
}

/**
 * All function definitions for the booking agent
 */
export const FUNCTION_DEFINITIONS: Record<FunctionName, FunctionDefinition> = {
  [FunctionName.CLASSIFY_INTENT]: {
    name: FunctionName.CLASSIFY_INTENT,
    description: 'Classify the user intent from their message. Use this when the user indicates what they want to do.',
    parameters: {
      type: 'object',
      properties: {
        intent: {
          type: 'string',
          description: 'The classified intent',
          enum: ['BOOK', 'RESCHEDULE', 'CANCEL', 'OTHER']
        }
      },
      required: ['intent']
    }
  },

  [FunctionName.EXTRACT_TOPIC]: {
    name: FunctionName.EXTRACT_TOPIC,
    description: 'Extract the booking topic from user input. Use this when the user mentions what they want to discuss.',
    parameters: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'The booking topic',
          enum: [
            'KYC/Onboarding',
            'SIP/Mandates',
            'Statements/Tax Docs',
            'Withdrawals & Timelines',
            'Account Changes/Nominee'
          ]
        }
      },
      required: ['topic']
    }
  },

  [FunctionName.EXTRACT_DATETIME]: {
    name: FunctionName.EXTRACT_DATETIME,
    description: 'Extract date and time from user input. Use this when the user mentions when they want the appointment.',
    parameters: {
      type: 'object',
      properties: {
        date: {
          type: 'string',
          description: 'The date in YYYY-MM-DD format'
        },
        time: {
          type: 'string',
          description: 'The time in HH:mm format (24-hour)'
        }
      },
      required: ['date', 'time']
    }
  },

  [FunctionName.EXTRACT_EMAIL]: {
    name: FunctionName.EXTRACT_EMAIL,
    description: 'Extract email address from user input.',
    parameters: {
      type: 'object',
      properties: {
        email: {
          type: 'string',
          description: 'The email address'
        }
      },
      required: ['email']
    }
  },

  [FunctionName.EXTRACT_BOOKING_CODE]: {
    name: FunctionName.EXTRACT_BOOKING_CODE,
    description: 'Extract booking code from user input. Booking codes are in XX-YYYY format.',
    parameters: {
      type: 'object',
      properties: {
        bookingCode: {
          type: 'string',
          description: 'The booking code in XX-YYYY format'
        }
      },
      required: ['bookingCode']
    }
  },

  [FunctionName.CONFIRM_BOOKING]: {
    name: FunctionName.CONFIRM_BOOKING,
    description: 'User confirms or declines the booking details.',
    parameters: {
      type: 'object',
      properties: {
        confirmed: {
          type: 'boolean',
          description: 'Whether the user confirmed the booking'
        }
      },
      required: ['confirmed']
    }
  },

  [FunctionName.CONFIRM_RESCHEDULE]: {
    name: FunctionName.CONFIRM_RESCHEDULE,
    description: 'User confirms or declines the reschedule.',
    parameters: {
      type: 'object',
      properties: {
        confirmed: {
          type: 'boolean',
          description: 'Whether the user confirmed the reschedule'
        }
      },
      required: ['confirmed']
    }
  },

  [FunctionName.CONFIRM_CANCELLATION]: {
    name: FunctionName.CONFIRM_CANCELLATION,
    description: 'User confirms or declines the cancellation.',
    parameters: {
      type: 'object',
      properties: {
        confirmed: {
          type: 'boolean',
          description: 'Whether the user confirmed the cancellation'
        }
      },
      required: ['confirmed']
    }
  },

  [FunctionName.SELECT_ALTERNATE_SLOT]: {
    name: FunctionName.SELECT_ALTERNATE_SLOT,
    description: 'User selects one of the offered alternate time slots.',
    parameters: {
      type: 'object',
      properties: {
        slotIndex: {
          type: 'number',
          description: 'The index of the selected slot (0 for first, 1 for second)'
        }
      },
      required: ['slotIndex']
    }
  },

  [FunctionName.JOIN_WAITLIST]: {
    name: FunctionName.JOIN_WAITLIST,
    description: 'User wants to join the waitlist for their preferred slot.',
    parameters: {
      type: 'object',
      properties: {},
      required: []
    }
  },

  [FunctionName.DECLINE_AND_END]: {
    name: FunctionName.DECLINE_AND_END,
    description: 'User declines all options and wants to end the conversation.',
    parameters: {
      type: 'object',
      properties: {},
      required: []
    }
  },

  [FunctionName.REQUEST_CHANGE]: {
    name: FunctionName.REQUEST_CHANGE,
    description: 'User wants to change something about their booking (topic or date/time).',
    parameters: {
      type: 'object',
      properties: {
        changeType: {
          type: 'string',
          description: 'What the user wants to change',
          enum: ['topic', 'datetime']
        }
      },
      required: ['changeType']
    }
  },

  [FunctionName.RESPOND_NATURALLY]: {
    name: FunctionName.RESPOND_NATURALLY,
    description: 'Generate a natural response without extracting specific information.',
    parameters: {
      type: 'object',
      properties: {},
      required: []
    }
  }
}

/**
 * Get allowed functions for a specific dialog state
 */
export function getFunctionsForState(state: DialogState): FunctionDefinition[] {
  const stateToFunctions: Record<DialogState, FunctionName[]> = {
    [DialogState.GREETING]: [],
    [DialogState.ASK_INTENT]: [FunctionName.CLASSIFY_INTENT],
    
    // Booking flow
    [DialogState.BOOKING_ASK_TOPIC]: [FunctionName.EXTRACT_TOPIC],
    [DialogState.BOOKING_ASK_DATETIME]: [FunctionName.EXTRACT_DATETIME],
    [DialogState.BOOKING_CHECK_AVAILABILITY]: [],
    [DialogState.BOOKING_OFFER_ALTERNATES]: [
      FunctionName.SELECT_ALTERNATE_SLOT,
      FunctionName.JOIN_WAITLIST,
      FunctionName.DECLINE_AND_END
    ],
    [DialogState.BOOKING_OFFER_WAITLIST]: [
      FunctionName.JOIN_WAITLIST,
      FunctionName.DECLINE_AND_END
    ],
    [DialogState.BOOKING_CONFIRM_DETAILS]: [
      FunctionName.CONFIRM_BOOKING,
      FunctionName.REQUEST_CHANGE
    ],
    [DialogState.BOOKING_ASK_EMAIL]: [FunctionName.EXTRACT_EMAIL],
    [DialogState.BOOKING_GENERATE_CODE]: [],
    [DialogState.BOOKING_CONFIRM]: [],
    
    // Reschedule flow
    [DialogState.RESCHEDULE_ASK_CODE]: [FunctionName.EXTRACT_BOOKING_CODE],
    [DialogState.RESCHEDULE_CONFIRM_DETAILS]: [FunctionName.REQUEST_CHANGE],
    [DialogState.RESCHEDULE_ASK_CHANGE_TYPE]: [FunctionName.REQUEST_CHANGE],
    [DialogState.RESCHEDULE_ASK_NEW_TOPIC]: [FunctionName.EXTRACT_TOPIC],
    [DialogState.RESCHEDULE_ASK_NEW_DATETIME]: [FunctionName.EXTRACT_DATETIME],
    [DialogState.RESCHEDULE_CHECK_AVAILABILITY]: [],
    [DialogState.RESCHEDULE_OFFER_ALTERNATES]: [
      FunctionName.SELECT_ALTERNATE_SLOT,
      FunctionName.JOIN_WAITLIST,
      FunctionName.DECLINE_AND_END
    ],
    [DialogState.RESCHEDULE_OFFER_WAITLIST]: [
      FunctionName.JOIN_WAITLIST,
      FunctionName.DECLINE_AND_END
    ],
    [DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL]: [
      FunctionName.CONFIRM_RESCHEDULE,
      FunctionName.REQUEST_CHANGE
    ],
    [DialogState.RESCHEDULE_CONFIRM]: [],
    
    // Cancel flow
    [DialogState.CANCEL_ASK_CODE]: [FunctionName.EXTRACT_BOOKING_CODE],
    [DialogState.CANCEL_CONFIRM_DETAILS]: [FunctionName.CONFIRM_CANCELLATION],
    [DialogState.CANCEL_FINAL_CONFIRM]: [],
    
    // Terminal states
    [DialogState.END]: [],
    [DialogState.ERROR]: [FunctionName.CLASSIFY_INTENT],
  }

  const functionNames = stateToFunctions[state] || []
  return functionNames.map(name => FUNCTION_DEFINITIONS[name])
}

/**
 * LLM response structure with potential function call
 */
export interface LLMResponse {
  content: string | null
  functionCall: FunctionCall | null
}

/**
 * Result of processing user input
 */
export interface ProcessResult {
  response: string
  functionCall: FunctionCall | null
}

