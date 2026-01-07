/**
 * Voice Conversation Orchestrator
 * 
 * Orchestrates voice conversations by integrating:
 * - STT transcriptions with GroqService and DialogManager
 * - Agent responses (TTS is now handled by Speech Gateway)
 * - BookingService and WaitlistService for operations
 * - Conversation context maintenance
 * - Timeout handling
 * 
 * Note: TTS is now handled by the Speech Gateway service.
 * This orchestrator returns text responses only.
 */

import { GroqService } from './groqService'
import { DialogManager } from './dialogManager'
import { BookingService } from './bookingService'
import { WaitlistService } from './waitlistService'
import { SlotManager } from './slotManager'
import { VoiceLogger } from './voiceLogger'
import { DialogState, UserIntent } from '../types/dialog'
import { ConversationContext, BookingTopic } from '../types/booking'
import { StructuredContext } from './promptTemplates'

/**
 * Voice Conversation Orchestrator Configuration
 */
export interface VoiceOrchestratorConfig {
  timeoutMs?: number // Conversation timeout in milliseconds (default: 5 seconds)
  enableLogging?: boolean // Enable voice logging
}

/**
 * Voice Conversation Result
 */
export interface VoiceConversationResult {
  response: string // Agent's text response
  audioBase64?: string // TTS audio (base64 encoded) - optional, can be generated separately
  state: DialogState // Current dialog state
  context: ConversationContext // Updated conversation context
  functionCall?: any // Function call result if any
}

/**
 * Voice Conversation Orchestrator Class
 */
export class VoiceConversationOrchestrator {
  private groqService: GroqService
  private dialogManager: DialogManager
  private bookingService: BookingService
  private waitlistService: WaitlistService
  private slotManager: SlotManager
  private voiceLogger: VoiceLogger
  private config: VoiceOrchestratorConfig
  private conversationContexts: Map<string, ConversationContext> = new Map()

  constructor(
    groqService: GroqService,
    dialogManager: DialogManager,
    bookingService: BookingService,
    waitlistService: WaitlistService,
    slotManager: SlotManager,
    config: Partial<VoiceOrchestratorConfig> = {}
  ) {
    this.groqService = groqService
    this.dialogManager = dialogManager
    this.bookingService = bookingService
    this.waitlistService = waitlistService
    this.slotManager = slotManager
    // Note: TTS is now handled by Speech Gateway, not here
    this.voiceLogger = new VoiceLogger({ enabled: config.enableLogging !== false })
    this.config = {
      timeoutMs: 5000, // 5 seconds
      enableLogging: true,
      ...config,
    }
  }

  /**
   * Process user transcription and generate agent response
   * 
   * @param transcription - User's transcribed speech
   * @param sessionId - Session ID for conversation tracking
   * @returns Promise resolving to conversation result with response and audio
   */
  async processTranscription(
    transcription: string,
    sessionId: string
  ): Promise<VoiceConversationResult> {
    try {
      // Get or create conversation context for this session
      let context = this.conversationContexts.get(sessionId)
      if (!context) {
        // First time for this session - use fresh dialog manager context
        context = this.dialogManager.getContext()
        this.conversationContexts.set(sessionId, context)
      } else {
        // Restore dialog manager state from saved context
        this.restoreDialogManagerState(context)
      }

      // Handle user input in dialog manager
      this.dialogManager.handleUserInput(transcription)

      // Build structured context for GroqService
      const structuredContext: StructuredContext = {
        currentState: this.dialogManager.getCurrentState(),
        intent: context.intent,
        topic: context.topic,
        dateTime: context.dateTime,
        email: context.userEmail,
        bookingCode: context.bookingCode,
      }

      // Process user input with GroqService
      const processResult = await this.groqService.processUserInput(
        transcription,
        structuredContext
      )

      // Update context based on function call result
      if (processResult.functionCall) {
        await this.handleFunctionCall(processResult.functionCall, context, sessionId)
      }

      // Update dialog state based on current state and function call
      this.updateDialogState(context, processResult.functionCall)

      // Get updated context
      const updatedContext = this.dialogManager.getContext()
      this.conversationContexts.set(sessionId, updatedContext)

      // Log agent response
      if (this.config.enableLogging) {
        await this.voiceLogger.logAgentResponse(processResult.response, sessionId)
      }

      // Note: TTS audio generation is now handled by Speech Gateway
      // This orchestrator returns text response only
      return {
        response: processResult.response,
        // audioBase64 is no longer generated here - Speech Gateway handles TTS
        state: this.dialogManager.getCurrentState(),
        context: updatedContext,
        functionCall: processResult.functionCall,
      }
    } catch (error: any) {
      console.error('VoiceConversationOrchestrator error:', error)
      
      const errorResponse = `I'm sorry, I encountered an error processing your request. Please try again.`
      
      return {
        response: errorResponse,
        state: DialogState.ERROR,
        context: this.dialogManager.getContext(),
      }
    }
  }

