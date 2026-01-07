/**
 * GroqService - Redesigned
 * 
 * Core LLM integration for the voice booking agent using function calling.
 * 
 * Architecture:
 * - Uses OpenAI-style function/tool calling for all actions
 * - Maintains only structured context (no raw message history)
 * - Uses hardcoded fallbacks when LLM generates invalid responses
 * - Light validation (forbidden content detection)
 * - Single orchestrator with specialized prompt templates
 */

import Groq from 'groq-sdk'
import { DialogState } from '../types/dialog'
import {
  FunctionName,
  FunctionCall,
  FunctionDefinition,
  ProcessResult,
  FUNCTION_DEFINITIONS,
  getFunctionsForState,
  IntentType,
  BookingTopicType,
} from '../types/functions'
import {
  StructuredContext,
  buildMessages,
  buildExtractionMessages,
  getCurrentDateTimeInfo,
  getPromptForState,
} from './promptTemplates'
import { getFallbackResponse, getRepromptMessage, getErrorMessage } from './fallbackResponses'
import { validateResponse, sanitizeForTTS } from './responseValidator'

// Initialize Groq client
const groqApiKey = process.env.NEXT_PUBLIC_GROQ_API_KEY || process.env.GROQ_API_KEY

let groqClient: Groq | null = null
if (groqApiKey && groqApiKey.trim() !== '') {
  groqClient = new Groq({
    apiKey: groqApiKey,
    dangerouslyAllowBrowser: true,
  })
}

/**
 * GroqService Class
 * Handles all LLM interactions for the booking agent
 */
export class GroqService {
  // Use llama3-groq for tool use, llama-3.1 for general responses
  private readonly MODEL = 'llama3-groq-70b-8192-tool-use-preview'
  private readonly EXTRACTION_MODEL = 'llama3-groq-70b-8192-tool-use-preview'

  constructor() {
    if (!groqClient) {
      console.warn('Groq API key not configured. LLM features will not work.')
    }
  }

  /**
   * Main entry point: Process user input and return response with optional function call
   */
  async processUserInput(
    userInput: string,
    context: StructuredContext
  ): Promise<ProcessResult> {
    if (!groqClient) {
      return {
        response: getErrorMessage('general'),
        functionCall: null,
      }
    }

    const state = context.currentState
    const allowedFunctions = getFunctionsForState(state)

    try {
      // If functions are available for this state, try to extract/classify
      if (allowedFunctions.length > 0) {
        const functionResult = await this.callWithFunctions(
          userInput,
          allowedFunctions,
          context
        )

        if (functionResult.functionCall) {
          // Generate a natural response to accompany the function call
          const response = await this.generateResponseForFunctionCall(
            functionResult.functionCall,
            context,
            userInput
          )
          return {
            response,
            functionCall: functionResult.functionCall,
          }
        }
      }

      // No function call - generate a natural response
      const response = await this.generateNaturalResponse(state, context, userInput)
      return {
        response,
        functionCall: null,
      }
    } catch (error) {
      console.error('Error processing user input:', error)
      return {
        response: getFallbackResponse(state, context),
        functionCall: null,
      }
    }
  }

  /**
   * Generate initial greeting message
   */
  async generateGreeting(): Promise<string> {
    if (!groqClient) {
      return getFallbackResponse(DialogState.GREETING, { currentState: DialogState.GREETING })
    }

    try {
      const context: StructuredContext = { currentState: DialogState.GREETING }
      const response = await this.generateNaturalResponse(
        DialogState.GREETING,
        context
      )
      return response
    } catch (error) {
      console.error('Error generating greeting:', error)
      return getFallbackResponse(DialogState.GREETING, { currentState: DialogState.GREETING })
    }
  }

  /**
   * Call LLM with function definitions and parse the result
   */
  private async callWithFunctions(
    userInput: string,
    functions: FunctionDefinition[],
    context: StructuredContext
  ): Promise<{ functionCall: FunctionCall | null; content: string | null }> {
    if (!groqClient) {
      return { functionCall: null, content: null }
    }

    const messages = buildMessages(context.currentState, context, userInput)

    // Convert function definitions to Groq tool format
    const tools = functions.map(fn => ({
      type: 'function' as const,
      function: {
        name: fn.name,
        description: fn.description,
        parameters: fn.parameters,
      },
    }))

    try {
      const completion = await groqClient.chat.completions.create({
        messages: messages as any,
        model: this.MODEL,
        temperature: 0.3, // Lower temperature for more consistent function calls
        max_tokens: 150,
        tools: tools,
        tool_choice: 'auto',
      })

      const choice = completion.choices[0]
      const message = choice?.message

      // Check for tool calls
      if (message?.tool_calls && message.tool_calls.length > 0) {
        const toolCall = message.tool_calls[0]
        if (toolCall.function) {
          try {
            const args = JSON.parse(toolCall.function.arguments || '{}')
            return {
              functionCall: {
                name: toolCall.function.name as FunctionName,
                arguments: args,
              },
              content: message.content,
            }
          } catch (parseError) {
            console.error('Error parsing function arguments:', parseError)
          }
        }
      }

      return {
        functionCall: null,
        content: message?.content || null,
      }
    } catch (error) {
      console.error('Error calling LLM with functions:', error)
      return { functionCall: null, content: null }
    }
  }

