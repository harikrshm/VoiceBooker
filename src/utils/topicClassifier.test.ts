import {
  classifyTopic,
  getAvailableTopics,
  getTopicDisplayName,
  isValidTopic,
} from './topicClassifier'
import { BookingTopic } from '../types/booking'
import { GroqService } from '../services/groqService'

// Mock GroqService
jest.mock('../services/groqService')

describe('Topic Classifier', () => {
  describe('classifyTopic', () => {
    it('should classify KYC/Onboarding from keywords', async () => {
      const result = await classifyTopic('I need help with KYC')
      expect(result).toBe(BookingTopic.KYC_ONBOARDING)
    })

    it('should classify SIP/Mandates from keywords', async () => {
      const result = await classifyTopic('I want to set up a SIP')
      expect(result).toBe(BookingTopic.SIP_MANDATES)
    })

    it('should classify Statements/Tax Docs from keywords', async () => {
      const result = await classifyTopic('I need my tax documents')
      expect(result).toBe(BookingTopic.STATEMENTS_TAX_DOCS)
    })

    it('should classify Withdrawals & Timelines from keywords', async () => {
      const result = await classifyTopic('When can I withdraw my money?')
      expect(result).toBe(BookingTopic.WITHDRAWALS_TIMELINES)
    })

    it('should classify Account Changes/Nominee from keywords', async () => {
      const result = await classifyTopic('I want to update my nominee')
      expect(result).toBe(BookingTopic.ACCOUNT_CHANGES_NOMINEE)
    })

    it('should handle case-insensitive matching', async () => {
      const result = await classifyTopic('KYC VERIFICATION')
      expect(result).toBe(BookingTopic.KYC_ONBOARDING)
    })

    it('should return null for unrecognized topics without LLM', async () => {
      const result = await classifyTopic('random text')
      expect(result).toBeNull()
    })

    it('should use LLM fallback when GroqService provided', async () => {
      const mockGroqService = {
        extractInformation: jest.fn().mockResolvedValue({
          topic: 'KYC/Onboarding',
        }),
      } as unknown as GroqService

      // Use input that doesn't match any keywords
      const result = await classifyTopic('xyz abc random text', mockGroqService)
      expect(result).toBe(BookingTopic.KYC_ONBOARDING)
      expect(mockGroqService.extractInformation).toHaveBeenCalled()
    })

    it('should handle LLM errors gracefully', async () => {
      const mockGroqService = {
        extractInformation: jest.fn().mockRejectedValue(new Error('API Error')),
      } as unknown as GroqService

      const result = await classifyTopic('unknown topic', mockGroqService)
      expect(result).toBeNull()
    })
  })

  describe('getAvailableTopics', () => {
    it('should return all available topics', () => {
      const topics = getAvailableTopics()
      expect(topics).toHaveLength(5)
      expect(topics).toContain(BookingTopic.KYC_ONBOARDING)
      expect(topics).toContain(BookingTopic.SIP_MANDATES)
      expect(topics).toContain(BookingTopic.STATEMENTS_TAX_DOCS)
      expect(topics).toContain(BookingTopic.WITHDRAWALS_TIMELINES)
      expect(topics).toContain(BookingTopic.ACCOUNT_CHANGES_NOMINEE)
    })
  })

  describe('getTopicDisplayName', () => {
    it('should return display name for topic', () => {
      expect(getTopicDisplayName(BookingTopic.KYC_ONBOARDING)).toBe('KYC/Onboarding')
      expect(getTopicDisplayName(BookingTopic.SIP_MANDATES)).toBe('SIP/Mandates')
    })
  })

  describe('isValidTopic', () => {
    it('should return true for valid topics', () => {
      expect(isValidTopic('KYC/Onboarding')).toBe(true)
      expect(isValidTopic('SIP/Mandates')).toBe(true)
    })

    it('should return false for invalid topics', () => {
      expect(isValidTopic('Invalid Topic')).toBe(false)
      expect(isValidTopic('')).toBe(false)
    })
  })
})