  /**
   * Handle function call from GroqService
   */
  private async handleFunctionCall(
    functionCall: any,
    context: ConversationContext,
    sessionId: string
  ): Promise<void> {
    const functionName = functionCall.name
    const args = functionCall.arguments || {}

    try {
      switch (functionName) {
        case 'classify_intent':
          const intent = args.intent as UserIntent
          this.dialogManager.setIntent(intent)
          context.intent = intent
          break

        case 'extract_topic':
          const topic = args.topic as string
          this.dialogManager.setTopic(topic)
          context.topic = topic
          break

        case 'extract_date_time':
          const date = args.date as string
          const time = args.time as string
          this.dialogManager.setDateTime(date, time)
          context.dateTime = { date, time }
          break

        case 'extract_email':
          const email = args.email as string
          this.dialogManager.setUserEmail(email)
          context.userEmail = email
          break

        case 'extract_booking_code':
          const bookingCode = args.booking_code as string
          this.dialogManager.setBookingCode(bookingCode)
          context.bookingCode = bookingCode
          break

        case 'create_booking':
          // Initialize slot manager if needed
          if (!this.slotManager.isInitialized()) {
            const { calculateDateRange } = await import('../utils/dateRangeCalculator')
            const dateRange = calculateDateRange(context.dateTime?.date)
            await this.slotManager.initialize(dateRange)
          }

          const booking = await this.bookingService.createBooking({
            topic: context.topic!,
            date: context.dateTime!.date,
            time: context.dateTime!.time,
            userEmail: context.userEmail!,
          })

          if (booking) {
            this.dialogManager.setBookingCode(booking.booking_code)
            context.bookingCode = booking.booking_code
          }
          break

        case 'update_booking':
          if (context.bookingCode) {
            await this.bookingService.updateBooking(
              context.bookingCode,
              {
                topic: args.topic || context.topic,
                date: args.date || context.dateTime?.date,
                time: args.time || context.dateTime?.time,
                userEmail: context.userEmail,
              }
            )
          }
          break

        case 'cancel_booking':
          if (context.bookingCode) {
            await this.bookingService.cancelBooking(context.bookingCode)
          }
          break

        case 'add_to_waitlist':
          await this.waitlistService.addToWaitlist({
            topic: context.topic!,
            date: context.dateTime!.date,
            time: context.dateTime!.time,
            userEmail: context.userEmail!,
          })
          break
      }
    } catch (error: any) {
      console.error(`Error handling function call ${functionName}:`, error)
      throw error
    }
  }

  /**
   * Update dialog state based on current state and function call
   */
  private updateDialogState(context: ConversationContext, functionCall: any): void {
    const currentState = this.dialogManager.getCurrentState()

    // State transitions based on function calls and current state
    if (functionCall) {
      switch (functionCall.name) {
        case 'classify_intent':
          const intent = functionCall.arguments?.intent
          if (intent === UserIntent.BOOK) {
            this.dialogManager.transitionTo(DialogState.BOOKING_ASK_TOPIC)
          } else if (intent === UserIntent.RESCHEDULE) {
            this.dialogManager.transitionTo(DialogState.RESCHEDULE_ASK_CODE)
          } else if (intent === UserIntent.CANCEL) {
            this.dialogManager.transitionTo(DialogState.CANCEL_ASK_CODE)
          }
          break

        case 'extract_topic':
          if (currentState === DialogState.BOOKING_ASK_TOPIC) {
            this.dialogManager.transitionTo(DialogState.BOOKING_ASK_DATETIME)
          }
          break

        case 'extract_date_time':
          if (currentState === DialogState.BOOKING_ASK_DATETIME) {
            // Check availability and transition accordingly
            this.dialogManager.transitionTo(DialogState.BOOKING_ASK_EMAIL)
          }
          break

        case 'extract_email':
          if (currentState === DialogState.BOOKING_ASK_EMAIL) {
            this.dialogManager.transitionTo(DialogState.BOOKING_CONFIRM)
          }
          break

        case 'create_booking':
          this.dialogManager.transitionTo(DialogState.END)
          break

        case 'cancel_booking':
          this.dialogManager.transitionTo(DialogState.END)
          break
      }
    }
  }

  /**
   * Restore dialog manager state from context
   */
  private restoreDialogManagerState(context: ConversationContext): void {
    if (context.currentState) {
      this.dialogManager.transitionTo(context.currentState)
    }
    if (context.intent) {
      this.dialogManager.setIntent(context.intent)
    }
    if (context.topic) {
      this.dialogManager.setTopic(context.topic)
    }
    if (context.dateTime) {
      this.dialogManager.setDateTime(context.dateTime.date, context.dateTime.time)
    }
    if (context.bookingCode) {
      this.dialogManager.setBookingCode(context.bookingCode)
    }
    if (context.userEmail) {
      this.dialogManager.setUserEmail(context.userEmail)
    }
  }

  /**
   * Get conversation context for a session
   */
  getConversationContext(sessionId: string): ConversationContext | null {
    return this.conversationContexts.get(sessionId) || null
  }

  /**
   * Clear conversation context for a session
   */
  clearConversationContext(sessionId: string): void {
    this.conversationContexts.delete(sessionId)
  }

  /**
   * Check if conversation has timed out
   */
  hasTimedOut(sessionId: string): boolean {
    const context = this.conversationContexts.get(sessionId)
    if (!context || !context.lastUserInput) {
      return false
    }

    const elapsed = Date.now() - context.lastUserInput.getTime()
    return elapsed > (this.config.timeoutMs || 5000)
  }
}

