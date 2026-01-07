import {
  DialogState,
  UserIntent,
  RescheduleChangeType,
  SlotAvailability,
} from '../types/dialog'
import { ConversationContext, BookingTopic } from '../types/booking'

/**
 * Dialog Manager
 * Manages conversation state machine and context for the booking agent
 */
export class DialogManager {
  private context: ConversationContext
  private readonly TIMEOUT_MS = 5000 // 5 seconds
  private timeoutTimer?: NodeJS.Timeout

  constructor() {
    this.context = {
      currentState: DialogState.GREETING,
      timeoutCount: 0,
    }
  }

  /**
   * Get current dialog state
   */
  getCurrentState(): DialogState {
    return this.context.currentState
  }

  /**
   * Get conversation context
   */
  getContext(): ConversationContext {
    return { ...this.context }
  }

  /**
   * Transition to a new state
   */
  transitionTo(newState: DialogState): void {
    // Validate transition
    if (!this.isValidTransition(this.context.currentState, newState)) {
      console.warn(
        `Invalid transition from ${this.context.currentState} to ${newState}`
      )
      this.context.currentState = DialogState.ERROR
      this.context.error = `Invalid state transition: ${this.context.currentState} -> ${newState}`
      return
    }

    this.context.currentState = newState
    this.resetTimeout()
  }

  /**
   * Handle user input and update context
   */
  handleUserInput(input: string): void {
    this.context.lastUserInput = new Date()
    this.context.timeoutCount = 0
    this.resetTimeout()
  }

  /**
   * Set user intent
   */
  setIntent(intent: UserIntent): void {
    this.context.intent = intent
  }

  /**
   * Set booking topic
   */
  setTopic(topic: string): void {
    this.context.topic = topic
  }

  /**
   * Set date and time
   */
  setDateTime(date: string, time: string): void {
    this.context.dateTime = { date, time }
  }

  /**
   * Set booking code
   */
  setBookingCode(bookingCode: string): void {
    this.context.bookingCode = bookingCode
  }

  /**
   * Set user email
   */
  setUserEmail(email: string): void {
    this.context.userEmail = email
  }

  /**
   * Set original booking details (for reschedule)
   */
  setOriginalBooking(booking: {
    bookingCode: string
    topic: string
    date: string
    time: string
  }): void {
    this.context.originalBooking = booking
  }

  /**
   * Set reschedule change type
   */
  setRescheduleChangeType(changeType: RescheduleChangeType): void {
    this.context.rescheduleChangeType = changeType
  }

  /**
   * Set availability result
   */
  setAvailabilityResult(
    result: SlotAvailability,
    alternateSlots?: Array<{ date: string; time: string }>
  ): void {
    this.context.availabilityResult = result
    if (alternateSlots) {
      this.context.alternateSlots = alternateSlots
    }
  }

  /**
   * Set waitlist position
   */
  setWaitlistPosition(position: number): void {
    this.context.waitlistPosition = position
  }

  /**
   * Set error
   */
  setError(error: string): void {
    this.context.error = error
    this.context.currentState = DialogState.ERROR
  }

  /**
   * Check if timeout has occurred
   */
  checkTimeout(): boolean {
    if (!this.context.lastUserInput) {
      return false
    }

    const timeSinceLastInput =
      Date.now() - this.context.lastUserInput.getTime()

    if (timeSinceLastInput >= this.TIMEOUT_MS) {
      this.context.timeoutCount = (this.context.timeoutCount || 0) + 1
      return true
    }

    return false
  }