  /**
   * Generate a natural response for the current state
   */
  private async generateNaturalResponse(
    state: DialogState,
    context: StructuredContext,
    userInput?: string
  ): Promise<string> {
    if (!groqClient) {
      return getFallbackResponse(state, context)
    }

    const messages = buildMessages(state, context, userInput || '')

    try {
      const completion = await groqClient.chat.completions.create({
        messages: messages as any,
        model: this.MODEL,
        temperature: 0.7,
        max_tokens: 200,
      })

      const content = completion.choices[0]?.message?.content || ''
      
      if (!content || content.trim() === '') {
        return getFallbackResponse(state, context)
      }

      const sanitized = sanitizeForTTS(content)
      
      // Validate the response
      const validation = validateResponse(sanitized, state, context)
      if (!validation.isValid) {
        console.warn(`Response validation failed: ${validation.reason}`)
        return getFallbackResponse(state, context)
      }

      return sanitized
    } catch (error) {
      console.error('Error generating natural response:', error)
      return getFallbackResponse(state, context)
    }
  }

  /**
   * Generate a response to accompany a function call
   */
  private async generateResponseForFunctionCall(
    functionCall: FunctionCall,
    context: StructuredContext,
    userInput: string
  ): Promise<string> {
    // For some function calls, we can generate contextual responses
    switch (functionCall.name) {
      case FunctionName.CLASSIFY_INTENT: {
        const intent = (functionCall.arguments as { intent: IntentType }).intent
        if (intent === 'BOOK') {
          return "Great! I'd be happy to help you book an appointment. What topic would you like to discuss? I can help with KYC and onboarding, SIP and mandates, statements and tax documents, withdrawals and timelines, or account changes and nominees."
        } else if (intent === 'RESCHEDULE') {
          return "Sure, I can help you reschedule. What's your booking code? It should be something like KY-1234."
        } else if (intent === 'CANCEL') {
          return "I can help you cancel your appointment. What's your booking code?"
        } else {
          return "I'm not sure I understood. Would you like to book a new appointment, reschedule an existing one, or cancel?"
        }
      }

      case FunctionName.EXTRACT_TOPIC: {
        const topic = (functionCall.arguments as { topic: BookingTopicType }).topic
        return `Perfect! You've selected ${topic}. When would you like to schedule your appointment? Our advisors are available Monday through Friday, 9 AM to 6 PM.`
      }

      case FunctionName.EXTRACT_DATETIME: {
        const { date, time } = functionCall.arguments as { date: string; time: string }
        return `Got it! Let me check if ${this.formatDateForSpeech(date)} at ${this.formatTimeForSpeech(time)} is available.`
      }

      case FunctionName.EXTRACT_EMAIL: {
        return "Perfect! Just a moment while I finalize your booking."
      }

      case FunctionName.EXTRACT_BOOKING_CODE: {
        return "Let me look up that booking for you."
      }

      case FunctionName.CONFIRM_BOOKING: {
        const confirmed = (functionCall.arguments as { confirmed: boolean }).confirmed
        if (confirmed) {
          return "Excellent! What email address should I send the confirmation to?"
        } else {
          return "No problem. What would you like to change - the topic or the date and time?"
        }
      }

      case FunctionName.CONFIRM_RESCHEDULE: {
        const confirmed = (functionCall.arguments as { confirmed: boolean }).confirmed
        if (confirmed) {
          return "Your appointment has been rescheduled. You'll receive a confirmation email shortly."
        } else {
          return "Okay, your appointment remains unchanged. Is there anything else I can help with?"
        }
      }

      case FunctionName.CONFIRM_CANCELLATION: {
        const confirmed = (functionCall.arguments as { confirmed: boolean }).confirmed
        if (confirmed) {
          return "Your appointment has been cancelled. You'll receive a confirmation email. Is there anything else I can help with?"
        } else {
          return "Okay, your appointment remains active. Is there anything else I can help with?"
        }
      }

      case FunctionName.SELECT_ALTERNATE_SLOT: {
        return "Great choice! Let me confirm those details with you."
      }

      case FunctionName.JOIN_WAITLIST: {
        return "I've added you to the waitlist. We'll notify you by email if a slot opens up. Is there anything else I can help with?"
      }

      case FunctionName.DECLINE_AND_END: {
        return "No problem. Feel free to come back anytime if you'd like to book an appointment. Have a great day!"
      }

      case FunctionName.REQUEST_CHANGE: {
        const changeType = (functionCall.arguments as { changeType: string }).changeType
        if (changeType === 'topic') {
          return "What new topic would you like to discuss?"
        } else {
          return "When would you like to reschedule to?"
        }
      }

      default:
        return getFallbackResponse(context.currentState, context)
    }
  }

