import { GroqService } from './groqService'
import { DialogState, UserIntent } from '../types/dialog'
import { ConversationContext } from '../types/booking'

// Mock the Groq client
jest.mock('../lib/groq', () => ({
  groq: {
    chat: {
      completions: {
        create: jest.fn(),
      },
    },
  },
}))

import { groq } from '../lib/groq'

describe('GroqService', () => {
  let groqService: GroqService
  const mockGroq = groq as jest.Mocked<typeof groq>

  beforeEach(() => {
    groqService = new GroqService()
    groqService.clearHistory()
    jest.clearAllMocks()
  })

  describe('classifyIntent', () => {
    it('should classify BOOK intent', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: 'BOOK',
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const intent = await groqService.classifyIntent('I want to book an appointment')
      expect(intent).toBe(UserIntent.BOOK)
    })

    it('should classify RESCHEDULE intent', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: 'RESCHEDULE',
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const intent = await groqService.classifyIntent('I need to reschedule my appointment')
      expect(intent).toBe(UserIntent.RESCHEDULE)
    })

    it('should classify CANCEL intent', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: 'CANCEL',
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const intent = await groqService.classifyIntent('Cancel my booking')
      expect(intent).toBe(UserIntent.CANCEL)
    })

    it('should default to OTHER for unrecognized intent', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: 'OTHER',
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const intent = await groqService.classifyIntent('What is the weather?')
      expect(intent).toBe(UserIntent.OTHER)
    })

    it('should handle API errors gracefully', async () => {
      mockGroq.chat.completions.create.mockRejectedValue(new Error('API Error'))

      const intent = await groqService.classifyIntent('test')
      expect(intent).toBe(UserIntent.OTHER)
    })
  })

  describe('generateResponse', () => {
    it('should generate greeting response', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: 'Hello! How can I help you today?',
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const response = await groqService.generateResponse(
        DialogState.GREETING,
        { currentState: DialogState.GREETING }
      )

      expect(response).toBe('Hello! How can I help you today?')
      expect(mockGroq.chat.completions.create).toHaveBeenCalled()
    })

    it('should sanitize response for TTS', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: 'Hello! **Bold text** and 😀 emoji',
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const response = await groqService.generateResponse(
        DialogState.GREETING,
        { currentState: DialogState.GREETING }
      )

      expect(response).not.toContain('**')
      expect(response).not.toContain('😀')
    })

    it('should include context in booking confirmation', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: 'Your booking is confirmed!',
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const context: ConversationContext = {
        currentState: DialogState.BOOKING_CONFIRM,
        topic: 'KYC/Onboarding',
        dateTime: { date: '2024-01-15', time: '14:00' },
        bookingCode: 'KY-1234',
      }

      await groqService.generateResponse(DialogState.BOOKING_CONFIRM, context)

      const callArgs = mockGroq.chat.completions.create.mock.calls[0][0]
      expect(callArgs.messages.some((msg: any) => 
        msg.content.includes('KY-1234') || 
        msg.content.includes('KYC/Onboarding')
      )).toBe(true)
    })

    it('should handle API errors gracefully', async () => {
      mockGroq.chat.completions.create.mockRejectedValue(new Error('API Error'))

      const response = await groqService.generateResponse(
        DialogState.GREETING,
        { currentState: DialogState.GREETING }
      )

      expect(response).toContain("I'm sorry")
      expect(response).toContain("try again")
    })
  })

  describe('extractInformation', () => {
    it('should extract topic', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: JSON.stringify({ topic: 'KYC/Onboarding' }),
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const extracted = await groqService.extractInformation(
        'I want to discuss KYC',
        { topic: true }
      )

      expect(extracted.topic).toBe('KYC/Onboarding')
    })

    it('should extract date and time', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: JSON.stringify({
                dateTime: { date: '2024-01-15', time: '14:00' },
              }),
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const extracted = await groqService.extractInformation(
        'I want to book for January 15th at 2pm',
        { dateTime: true }
      )

      expect(extracted.dateTime).toEqual({ date: '2024-01-15', time: '14:00' })
    })

    it('should extract booking code', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: JSON.stringify({ bookingCode: 'KY-1234' }),
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const extracted = await groqService.extractInformation(
        'My booking code is KY-1234',
        { bookingCode: true }
      )

      expect(extracted.bookingCode).toBe('KY-1234')
    })

    it('should extract email', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: JSON.stringify({ email: 'user@example.com' }),
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const extracted = await groqService.extractInformation(
        'My email is user@example.com',
        { email: true }
      )

      expect(extracted.email).toBe('user@example.com')
    })

    it('should handle extraction errors gracefully', async () => {
      mockGroq.chat.completions.create.mockRejectedValue(new Error('API Error'))

      const extracted = await groqService.extractInformation('test', {
        topic: true,
      })

      expect(extracted).toEqual({})
    })
  })

  describe('conversation history', () => {
    it('should maintain conversation history', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: 'Response',
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      await groqService.generateResponse(
        DialogState.GREETING,
        { currentState: DialogState.GREETING },
        'Hello'
      )

      const history = groqService.getHistory()
      expect(history.length).toBeGreaterThan(0)
    })

    it('should limit history to MAX_HISTORY messages', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: 'Response',
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      // Add more than MAX_HISTORY messages
      for (let i = 0; i < 15; i++) {
        await groqService.generateResponse(
          DialogState.GREETING,
          { currentState: DialogState.GREETING },
          `Message ${i}`
        )
      }

      const history = groqService.getHistory()
      expect(history.length).toBeLessThanOrEqual(10)
    })

    it('should clear history', () => {
      groqService.clearHistory()
      const history = groqService.getHistory()
      expect(history.length).toBe(0)
    })
  })

  describe('state-specific prompts', () => {
    it('should generate appropriate prompt for BOOKING_ASK_TOPIC', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: 'Which topic would you like to discuss?',
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const response = await groqService.generateResponse(
        DialogState.BOOKING_ASK_TOPIC,
        { currentState: DialogState.BOOKING_ASK_TOPIC }
      )

      expect(response).toBeTruthy()
      const callArgs = mockGroq.chat.completions.create.mock.calls[0][0]
      expect(callArgs.messages.some((msg: any) => 
        msg.content.includes('topic') || 
        msg.content.includes('KYC/Onboarding')
      )).toBe(true)
    })

    it('should include alternate slots in OFFER_ALTERNATES prompt', async () => {
      mockGroq.chat.completions.create.mockResolvedValue({
        choices: [
          {
            message: {
              content: 'Here are alternate slots',
              role: 'assistant',
            },
            finish_reason: 'stop',
            index: 0,
          },
        ],
        created: Date.now(),
        id: 'test-id',
        model: 'test-model',
        object: 'chat.completion',
      } as any)

      const context: ConversationContext = {
        currentState: DialogState.BOOKING_OFFER_ALTERNATES,
        alternateSlots: [
          { date: '2024-01-15', time: '15:00' },
          { date: '2024-01-15', time: '16:00' },
        ],
      }

      await groqService.generateResponse(
        DialogState.BOOKING_OFFER_ALTERNATES,
        context
      )

      const callArgs = mockGroq.chat.completions.create.mock.calls[0][0]
      expect(callArgs.messages.some((msg: any) => 
        msg.content.includes('15:00') || 
        msg.content.includes('alternate')
      )).toBe(true)
    })
  })
})