  /**
   * Reset timeout tracking
   */
  private resetTimeout(): void {
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer)
    }
    this.context.lastUserInput = new Date()
  }

  /**
   * Reset dialog manager to initial state
   */
  reset(): void {
    this.context = {
      currentState: DialogState.GREETING,
      timeoutCount: 0,
    }
    this.resetTimeout()
  }

  /**
   * Check if transition is valid
   */
  private isValidTransition(from: DialogState, to: DialogState): boolean {
    // Define valid transitions
    const validTransitions: Record<DialogState, DialogState[]> = {
      // GREETING can transition to ASK_INTENT or directly to booking/reschedule/cancel flows
      // when the user's intent is clear from the first message
      [DialogState.GREETING]: [
        DialogState.ASK_INTENT,
        DialogState.BOOKING_ASK_TOPIC,
        DialogState.RESCHEDULE_ASK_CODE,
        DialogState.CANCEL_ASK_CODE,
      ],
      [DialogState.ASK_INTENT]: [
        DialogState.BOOKING_ASK_TOPIC,
        DialogState.RESCHEDULE_ASK_CODE,
        DialogState.CANCEL_ASK_CODE,
        DialogState.END,
      ],

      // Booking flow - more flexible transitions for voice agent
      [DialogState.BOOKING_ASK_TOPIC]: [
        DialogState.BOOKING_ASK_DATETIME,
        DialogState.BOOKING_ASK_EMAIL, // Allow skipping datetime if already provided
      ],
      [DialogState.BOOKING_ASK_DATETIME]: [
        DialogState.BOOKING_CHECK_AVAILABILITY,
        DialogState.BOOKING_ASK_EMAIL, // Allow direct to email for simplified flow
        DialogState.BOOKING_CONFIRM_DETAILS,
      ],
      [DialogState.BOOKING_CHECK_AVAILABILITY]: [
        DialogState.BOOKING_CONFIRM_DETAILS,
        DialogState.BOOKING_OFFER_ALTERNATES,
        DialogState.BOOKING_OFFER_WAITLIST,
        DialogState.BOOKING_ASK_EMAIL,
      ],
      [DialogState.BOOKING_OFFER_ALTERNATES]: [
        DialogState.BOOKING_CONFIRM_DETAILS,
        DialogState.BOOKING_OFFER_WAITLIST,
        DialogState.BOOKING_ASK_EMAIL,
        DialogState.END,
      ],
      [DialogState.BOOKING_OFFER_WAITLIST]: [DialogState.END],
      [DialogState.BOOKING_CONFIRM_DETAILS]: [
        DialogState.BOOKING_ASK_EMAIL,
        DialogState.BOOKING_ASK_DATETIME, // If user wants to change date/time
        DialogState.BOOKING_ASK_TOPIC, // If user wants to change topic
        DialogState.END, // If user cancels
      ],
      [DialogState.BOOKING_ASK_EMAIL]: [
        DialogState.BOOKING_GENERATE_CODE,
        DialogState.BOOKING_CONFIRM,
        DialogState.END,
      ],
      [DialogState.BOOKING_GENERATE_CODE]: [DialogState.BOOKING_CONFIRM],
      [DialogState.BOOKING_CONFIRM]: [DialogState.END],

      // Reschedule flow
      [DialogState.RESCHEDULE_ASK_CODE]: [
        DialogState.RESCHEDULE_CONFIRM_DETAILS,
        DialogState.ERROR,
      ],
      [DialogState.RESCHEDULE_CONFIRM_DETAILS]: [
        DialogState.RESCHEDULE_ASK_CHANGE_TYPE,
        DialogState.END,
      ],
      [DialogState.RESCHEDULE_ASK_CHANGE_TYPE]: [
        DialogState.RESCHEDULE_ASK_NEW_TOPIC,
        DialogState.RESCHEDULE_ASK_NEW_DATETIME,
      ],
      [DialogState.RESCHEDULE_ASK_NEW_TOPIC]: [DialogState.RESCHEDULE_CONFIRM],
      [DialogState.RESCHEDULE_ASK_NEW_DATETIME]: [
        DialogState.RESCHEDULE_CHECK_AVAILABILITY,
      ],
      [DialogState.RESCHEDULE_CHECK_AVAILABILITY]: [
        DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL,
        DialogState.RESCHEDULE_OFFER_ALTERNATES,
        DialogState.RESCHEDULE_OFFER_WAITLIST,
      ],
      [DialogState.RESCHEDULE_OFFER_ALTERNATES]: [
        DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL,
        DialogState.RESCHEDULE_OFFER_WAITLIST,
        DialogState.END,
      ],
      [DialogState.RESCHEDULE_OFFER_WAITLIST]: [DialogState.END],
      [DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL]: [
        DialogState.RESCHEDULE_CONFIRM,
        DialogState.RESCHEDULE_ASK_CHANGE_TYPE, // If user wants to change again
        DialogState.END, // If user cancels
      ],
      [DialogState.RESCHEDULE_CONFIRM]: [DialogState.END],

      // Cancel flow
      [DialogState.CANCEL_ASK_CODE]: [
        DialogState.CANCEL_CONFIRM_DETAILS,
        DialogState.ERROR,
      ],
      [DialogState.CANCEL_CONFIRM_DETAILS]: [
        DialogState.CANCEL_FINAL_CONFIRM,
        DialogState.END, // If user doesn't want to cancel
      ],
      [DialogState.CANCEL_FINAL_CONFIRM]: [DialogState.END],

      // Terminal states
      [DialogState.END]: [],
      [DialogState.ERROR]: [DialogState.GREETING, DialogState.END],
    }

    return validTransitions[from]?.includes(to) ?? false
  }

  /**
   * Get next state based on current state and context
   * This is a helper method for determining the next state in the flow
   */
  getNextState(): DialogState | null {
    const current = this.context.currentState

    switch (current) {
      case DialogState.GREETING:
        return DialogState.ASK_INTENT

      case DialogState.ASK_INTENT:
        switch (this.context.intent) {
          case UserIntent.BOOK:
            return DialogState.BOOKING_ASK_TOPIC
          case UserIntent.RESCHEDULE:
            return DialogState.RESCHEDULE_ASK_CODE
          case UserIntent.CANCEL:
            return DialogState.CANCEL_ASK_CODE
          default:
            return null
        }

      case DialogState.BOOKING_CHECK_AVAILABILITY:
        switch (this.context.availabilityResult) {
          case SlotAvailability.AVAILABLE:
            return DialogState.BOOKING_CONFIRM_DETAILS
          case SlotAvailability.UNAVAILABLE:
            return DialogState.BOOKING_OFFER_ALTERNATES
          case SlotAvailability.ALTERNATES_OFFERED:
            return DialogState.BOOKING_OFFER_ALTERNATES
          default:
            return null
        }

      case DialogState.RESCHEDULE_ASK_CHANGE_TYPE:
        switch (this.context.rescheduleChangeType) {
          case RescheduleChangeType.TOPIC:
            return DialogState.RESCHEDULE_ASK_NEW_TOPIC
          case RescheduleChangeType.DATETIME:
            return DialogState.RESCHEDULE_ASK_NEW_DATETIME
          default:
            return null
        }

      default:
        return null
    }
  }
}