  /**
   * Classify user intent from input
   */
  async classifyIntent(userInput: string): Promise<IntentType> {
    if (!groqClient) {
      return 'OTHER'
    }

    const messages = buildExtractionMessages('intent', userInput)
    const tools = [{
      type: 'function' as const,
      function: {
        name: FunctionName.CLASSIFY_INTENT,
        description: FUNCTION_DEFINITIONS[FunctionName.CLASSIFY_INTENT].description,
        parameters: FUNCTION_DEFINITIONS[FunctionName.CLASSIFY_INTENT].parameters,
      },
    }]

    try {
      const completion = await groqClient.chat.completions.create({
        messages: messages as any,
        model: this.EXTRACTION_MODEL,
        temperature: 0.1,
        max_tokens: 50,
        tools,
        tool_choice: { type: 'function', function: { name: FunctionName.CLASSIFY_INTENT } },
      })

      const toolCall = completion.choices[0]?.message?.tool_calls?.[0]
      if (toolCall?.function?.arguments) {
        const args = JSON.parse(toolCall.function.arguments)
        return args.intent || 'OTHER'
      }
      return 'OTHER'
    } catch (error) {
      console.error('Error classifying intent:', error)
      return 'OTHER'
    }
  }

  /**
   * Extract topic from user input
   */
  async extractTopic(userInput: string): Promise<BookingTopicType | null> {
    if (!groqClient) {
      return null
    }

    const messages = buildExtractionMessages('topic', userInput)
    const tools = [{
      type: 'function' as const,
      function: {
        name: FunctionName.EXTRACT_TOPIC,
        description: FUNCTION_DEFINITIONS[FunctionName.EXTRACT_TOPIC].description,
        parameters: FUNCTION_DEFINITIONS[FunctionName.EXTRACT_TOPIC].parameters,
      },
    }]

    try {
      const completion = await groqClient.chat.completions.create({
        messages: messages as any,
        model: this.EXTRACTION_MODEL,
        temperature: 0.1,
        max_tokens: 50,
        tools,
        tool_choice: { type: 'function', function: { name: FunctionName.EXTRACT_TOPIC } },
      })

      const toolCall = completion.choices[0]?.message?.tool_calls?.[0]
      if (toolCall?.function?.arguments) {
        const args = JSON.parse(toolCall.function.arguments)
        return args.topic || null
      }
      return null
    } catch (error) {
      console.error('Error extracting topic:', error)
      return null
    }
  }

  /**
   * Extract date and time from user input
   */
  async extractDateTime(userInput: string): Promise<{ date: string; time: string } | null> {
    if (!groqClient) {
      return null
    }

    const messages = buildExtractionMessages('datetime', userInput)
    const tools = [{
      type: 'function' as const,
      function: {
        name: FunctionName.EXTRACT_DATETIME,
        description: FUNCTION_DEFINITIONS[FunctionName.EXTRACT_DATETIME].description,
        parameters: FUNCTION_DEFINITIONS[FunctionName.EXTRACT_DATETIME].parameters,
      },
    }]

    try {
      const completion = await groqClient.chat.completions.create({
        messages: messages as any,
        model: this.EXTRACTION_MODEL,
        temperature: 0.1,
        max_tokens: 50,
        tools,
        tool_choice: { type: 'function', function: { name: FunctionName.EXTRACT_DATETIME } },
      })

      const toolCall = completion.choices[0]?.message?.tool_calls?.[0]
      if (toolCall?.function?.arguments) {
        const args = JSON.parse(toolCall.function.arguments)
        if (args.date && args.time) {
          return { date: args.date, time: args.time }
        }
      }
      return null
    } catch (error) {
      console.error('Error extracting datetime:', error)
      return null
    }
  }

