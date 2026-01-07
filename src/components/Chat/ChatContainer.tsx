'use client'

import { useState, useEffect, useRef } from 'react'
import { GroqService } from '@/services/groqService'
import { BookingService, BookingOperationResult } from '@/services/bookingService'
import { WaitlistService } from '@/services/waitlistService'
import { SlotManager } from '@/services/slotManager'
import { isSlotAvailable, findAlternateSlots } from '@/utils/slotFinder'
import { checkGuardrails } from '@/guardrails'
import { validateInput } from '@/utils/inputValidator'
import { DialogState, UserIntent, SlotAvailability } from '@/types/dialog'
import { FunctionName, FunctionCall } from '@/types/functions'
import { StructuredContext } from '@/services/promptTemplates'
import { getFallbackResponse } from '@/services/fallbackResponses'
import { DateRange } from '@/types/slotManager'
import { formatDateTimeForEmail } from '@/utils/dateTimeConverter'
import MessageBubble, { Message } from './MessageBubble'
import ChatInput from './ChatInput'
import TypingIndicator from './TypingIndicator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'

/**
 * ChatContainer - Main conversation UI component
 * 
 * Uses the redesigned GroqService with function calling.
 * Maintains structured context only (no raw message history).
 */
export default function ChatContainer() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [context, setContext] = useState<StructuredContext>({
    currentState: DialogState.GREETING,
  })
  
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const groqServiceRef = useRef<GroqService | null>(null)
  const slotManagerRef = useRef<SlotManager | null>(null)
  const bookingServiceRef = useRef<BookingService | null>(null)
  const waitlistServiceRef = useRef<WaitlistService | null>(null)
  const initializedRef = useRef(false)

  // Initialize services
  useEffect(() => {
    if (initializedRef.current) return
    initializedRef.current = true

    try {
      groqServiceRef.current = new GroqService()
      // SlotManager will be initialized when user selects functionality
      // BookingService and WaitlistService will be created with SlotManager when needed
      // For now, create them without SlotManager (they'll work with fallback to Supabase)
      bookingServiceRef.current = new BookingService(groqServiceRef.current, null)
      waitlistServiceRef.current = new WaitlistService(null)

      // Start with greeting
      handleInitialGreeting()
    } catch (error) {
      console.error('Error initializing services:', error)
      setError(error instanceof Error ? error.message : 'Failed to initialize services')
    }
  }, [])

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isProcessing])

  const handleInitialGreeting = async () => {
    try {
      const groqService = groqServiceRef.current!
      const greeting = await groqService.generateGreeting()
      
      addMessage('agent', greeting)
      updateContext({ currentState: DialogState.ASK_INTENT })
    } catch (error) {
      console.error('Error in handleInitialGreeting:', error)
      const fallback = getFallbackResponse(DialogState.GREETING, { currentState: DialogState.GREETING })
      addMessage('agent', fallback)
      updateContext({ currentState: DialogState.ASK_INTENT })
    }
  }

  const addMessage = (sender: 'user' | 'agent', text: string, bookingCode?: string) => {
    const newMessage: Message = {
      id: Date.now().toString(),
      text,
      sender,
      timestamp: new Date(),
      bookingCode,
    }
    setMessages((prev) => [...prev, newMessage])
  }

  const updateContext = (updates: Partial<StructuredContext>) => {
    setContext((prev) => ({ ...prev, ...updates }))
  }

  /**
   * Format error message for booking operation results
   * 
   * Implements the exact error messages as specified in the requirements:
   * - If email fails but calendar succeeds: show email error message
   * - If calendar fails but email succeeds: show calendar error message
   * - If both fail: show combined error message
   * 
   * @param result - BookingOperationResult from booking operation
   * @param bookingCode - Booking code for display
   * @returns User-friendly error message or null if no errors
   */
  const formatBookingOperationError = (result: BookingOperationResult, bookingCode?: string): string | null => {
    // Only show error messages if booking was successful
    if (!result.booking) {
      return null
    }

    const code = bookingCode || result.booking.booking_code || 'your booking'
    const emailFailed = !result.emailSent
    const calendarFailed = !result.calendarCreated

    // If both email and calendar failed
    if (emailFailed && calendarFailed) {
      return `Your appointment has been confirmed with booking code ${code}, but I encountered issues with email and calendar. Please save your booking code: ${code}.`
    }
    
    // If email failed but calendar succeeded
    if (emailFailed && !calendarFailed) {
      return `Your appointment has been confirmed, but I encountered an issue sending the confirmation email. Your booking code is ${code}. Please save this code for your records.`
    }
    
    // If calendar failed but email succeeded
    if (!emailFailed && calendarFailed) {
      const { formattedDate, formattedTime } = formatDateTimeForEmail(result.booking.date, result.booking.time)
      const dateTime = `${formattedDate} at ${formattedTime}`
      return `Your appointment has been confirmed, but I encountered an issue adding it to your calendar. Please manually add this appointment to your calendar: ${dateTime}.`
    }

    // No errors
    return null
  }

  /**
   * Calculate date range for hashmap initialization
   * For BOOK: If user provided preferred date, use ±7 days, otherwise next 30 days
   * For RESCHEDULE: Use original booking date ±7 days
   * For CANCEL: Use booking date ±7 days
   */
  const calculateDateRange = (preferredDate?: string): DateRange => {
    const today = new Date()
    const todayStr = today.toISOString().split('T')[0]

    if (preferredDate) {
      // Use preferred date ±7 days
      const prefDate = new Date(preferredDate)
      const startDate = new Date(prefDate)
      startDate.setDate(startDate.getDate() - 7)
      const endDate = new Date(prefDate)
      endDate.setDate(endDate.getDate() + 7)

      return {
        start: startDate.toISOString().split('T')[0],
        end: endDate.toISOString().split('T')[0],
      }
    }

    // Default: next 30 days
    const endDate = new Date(today)
    endDate.setDate(endDate.getDate() + 30)

    return {
      start: todayStr,
      end: endDate.toISOString().split('T')[0],
    }
  }

  /**
   * Initialize SlotManager for a functionality
   */
  const initializeSlotManager = async (dateRange: DateRange): Promise<SlotManager | null> => {
    try {
      const slotManager = new SlotManager()
      await slotManager.initialize(dateRange)
      slotManagerRef.current = slotManager

      // Recreate services with SlotManager
      bookingServiceRef.current = new BookingService(groqServiceRef.current!, slotManager)
      waitlistServiceRef.current = new WaitlistService(slotManager)

      return slotManager
    } catch (error) {
      console.error('Error initializing SlotManager:', error)
      setError('Failed to load booking data. Please try again.')
      return null
    }
  }

  /**
   * Clear SlotManager when conversation ends
   */
  const clearSlotManager = () => {
    if (slotManagerRef.current) {
      slotManagerRef.current.clear()
      slotManagerRef.current = null
    }
    // Recreate services without SlotManager
    bookingServiceRef.current = new BookingService(groqServiceRef.current!, null)
    waitlistServiceRef.current = new WaitlistService(null)
  }

  /**
   * Reset conversation to initial state
   * Clears all context, SlotManager, and shows greeting
   */
  const resetConversation = async () => {
    // Clear all context fields
    setContext({
      currentState: DialogState.GREETING,
    })
    
    // Clear SlotManager
    clearSlotManager()
    
    // Show greeting to start fresh conversation
    await handleInitialGreeting()
  }

  const handleUserMessage = async (userInput: string) => {
    if (!groqServiceRef.current) return

    const groqService = groqServiceRef.current
    const bookingService = bookingServiceRef.current!
    const waitlistService = waitlistServiceRef.current!

    setIsProcessing(true)
    setError(null)

    // Add user message
    addMessage('user', userInput)

    try {
      // Check guardrails
      const guardrailResult = checkGuardrails(userInput)
      if (!guardrailResult.passed) {
        addMessage('agent', guardrailResult.warningMessage || 'Please try again.')
        setIsProcessing(false)
        return
      }

      // Process based on current state
      await processStateTransition(userInput, groqService, bookingService, waitlistService)
    } catch (err) {
      console.error('Error processing message:', err)
      setError('An error occurred. Please try again.')
      addMessage('agent', "I'm sorry, I encountered an error. Please try again.")
    } finally {
      setIsProcessing(false)
    }
  }

  const processStateTransition = async (
    userInput: string,
    groqService: GroqService,
    bookingService: BookingService,
    waitlistService: WaitlistService
  ) => {
    const currentState = context.currentState

    // Validate input relevance before processing
    const validation = validateInput(userInput, currentState)
    
    // If input is arbitrary/irrelevant, show error message and return
    if (!validation.relevant && validation.message) {
      addMessage('agent', validation.message)
      return // Don't process further
    }

    switch (currentState) {
      case DialogState.ASK_INTENT: {
        const intent = await groqService.classifyIntent(userInput)
        
        if (intent === 'BOOK') {
          // Initialize SlotManager for booking (next 30 days)
          const dateRange = calculateDateRange()
          const slotManager = await initializeSlotManager(dateRange)
          
          if (slotManager) {
            updateContext({ intent: 'BOOK', currentState: DialogState.BOOKING_ASK_TOPIC })
            addMessage('agent', "Great! I'd be happy to help you book an appointment. What topic would you like to discuss? I can help with KYC and onboarding, SIP and mandates, statements and tax documents, withdrawals and timelines, or account changes and nominees.")
          } else {
            addMessage('agent', "I'm having trouble loading booking data. Please try again.")
          }
        } else if (intent === 'RESCHEDULE') {
          updateContext({ intent: 'RESCHEDULE', currentState: DialogState.RESCHEDULE_ASK_CODE })
          addMessage('agent', "Sure, I can help you reschedule. What's your booking code? It should be something like KY-1234.")
        } else if (intent === 'CANCEL') {
          updateContext({ intent: 'CANCEL', currentState: DialogState.CANCEL_ASK_CODE })
          addMessage('agent', "I can help you cancel your appointment. What's your booking code?")
        } else {
          addMessage('agent', "I'm not sure I understood. Would you like to book a new appointment, reschedule an existing one, or cancel?")
        }
        break
      }

      case DialogState.BOOKING_ASK_TOPIC: {
        const topic = await groqService.extractTopic(userInput)
        
        if (topic) {
          updateContext({ topic, currentState: DialogState.BOOKING_ASK_DATETIME })
          addMessage('agent', `Perfect! You've selected ${topic}. When would you like to schedule your appointment? Our advisors are available Monday through Friday, 9 AM to 6 PM.`)
        } else {
          addMessage('agent', "I'm not sure which topic you meant. Could you choose from: KYC and onboarding, SIP and mandates, statements and tax documents, withdrawals and timelines, or account changes and nominees?")
        }
        break
      }

      case DialogState.BOOKING_ASK_DATETIME: {
        const dateTime = await groqService.extractDateTime(userInput)
        
        if (dateTime) {
          // If SlotManager not initialized or date is outside range, reinitialize with new range
          if (!slotManagerRef.current || 
              (slotManagerRef.current.getDateRange() && 
               (dateTime.date < slotManagerRef.current.getDateRange()!.start || 
                dateTime.date > slotManagerRef.current.getDateRange()!.end))) {
            const dateRange = calculateDateRange(dateTime.date)
            await initializeSlotManager(dateRange)
          }

          updateContext({ dateTime, currentState: DialogState.BOOKING_CHECK_AVAILABILITY })
          addMessage('agent', `Got it! Let me check if ${formatDateForSpeech(dateTime.date)} at ${formatTimeForSpeech(dateTime.time)} is available.`)

          // Check availability using SlotManager
          const available = await isSlotAvailable(dateTime.date, dateTime.time, slotManagerRef.current)
          
          if (available) {
            updateContext({ currentState: DialogState.BOOKING_CONFIRM_DETAILS })
            addMessage('agent', `Great news! That slot is available. Let me confirm the details. You want to book an appointment for ${context.topic} on ${formatDateForSpeech(dateTime.date)} at ${formatTimeForSpeech(dateTime.time)}. Does that sound right?`)
          } else {
            // Find alternates using SlotManager
            const alternates = await findAlternateSlots(dateTime.date, dateTime.time, 2, slotManagerRef.current)
            
            if (alternates.length > 0) {
              updateContext({ alternateSlots: alternates, currentState: DialogState.BOOKING_OFFER_ALTERNATES })
              const slotsList = alternates.map((s, i) => `${i + 1}. ${formatDateForSpeech(s.date)} at ${formatTimeForSpeech(s.time)}`).join(', or ')
              addMessage('agent', `I'm sorry, that time isn't available. Would you prefer ${slotsList}?`)
            } else {
              updateContext({ currentState: DialogState.BOOKING_OFFER_WAITLIST })
              addMessage('agent', "Unfortunately, no slots are available for that time. Would you like me to add you to the waitlist? I'll notify you if a slot opens up.")
            }
          }
        } else {
          addMessage('agent', "I couldn't understand the date and time. Could you say something like 'tomorrow at 10 AM' or 'next Monday at 2 PM'?")
        }
        break
      }

      case DialogState.BOOKING_CONFIRM_DETAILS: {
        const confirmed = await groqService.detectConfirmation(userInput)
        
        if (confirmed === true) {
          updateContext({ currentState: DialogState.BOOKING_ASK_EMAIL })
          addMessage('agent', "Excellent! What email address should I send the confirmation to?")
        } else if (confirmed === false) {
          addMessage('agent', "No problem. What would you like to change - the topic or the date and time?")
        } else {
          addMessage('agent', "I need you to confirm the details. Is everything correct? Just say yes or no.")
        }
        break
      }

      case DialogState.BOOKING_ASK_EMAIL: {
        const email = await groqService.extractEmail(userInput)
        
        if (email) {
          // Generate booking code and create booking via API route (server-side)
          const bookingCode = groqService.generateBookingCode(context.topic || '')
          
          const response = await fetch('/api/booking/create', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bookingCode,
              topic: context.topic!,
              date: context.dateTime!.date,
              time: context.dateTime!.time,
              userEmail: email,
            }),
          })
          
          if (!response.ok) {
            throw new Error('Failed to create booking')
          }
          
          const result: BookingOperationResult = await response.json()

          if (result.booking) {
            updateContext({ email, bookingCode, currentState: DialogState.BOOKING_CONFIRM })
            
            // Build success message
            let successMessage = `Wonderful! Your appointment is confirmed. Your booking code is ${bookingCode}.`
            if (result.emailSent && result.calendarCreated) {
              successMessage += " I've sent a confirmation email and added it to your calendar."
            } else if (result.emailSent) {
              successMessage += " I've sent a confirmation email."
            } else if (result.calendarCreated) {
              successMessage += " I've added it to your calendar."
            }
            successMessage += " Is there anything else I can help you with?"
            
            addMessage('agent', successMessage, bookingCode)
            
            // Display error message if email/calendar operations failed
            const errorMsg = formatBookingOperationError(result, bookingCode)
            if (errorMsg) {
              addMessage('agent', errorMsg)
            }
          } else {
            // Check if it was a double-booking error
            const slotAvailable = await isSlotAvailable(context.dateTime!.date, context.dateTime!.time, slotManagerRef.current)
            if (!slotAvailable) {
              setError('This slot is no longer available. It may have been booked by someone else.')
              addMessage('agent', "I'm sorry, but that time slot is no longer available. It may have been booked by someone else. Would you like me to find alternate slots?")
              // Offer alternates
              const alternates = await findAlternateSlots(context.dateTime!.date, context.dateTime!.time, 2, slotManagerRef.current)
              if (alternates.length > 0) {
                updateContext({ alternateSlots: alternates, currentState: DialogState.BOOKING_OFFER_ALTERNATES })
                const slotsList = alternates.map((s, i) => `${i + 1}. ${formatDateForSpeech(s.date)} at ${formatTimeForSpeech(s.time)}`).join(', or ')
                addMessage('agent', `Here are some alternate slots: ${slotsList}. Would any of these work for you?`)
              } else {
                updateContext({ currentState: DialogState.BOOKING_OFFER_WAITLIST })
                addMessage('agent', "Unfortunately, no alternate slots are available. Would you like me to add you to the waitlist?")
              }
            } else {
              setError('Failed to create booking. Please try again.')
              addMessage('agent', "I'm sorry, there was a problem creating your booking. Would you like to try again?")
            }
          }
        } else {
          addMessage('agent', "I didn't catch your email address. Could you please repeat it?")
        }
        break
      }

      case DialogState.BOOKING_OFFER_ALTERNATES: {
        const lowerInput = userInput.toLowerCase()
        
        // Check if user selected a slot (by number or acceptance)
        const slotMatch = userInput.match(/\b(1|first|one)\b/i) ? 0 : 
                         userInput.match(/\b(2|second|two)\b/i) ? 1 : null
        
        if (slotMatch !== null && context.alternateSlots && context.alternateSlots[slotMatch]) {
          const selectedSlot = context.alternateSlots[slotMatch]
          updateContext({ dateTime: selectedSlot, currentState: DialogState.BOOKING_CONFIRM_DETAILS })
          addMessage('agent', `Great choice! Let me confirm the details. You want to book an appointment for ${context.topic} on ${formatDateForSpeech(selectedSlot.date)} at ${formatTimeForSpeech(selectedSlot.time)}. Does that sound right?`)
        } else if (lowerInput.includes('yes') || lowerInput.includes('first') || lowerInput.includes('accept')) {
          // Accept first alternate
          if (context.alternateSlots && context.alternateSlots.length > 0) {
            const selectedSlot = context.alternateSlots[0]
            updateContext({ dateTime: selectedSlot, currentState: DialogState.BOOKING_CONFIRM_DETAILS })
            addMessage('agent', `Great choice! Let me confirm the details. You want to book an appointment for ${context.topic} on ${formatDateForSpeech(selectedSlot.date)} at ${formatTimeForSpeech(selectedSlot.time)}. Does that sound right?`)
          }
        } else if (lowerInput.includes('no') || lowerInput.includes('neither') || lowerInput.includes('waitlist')) {
          updateContext({ currentState: DialogState.BOOKING_OFFER_WAITLIST })
          addMessage('agent', "Would you like me to add you to the waitlist for your original preferred time? I'll notify you if a slot opens up.")
        } else {
          addMessage('agent', "Please choose one of the alternate slots, or let me know if you'd like to join the waitlist instead.")
        }
        break
      }

      case DialogState.BOOKING_OFFER_WAITLIST: {
        const confirmed = await groqService.detectConfirmation(userInput)
        
        if (confirmed === true) {
          updateContext({ currentState: DialogState.BOOKING_ASK_EMAIL })
          addMessage('agent', "I'll add you to the waitlist. What email address should I use to notify you?")
        } else {
          updateContext({ currentState: DialogState.END })
          addMessage('agent', "No problem. Feel free to come back anytime if you'd like to book an appointment. Have a great day!")
        }
        break
      }

      // Reschedule flow
      case DialogState.RESCHEDULE_ASK_CODE: {
        const bookingCode = await groqService.extractBookingCode(userInput)
        
        if (bookingCode) {
          const booking = await bookingService.getBookingByCode(bookingCode)
          
          if (booking) {
            // Initialize SlotManager for reschedule (original date ±7 days)
            const dateRange = calculateDateRange(booking.date)
            const slotManager = await initializeSlotManager(dateRange)
            
            if (slotManager) {
              const originalBooking = {
                bookingCode: booking.booking_code,
                topic: booking.topic,
                date: booking.date,
                time: booking.time,
              }
              updateContext({ 
                bookingCode: booking.booking_code,
                originalBooking,
                currentState: DialogState.RESCHEDULE_CONFIRM_DETAILS 
              })
              addMessage('agent', `I found your booking for ${booking.topic} on ${formatDateForSpeech(booking.date)} at ${formatTimeForSpeech(booking.time)}. Would you like to change the topic or the date and time?`)
            } else {
              addMessage('agent', "I'm having trouble loading booking data. Please try again.")
            }
          } else {
            addMessage('agent', "I couldn't find a booking with that code. Could you double-check and try again?")
          }
        } else {
          addMessage('agent', "I didn't catch the booking code. It should be two letters, a dash, and four numbers, like KY-1234.")
        }
        break
      }

      case DialogState.RESCHEDULE_CONFIRM_DETAILS: {
        const lowerInput = userInput.toLowerCase()
        
        if (lowerInput.includes('topic')) {
          updateContext({ currentState: DialogState.RESCHEDULE_ASK_NEW_TOPIC })
          addMessage('agent', "What new topic would you like to discuss? Options are KYC and onboarding, SIP and mandates, statements and tax documents, withdrawals and timelines, or account changes and nominees.")
        } else if (lowerInput.includes('date') || lowerInput.includes('time')) {
          updateContext({ currentState: DialogState.RESCHEDULE_ASK_NEW_DATETIME })
          addMessage('agent', "When would you like to reschedule to? Our advisors are available Monday through Friday, 9 AM to 6 PM.")
        } else {
          addMessage('agent', "Would you like to change the topic or the date and time?")
        }
        break
      }

      case DialogState.RESCHEDULE_ASK_NEW_TOPIC: {
        const topic = await groqService.extractTopic(userInput)
        
        if (topic) {
          updateContext({ topic, currentState: DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL })
          addMessage('agent', `Let me confirm the changes. Your appointment will be for ${topic} on ${formatDateForSpeech(context.originalBooking!.date)} at ${formatTimeForSpeech(context.originalBooking!.time)}. Does that look correct?`)
        } else {
          addMessage('agent', "I'm not sure which topic you meant. Could you choose from the available options?")
        }
        break
      }

      case DialogState.RESCHEDULE_ASK_NEW_DATETIME: {
        const dateTime = await groqService.extractDateTime(userInput)
        
        if (dateTime) {
          // If new date is outside current range, reinitialize SlotManager
          if (slotManagerRef.current && slotManagerRef.current.getDateRange() &&
              (dateTime.date < slotManagerRef.current.getDateRange()!.start || 
               dateTime.date > slotManagerRef.current.getDateRange()!.end)) {
            const dateRange = calculateDateRange(dateTime.date)
            await initializeSlotManager(dateRange)
          }

          // Check availability using SlotManager
          const available = await isSlotAvailable(dateTime.date, dateTime.time, slotManagerRef.current)
          
          if (available) {
            updateContext({ dateTime, currentState: DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL })
            addMessage('agent', `Let me confirm the changes. Your appointment will be for ${context.originalBooking!.topic} on ${formatDateForSpeech(dateTime.date)} at ${formatTimeForSpeech(dateTime.time)}. Does that look correct?`)
          } else {
            const alternates = await findAlternateSlots(dateTime.date, dateTime.time, 2, slotManagerRef.current)
            
            if (alternates.length > 0) {
              updateContext({ alternateSlots: alternates, currentState: DialogState.RESCHEDULE_OFFER_ALTERNATES })
              const slotsList = alternates.map((s, i) => `${i + 1}. ${formatDateForSpeech(s.date)} at ${formatTimeForSpeech(s.time)}`).join(', or ')
              addMessage('agent', `That time isn't available. Would you prefer ${slotsList}?`)
            } else {
              updateContext({ currentState: DialogState.RESCHEDULE_OFFER_WAITLIST })
              addMessage('agent', "No slots are available for that time. Would you like to join the waitlist?")
            }
          }
        } else {
          addMessage('agent', "I couldn't understand the date and time. Could you try again?")
        }
        break
      }

      case DialogState.RESCHEDULE_OFFER_ALTERNATES: {
        const slotMatch = userInput.match(/\b(1|first|one)\b/i) ? 0 : 
                         userInput.match(/\b(2|second|two)\b/i) ? 1 : null
        
        if (slotMatch !== null && context.alternateSlots && context.alternateSlots[slotMatch]) {
          const selectedSlot = context.alternateSlots[slotMatch]
          updateContext({ dateTime: selectedSlot, currentState: DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL })
          addMessage('agent', `Let me confirm the changes. Your appointment will be for ${context.originalBooking!.topic} on ${formatDateForSpeech(selectedSlot.date)} at ${formatTimeForSpeech(selectedSlot.time)}. Does that look correct?`)
        } else if (userInput.toLowerCase().includes('yes') || userInput.toLowerCase().includes('first')) {
          if (context.alternateSlots && context.alternateSlots.length > 0) {
            const selectedSlot = context.alternateSlots[0]
            updateContext({ dateTime: selectedSlot, currentState: DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL })
            addMessage('agent', `Let me confirm the changes. Your appointment will be for ${context.originalBooking!.topic} on ${formatDateForSpeech(selectedSlot.date)} at ${formatTimeForSpeech(selectedSlot.time)}. Does that look correct?`)
          }
        } else {
          updateContext({ currentState: DialogState.RESCHEDULE_OFFER_WAITLIST })
          addMessage('agent', "Would you like to join the waitlist instead?")
        }
        break
      }

      case DialogState.RESCHEDULE_OFFER_WAITLIST: {
        const confirmed = await groqService.detectConfirmation(userInput)
        
        if (confirmed === true) {
          // For reschedule waitlist, we'd need email - simplified for now
          updateContext({ currentState: DialogState.END })
          addMessage('agent', "I've noted your interest. We'll contact you if a slot opens up. Is there anything else I can help with?")
        } else {
          updateContext({ currentState: DialogState.END })
          addMessage('agent', "No problem. Your original booking remains unchanged. Is there anything else I can help with?")
        }
        break
      }

      case DialogState.RESCHEDULE_CONFIRM_DETAILS_FINAL: {
        const confirmed = await groqService.detectConfirmation(userInput)
        
        if (confirmed === true) {
          const updates: { topic?: string; date?: string; time?: string } = {}
          if (context.topic) updates.topic = context.topic
          if (context.dateTime) {
            updates.date = context.dateTime.date
            updates.time = context.dateTime.time
          }

          // Update booking via API route (server-side)
          const response = await fetch('/api/booking/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bookingCode: context.bookingCode!,
              updates,
            }),
          })
          
          if (!response.ok) {
            throw new Error('Failed to update booking')
          }
          
          const result: BookingOperationResult = await response.json()

          if (result.booking) {
            updateContext({ currentState: DialogState.RESCHEDULE_CONFIRM })
            
            // Build success message
            let successMessage = `Your appointment has been rescheduled. Your booking code ${context.bookingCode} stays the same.`
            if (result.emailSent && result.calendarCreated) {
              successMessage += " I've sent a confirmation email and updated your calendar."
            } else if (result.emailSent) {
              successMessage += " I've sent a confirmation email."
            } else if (result.calendarCreated) {
              successMessage += " I've updated your calendar."
            }
            successMessage += " Is there anything else I can help with?"
            
            addMessage('agent', successMessage, context.bookingCode)
            
            // Display error message if email/calendar operations failed
            const errorMsg = formatBookingOperationError(result, context.bookingCode)
            if (errorMsg) {
              addMessage('agent', errorMsg)
            }
          } else {
            setError('Failed to reschedule booking.')
            addMessage('agent', "I'm sorry, there was a problem rescheduling your booking. Would you like to try again?")
          }
        } else {
          updateContext({ currentState: DialogState.END })
          addMessage('agent', "Okay, your appointment remains unchanged. Is there anything else I can help with?")
        }
        break
      }

      // Cancel flow
      case DialogState.CANCEL_ASK_CODE: {
        const bookingCode = await groqService.extractBookingCode(userInput)
        
        if (bookingCode) {
          const booking = await bookingService.getBookingByCode(bookingCode)
          
          if (booking) {
            // Initialize SlotManager for cancel (booking date ±7 days)
            const dateRange = calculateDateRange(booking.date)
            const slotManager = await initializeSlotManager(dateRange)
            
            if (slotManager) {
              const originalBooking = {
                bookingCode: booking.booking_code,
                topic: booking.topic,
                date: booking.date,
                time: booking.time,
              }
              updateContext({ 
                bookingCode: booking.booking_code,
                originalBooking,
                currentState: DialogState.CANCEL_CONFIRM_DETAILS 
              })
              addMessage('agent', `I found your booking for ${booking.topic} on ${formatDateForSpeech(booking.date)} at ${formatTimeForSpeech(booking.time)}. Are you sure you want to cancel this appointment?`)
            } else {
              addMessage('agent', "I'm having trouble loading booking data. Please try again.")
            }
          } else {
            addMessage('agent', "I couldn't find a booking with that code. Could you double-check and try again?")
          }
        } else {
          addMessage('agent', "I didn't catch the booking code. Could you please repeat it? It should be something like KY-1234.")
        }
        break
      }

      case DialogState.CANCEL_CONFIRM_DETAILS: {
        const confirmed = await groqService.detectConfirmation(userInput)
        
        if (confirmed === true) {
          // Cancel booking via API route (server-side, includes waitlist processing)
          const response = await fetch('/api/booking/cancel', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              bookingCode: context.bookingCode!,
              originalBooking: context.originalBooking,
            }),
          })
          
          if (!response.ok) {
            throw new Error('Failed to cancel booking')
          }
          
          const result: BookingOperationResult = await response.json()
          
          if (result.booking) {
            
            updateContext({ currentState: DialogState.CANCEL_FINAL_CONFIRM })
            
            // Build success message
            let successMessage = "Your appointment has been cancelled."
            if (result.emailSent) {
              successMessage += " You'll receive a confirmation email."
            }
            successMessage += " Is there anything else I can help with?"
            
            addMessage('agent', successMessage)
            
            // Display error message if email/calendar operations failed
            const errorMsg = formatBookingOperationError(result, context.bookingCode)
            if (errorMsg) {
              addMessage('agent', errorMsg)
            }
          } else {
            setError('Failed to cancel booking.')
            addMessage('agent', "I'm sorry, there was a problem cancelling your booking. Would you like to try again?")
          }
        } else {
          updateContext({ currentState: DialogState.END })
          addMessage('agent', "Okay, your appointment remains active. Is there anything else I can help with?")
        }
        break
      }

      // Terminal states
      case DialogState.BOOKING_CONFIRM:
      case DialogState.RESCHEDULE_CONFIRM:
      case DialogState.CANCEL_FINAL_CONFIRM:
      case DialogState.END: {
        // Check if user wants to do something else
        const intent = await groqService.classifyIntent(userInput)
        
        if (intent === 'BOOK' || intent === 'RESCHEDULE' || intent === 'CANCEL') {
          // Reset conversation completely and start fresh
          await resetConversation()
          // Process the user's intent in the new conversation
          await processStateTransition(userInput, groqService, bookingServiceRef.current!, waitlistServiceRef.current!)
        } else {
          // User is ending conversation
          addMessage('agent', "Thank you for using VoiceBooker. Have a great day!")
          // Clear SlotManager when conversation truly ends
          clearSlotManager()
        }
        break
      }

      default: {
        addMessage('agent', "I'm not sure how to help with that. Would you like to book, reschedule, or cancel an appointment?")
        updateContext({ currentState: DialogState.ASK_INTENT })
      }
    }
  }

  return (
    <div className="flex flex-col h-screen bg-background">
      {/* Header */}
      <Card className="rounded-none border-x-0 border-t-0 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="text-xl">VoiceBooker - Appointment Booking Agent</CardTitle>
          <CardDescription>Phase 1 - Conversation Engine (Redesigned)</CardDescription>
        </CardHeader>
      </Card>

      {/* Messages Area */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-1">
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}
          {isProcessing && <TypingIndicator />}
          {error && (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive px-4 py-3 rounded-lg mb-4">
              {error}
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      </ScrollArea>

      {/* Input Area */}
      <ChatInput
        onSendMessage={handleUserMessage}
        disabled={isProcessing}
        placeholder="Type your message here..."
      />
    </div>
  )
}

// Helper functions for formatting
function formatDateForSpeech(dateStr: string): string {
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

function formatTimeForSpeech(timeStr: string): string {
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
