import { DialogManager } from './dialogManager'
import {
  DialogState,
  UserIntent,
  RescheduleChangeType,
  SlotAvailability,
} from '../types/dialog'

describe('DialogManager', () => {
  let dialogManager: DialogManager

  beforeEach(() => {
    dialogManager = new DialogManager()
  })

  describe('Initialization', () => {
    it('should initialize with GREETING state', () => {
      expect(dialogManager.getCurrentState()).toBe(DialogState.GREETING)
    })

    it('should have empty context initially', () => {
      const context = dialogManager.getContext()
      expect(context.currentState).toBe(DialogState.GREETING)
      expect(context.intent).toBeUndefined()
      expect(context.topic).toBeUndefined()
    })
  })

  describe('State Transitions - Booking Flow', () => {
    it('should transition from GREETING to ASK_INTENT', () => {
      dialogManager.transitionTo(DialogState.ASK_INTENT)
      expect(dialogManager.getCurrentState()).toBe(DialogState.ASK_INTENT)
    })

    it('should transition from ASK_INTENT to BOOKING_ASK_TOPIC when intent is BOOK', () => {
      dialogManager.transitionTo(DialogState.ASK_INTENT)
      dialogManager.setIntent(UserIntent.BOOK)
      dialogManager.transitionTo(DialogState.BOOKING_ASK_TOPIC)
      expect(dialogManager.getCurrentState()).toBe(DialogState.BOOKING_ASK_TOPIC)
    })

    it('should complete booking flow transitions', () => {
      // GREETING -> ASK_INTENT
      dialogManager.transitionTo(DialogState.ASK_INTENT)
      expect(dialogManager.getCurrentState()).toBe(DialogState.ASK_INTENT)

      // ASK_INTENT -> BOOKING_ASK_TOPIC
      dialogManager.setIntent(UserIntent.BOOK)
      dialogManager.transitionTo(DialogState.BOOKING_ASK_TOPIC)
      expect(dialogManager.getCurrentState()).toBe(DialogState.BOOKING_ASK_TOPIC)

      // BOOKING_ASK_TOPIC -> BOOKING_ASK_DATETIME
      dialogManager.setTopic('KYC/Onboarding')
      dialogManager.transitionTo(DialogState.BOOKING_ASK_DATETIME)
      expect(dialogManager.getCurrentState()).toBe(
        DialogState.BOOKING_ASK_DATETIME
      )

      // BOOKING_ASK_DATETIME -> BOOKING_CHECK_AVAILABILITY
      dialogManager.setDateTime('2024-01-15', '14:00')
      dialogManager.transitionTo(DialogState.BOOKING_CHECK_AVAILABILITY)
      expect(dialogManager.getCurrentState()).toBe(
        DialogState.BOOKING_CHECK_AVAILABILITY
      )

      // BOOKING_CHECK_AVAILABILITY -> BOOKING_ASK_EMAIL (if available)
      dialogManager.setAvailabilityResult(SlotAvailability.AVAILABLE)
      dialogManager.transitionTo(DialogState.BOOKING_ASK_EMAIL)
      expect(dialogManager.getCurrentState()).toBe(DialogState.BOOKING_ASK_EMAIL)

      // BOOKING_ASK_EMAIL -> BOOKING_CONFIRM
      dialogManager.setUserEmail('user@example.com')
      dialogManager.transitionTo(DialogState.BOOKING_CONFIRM)
      expect(dialogManager.getCurrentState()).toBe(DialogState.BOOKING_CONFIRM)

      // BOOKING_CONFIRM -> END
      dialogManager.transitionTo(DialogState.END)
      expect(dialogManager.getCurrentState()).toBe(DialogState.END)
    })

    it('should handle alternate slots flow', () => {
      dialogManager.transitionTo(DialogState.ASK_INTENT)
      dialogManager.setIntent(UserIntent.BOOK)
      dialogManager.transitionTo(DialogState.BOOKING_ASK_TOPIC)
      dialogManager.setTopic('SIP/Mandates')
      dialogManager.transitionTo(DialogState.BOOKING_ASK_DATETIME)
      dialogManager.setDateTime('2024-01-15', '14:00')
      dialogManager.transitionTo(DialogState.BOOKING_CHECK_AVAILABILITY)

      // Set availability as unavailable with alternates
      dialogManager.setAvailabilityResult(SlotAvailability.ALTERNATES_OFFERED, [
        { date: '2024-01-15', time: '15:00' },
        { date: '2024-01-15', time: '16:00' },
      ])
      dialogManager.transitionTo(DialogState.BOOKING_OFFER_ALTERNATES)
      expect(dialogManager.getCurrentState()).toBe(
        DialogState.BOOKING_OFFER_ALTERNATES
      )

      const context = dialogManager.getContext()
      expect(context.alternateSlots).toHaveLength(2)
    })

    it('should handle waitlist flow', () => {
      dialogManager.transitionTo(DialogState.ASK_INTENT)
      dialogManager.setIntent(UserIntent.BOOK)
      dialogManager.transitionTo(DialogState.BOOKING_ASK_TOPIC)
      dialogManager.setTopic('Statements/Tax Docs')
      dialogManager.transitionTo(DialogState.BOOKING_ASK_DATETIME)
      dialogManager.setDateTime('2024-01-15', '14:00')
      dialogManager.transitionTo(DialogState.BOOKING_CHECK_AVAILABILITY)

      dialogManager.setAvailabilityResult(SlotAvailability.UNAVAILABLE)
      dialogManager.transitionTo(DialogState.BOOKING_OFFER_ALTERNATES)
      dialogManager.transitionTo(DialogState.BOOKING_OFFER_WAITLIST)
      expect(dialogManager.getCurrentState()).toBe(
        DialogState.BOOKING_OFFER_WAITLIST
      )

      dialogManager.setWaitlistPosition(1)
      const context = dialogManager.getContext()
      expect(context.waitlistPosition).toBe(1)
    })
  })

  describe('State Transitions - Reschedule Flow', () => {
    it('should complete reschedule flow for topic change', () => {
      dialogManager.transitionTo(DialogState.ASK_INTENT)
      dialogManager.setIntent(UserIntent.RESCHEDULE)
      dialogManager.transitionTo(DialogState.RESCHEDULE_ASK_CODE)
      expect(dialogManager.getCurrentState()).toBe(DialogState.RESCHEDULE_ASK_CODE)

      dialogManager.setBookingCode('KY-1234')
      dialogManager.setOriginalBooking({
        bookingCode: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
      })
      dialogManager.transitionTo(DialogState.RESCHEDULE_CONFIRM_DETAILS)
      expect(dialogManager.getCurrentState()).toBe(
        DialogState.RESCHEDULE_CONFIRM_DETAILS
      )

      dialogManager.transitionTo(DialogState.RESCHEDULE_ASK_CHANGE_TYPE)
      dialogManager.setRescheduleChangeType(RescheduleChangeType.TOPIC)
      dialogManager.transitionTo(DialogState.RESCHEDULE_ASK_NEW_TOPIC)
      expect(dialogManager.getCurrentState()).toBe(
        DialogState.RESCHEDULE_ASK_NEW_TOPIC
      )

      dialogManager.setTopic('SIP/Mandates')
      dialogManager.transitionTo(DialogState.RESCHEDULE_CONFIRM)
      expect(dialogManager.getCurrentState()).toBe(DialogState.RESCHEDULE_CONFIRM)
    })

    it('should complete reschedule flow for date/time change', () => {
      dialogManager.transitionTo(DialogState.ASK_INTENT)
      dialogManager.setIntent(UserIntent.RESCHEDULE)
      dialogManager.transitionTo(DialogState.RESCHEDULE_ASK_CODE)
      dialogManager.setBookingCode('SI-5678')
      dialogManager.setOriginalBooking({
        bookingCode: 'SI-5678',
        topic: 'SIP/Mandates',
        date: '2024-01-15',
        time: '14:00',
      })
      dialogManager.transitionTo(DialogState.RESCHEDULE_CONFIRM_DETAILS)
      dialogManager.transitionTo(DialogState.RESCHEDULE_ASK_CHANGE_TYPE)
      dialogManager.setRescheduleChangeType(RescheduleChangeType.DATETIME)
      dialogManager.transitionTo(DialogState.RESCHEDULE_ASK_NEW_DATETIME)
      expect(dialogManager.getCurrentState()).toBe(
        DialogState.RESCHEDULE_ASK_NEW_DATETIME
      )

      dialogManager.setDateTime('2024-01-20', '15:00')
      dialogManager.transitionTo(DialogState.RESCHEDULE_CHECK_AVAILABILITY)
      expect(dialogManager.getCurrentState()).toBe(
        DialogState.RESCHEDULE_CHECK_AVAILABILITY
      )

      dialogManager.setAvailabilityResult(SlotAvailability.AVAILABLE)
      dialogManager.transitionTo(DialogState.RESCHEDULE_CONFIRM)
      expect(dialogManager.getCurrentState()).toBe(DialogState.RESCHEDULE_CONFIRM)
    })
  })

  describe('State Transitions - Cancel Flow', () => {
    it('should complete cancel flow', () => {
      dialogManager.transitionTo(DialogState.ASK_INTENT)
      dialogManager.setIntent(UserIntent.CANCEL)
      dialogManager.transitionTo(DialogState.CANCEL_ASK_CODE)
      expect(dialogManager.getCurrentState()).toBe(DialogState.CANCEL_ASK_CODE)

      dialogManager.setBookingCode('ST-9012')
      dialogManager.setOriginalBooking({
        bookingCode: 'ST-9012',
        topic: 'Statements/Tax Docs',
        date: '2024-01-15',
        time: '14:00',
      })
      dialogManager.transitionTo(DialogState.CANCEL_CONFIRM_DETAILS)
      expect(dialogManager.getCurrentState()).toBe(
        DialogState.CANCEL_CONFIRM_DETAILS
      )

      dialogManager.transitionTo(DialogState.CANCEL_FINAL_CONFIRM)
      expect(dialogManager.getCurrentState()).toBe(DialogState.CANCEL_FINAL_CONFIRM)

      dialogManager.transitionTo(DialogState.END)
      expect(dialogManager.getCurrentState()).toBe(DialogState.END)
    })
  })

  describe('Invalid Transitions', () => {
    it('should handle invalid transitions by setting ERROR state', () => {
      dialogManager.transitionTo(DialogState.GREETING)
      // Try invalid transition: GREETING -> BOOKING_ASK_TOPIC (should go through ASK_INTENT first)
      dialogManager.transitionTo(DialogState.BOOKING_ASK_TOPIC)
      expect(dialogManager.getCurrentState()).toBe(DialogState.ERROR)
      expect(dialogManager.getContext().error).toContain('Invalid state transition')
    })

    it('should allow recovery from ERROR state', () => {
      dialogManager.transitionTo(DialogState.ERROR)
      dialogManager.transitionTo(DialogState.GREETING)
      expect(dialogManager.getCurrentState()).toBe(DialogState.GREETING)
    })
  })

  describe('Context Management', () => {
    it('should store and retrieve booking information', () => {
      dialogManager.setTopic('KYC/Onboarding')
      dialogManager.setDateTime('2024-01-15', '14:00')
      dialogManager.setUserEmail('user@example.com')
      dialogManager.setBookingCode('KY-1234')

      const context = dialogManager.getContext()
      expect(context.topic).toBe('KYC/Onboarding')
      expect(context.dateTime).toEqual({ date: '2024-01-15', time: '14:00' })
      expect(context.userEmail).toBe('user@example.com')
      expect(context.bookingCode).toBe('KY-1234')
    })

    it('should store original booking for reschedule', () => {
      dialogManager.setOriginalBooking({
        bookingCode: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
      })

      const context = dialogManager.getContext()
      expect(context.originalBooking).toEqual({
        bookingCode: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
      })
    })
  })

  describe('Timeout Handling', () => {
    it('should track last user input timestamp', () => {
      const beforeInput = new Date()
      dialogManager.handleUserInput('test input')
      const context = dialogManager.getContext()
      expect(context.lastUserInput).toBeDefined()
      if (context.lastUserInput) {
        expect(context.lastUserInput.getTime()).toBeGreaterThanOrEqual(
          beforeInput.getTime()
        )
      }
    })

    it('should reset timeout count on user input', () => {
      dialogManager.handleUserInput('test')
      const context1 = dialogManager.getContext()
      expect(context1.timeoutCount).toBe(0)

      // Simulate timeout
      const originalDate = dialogManager.getContext().lastUserInput
      if (originalDate) {
        // Manually set lastUserInput to past
        ;(dialogManager as any).context.lastUserInput = new Date(
          Date.now() - 6000
        )
        const hasTimedOut = dialogManager.checkTimeout()
        expect(hasTimedOut).toBe(true)

        // Input should reset timeout
        dialogManager.handleUserInput('new input')
        const context2 = dialogManager.getContext()
        expect(context2.timeoutCount).toBe(0)
      }
    })
  })

  describe('Reset Functionality', () => {
    it('should reset to initial state', () => {
      dialogManager.transitionTo(DialogState.BOOKING_ASK_TOPIC)
      dialogManager.setTopic('KYC/Onboarding')
      dialogManager.setIntent(UserIntent.BOOK)

      dialogManager.reset()

      expect(dialogManager.getCurrentState()).toBe(DialogState.GREETING)
      const context = dialogManager.getContext()
      expect(context.topic).toBeUndefined()
      expect(context.intent).toBeUndefined()
    })
  })

  describe('getNextState', () => {
    it('should return correct next state for GREETING', () => {
      expect(dialogManager.getNextState()).toBe(DialogState.ASK_INTENT)
    })

    it('should return correct next state for ASK_INTENT with BOOK intent', () => {
      dialogManager.transitionTo(DialogState.ASK_INTENT)
      dialogManager.setIntent(UserIntent.BOOK)
      expect(dialogManager.getNextState()).toBe(DialogState.BOOKING_ASK_TOPIC)
    })

    it('should return correct next state for ASK_INTENT with RESCHEDULE intent', () => {
      dialogManager.transitionTo(DialogState.ASK_INTENT)
      dialogManager.setIntent(UserIntent.RESCHEDULE)
      expect(dialogManager.getNextState()).toBe(DialogState.RESCHEDULE_ASK_CODE)
    })

    it('should return correct next state for ASK_INTENT with CANCEL intent', () => {
      dialogManager.transitionTo(DialogState.ASK_INTENT)
      dialogManager.setIntent(UserIntent.CANCEL)
      expect(dialogManager.getNextState()).toBe(DialogState.CANCEL_ASK_CODE)
    })
  })
})