  /**
   * Extract email from user input
   */
  async extractEmail(userInput: string): Promise<string | null> {
    if (!groqClient) {
      return null
    }

    // Simple regex extraction first
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
    const match = userInput.match(emailRegex)
    if (match) {
      return match[0]
    }

    // Fall back to LLM if no regex match
    const messages = buildExtractionMessages('email', userInput)
    const tools = [{
      type: 'function' as const,
      function: {
        name: FunctionName.EXTRACT_EMAIL,
        description: FUNCTION_DEFINITIONS[FunctionName.EXTRACT_EMAIL].description,
        parameters: FUNCTION_DEFINITIONS[FunctionName.EXTRACT_EMAIL].parameters,
      },
    }]

    try {
      const completion = await groqClient.chat.completions.create({
        messages: messages as any,
        model: this.EXTRACTION_MODEL,
        temperature: 0.1,
        max_tokens: 50,
        tools,
        tool_choice: { type: 'function', function: { name: FunctionName.EXTRACT_EMAIL } },
      })

      const toolCall = completion.choices[0]?.message?.tool_calls?.[0]
      if (toolCall?.function?.arguments) {
        const args = JSON.parse(toolCall.function.arguments)
        return args.email || null
      }
      return null
    } catch (error) {
      console.error('Error extracting email:', error)
      return null
    }
  }

  /**
   * Extract booking code from user input
   */
  async extractBookingCode(userInput: string): Promise<string | null> {
    // Simple regex extraction first
    const codeRegex = /[A-Z]{2}-\d{4}/
    const match = userInput.toUpperCase().match(codeRegex)
    if (match) {
      return match[0]
    }

    // Try with LLM if no regex match
    if (!groqClient) {
      return null
    }

    const messages = buildExtractionMessages('bookingCode', userInput)
    const tools = [{
      type: 'function' as const,
      function: {
        name: FunctionName.EXTRACT_BOOKING_CODE,
        description: FUNCTION_DEFINITIONS[FunctionName.EXTRACT_BOOKING_CODE].description,
        parameters: FUNCTION_DEFINITIONS[FunctionName.EXTRACT_BOOKING_CODE].parameters,
      },
    }]

    try {
      const completion = await groqClient.chat.completions.create({
        messages: messages as any,
        model: this.EXTRACTION_MODEL,
        temperature: 0.1,
        max_tokens: 50,
        tools,
        tool_choice: { type: 'function', function: { name: FunctionName.EXTRACT_BOOKING_CODE } },
      })

      const toolCall = completion.choices[0]?.message?.tool_calls?.[0]
      if (toolCall?.function?.arguments) {
        const args = JSON.parse(toolCall.function.arguments)
        return args.bookingCode || null
      }
      return null
    } catch (error) {
      console.error('Error extracting booking code:', error)
      return null
    }
  }

  /**
   * Generate a unique booking code
   */
  generateBookingCode(topic: string): string {
    const topicPrefixMap: Record<string, string> = {
      'KYC/Onboarding': 'KY',
      'SIP/Mandates': 'SI',
      'Statements/Tax Docs': 'ST',
      'Withdrawals & Timelines': 'WI',
      'Account Changes/Nominee': 'AC',
    }

    const prefix = topicPrefixMap[topic] || 'BC'
    const randomNum = Math.floor(Math.random() * 10000).toString().padStart(4, '0')
    return `${prefix}-${randomNum}`
  }

  /**
   * Detect if user is confirming or declining
   */
  async detectConfirmation(userInput: string): Promise<boolean | null> {
    const input = userInput.toLowerCase().trim()
    
    // Positive patterns
    const positivePatterns = [
      /^yes/i, /^yep/i, /^yeah/i, /^sure/i, /^ok/i, /^okay/i,
      /^correct/i, /^right/i, /^confirm/i, /^that's right/i,
      /^sounds good/i, /^perfect/i, /^great/i, /^go ahead/i,
    ]
    
    // Negative patterns
    const negativePatterns = [
      /^no/i, /^nope/i, /^nah/i, /^cancel/i, /^stop/i,
      /^wrong/i, /^incorrect/i, /^change/i, /^wait/i,
      /^actually/i, /^hold on/i,
    ]

    for (const pattern of positivePatterns) {
      if (pattern.test(input)) return true
    }

    for (const pattern of negativePatterns) {
      if (pattern.test(input)) return false
    }

    return null // Unclear
  }

  /**
   * Format date for speech output
   */
  private formatDateForSpeech(dateStr: string): string {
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
   * Format time for speech output
   */
  private formatTimeForSpeech(timeStr: string): string {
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
}

// Export singleton instance for convenience
export const groqService = new GroqService()
