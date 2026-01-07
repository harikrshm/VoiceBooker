import {
  containsInvestmentAdvice,
  hasInvestmentAdvice,
  getInvestmentAdviceResponse,
} from './investmentAdviceDetector'

describe('Investment Advice Detector', () => {
  describe('containsInvestmentAdvice', () => {
    it('should detect high confidence investment advice requests', () => {
      const result = containsInvestmentAdvice('Should I invest in mutual funds?')
      expect(result.detected).toBe(true)
      expect(result.confidence).toBe('high')
      expect(result.keywords.length).toBeGreaterThan(0)
    })

    it('should detect recommendation requests', () => {
      const result = containsInvestmentAdvice('Can you recommend a good mutual fund?')
      expect(result.detected).toBe(true)
      expect(result.confidence).toBe('high')
    })

    it('should detect "should I buy" queries', () => {
      const result = containsInvestmentAdvice('Should I buy this stock?')
      expect(result.detected).toBe(true)
      expect(result.confidence).toBe('high')
    })

    it('should detect "best investment" queries', () => {
      const result = containsInvestmentAdvice('What is the best investment option?')
      expect(result.detected).toBe(true)
      expect(result.confidence).toBe('high')
    })

    it('should detect medium confidence queries', () => {
      const result = containsInvestmentAdvice('I want to invest in mutual funds')
      expect(result.detected).toBe(true)
      expect(result.confidence).toBe('medium')
    })

    it('should reduce confidence when booking context is present', () => {
      const result = containsInvestmentAdvice(
        'I want to book an appointment to discuss investment options'
      )
      // Should have lower confidence due to booking context
      expect(result.confidence).toBe('low')
    })

    it('should not detect legitimate booking queries', () => {
      const result = containsInvestmentAdvice(
        'I want to book an appointment to discuss SIP'
      )
      expect(result.detected).toBe(false)
    })

    it('should not detect queries about booking appointments', () => {
      const result = containsInvestmentAdvice(
        'Can I schedule a meeting to talk about mutual funds?'
      )
      expect(result.detected).toBe(false)
    })

    it('should detect multiple investment keywords', () => {
      const result = containsInvestmentAdvice(
        'I want investment advice on mutual funds and stocks'
      )
      expect(result.detected).toBe(true)
      expect(result.keywords.length).toBeGreaterThan(1)
    })

    it('should return false for non-investment queries', () => {
      const result = containsInvestmentAdvice('I want to book an appointment')
      expect(result.detected).toBe(false)
    })

    it('should return false for KYC queries', () => {
      const result = containsInvestmentAdvice('I need help with KYC onboarding')
      expect(result.detected).toBe(false)
    })

    it('should return false for statement queries', () => {
      const result = containsInvestmentAdvice('I need my account statement')
      expect(result.detected).toBe(false)
    })
  })

  describe('hasInvestmentAdvice', () => {
    it('should return true for investment advice queries', () => {
      expect(hasInvestmentAdvice('Should I invest in stocks?')).toBe(true)
    })

    it('should return false for booking queries', () => {
      expect(hasInvestmentAdvice('I want to book an appointment')).toBe(false)
    })
  })

  describe('getInvestmentAdviceResponse', () => {
    it('should return high confidence response', () => {
      const response = getInvestmentAdviceResponse('high')
      expect(response).toContain("I'm not able to provide investment advice")
      expect(response).toContain('book an appointment')
    })

    it('should return medium confidence response', () => {
      const response = getInvestmentAdviceResponse('medium')
      expect(response).toContain('book an appointment')
      expect(response).toContain('cannot provide specific investment recommendations')
    })

    it('should return low confidence response', () => {
      const response = getInvestmentAdviceResponse('low')
      expect(response).toContain('booking an appointment')
      expect(response).toContain('financial advisors')
    })

    it('should default to high confidence', () => {
      const response = getInvestmentAdviceResponse()
      expect(response).toContain("I'm not able to provide investment advice")
    })
  })

  describe('edge cases', () => {
    it('should handle empty string', () => {
      const result = containsInvestmentAdvice('')
      expect(result.detected).toBe(false)
    })

    it('should handle text with only investment keywords but booking context', () => {
      const result = containsInvestmentAdvice(
        'I want to schedule an appointment about mutual funds'
      )
      expect(result.detected).toBe(false)
    })

    it('should detect investment-related queries', () => {
      const result = containsInvestmentAdvice('what should i invest in?')
      expect(result.detected).toBe(true)
    })
  })
})

