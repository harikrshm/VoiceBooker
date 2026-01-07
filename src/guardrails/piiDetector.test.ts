import {
  detectPII,
  containsPII,
  redactPII,
  getPIIWarningMessage,
  PIIType,
} from './piiDetector'

describe('PII Detector', () => {
  describe('detectPII', () => {
    it('should detect Aadhaar number', () => {
      const result = detectPII('My Aadhaar is 1234 5678 9012')
      expect(result.detected).toBe(true)
      expect(result.types).toContain(PIIType.AADHAAR)
    })

    it('should detect Aadhaar without spaces', () => {
      const result = detectPII('Aadhaar: 123456789012')
      expect(result.detected).toBe(true)
      expect(result.types).toContain(PIIType.AADHAAR)
    })

    it('should detect PAN card number', () => {
      const result = detectPII('My PAN is ABCDE1234F')
      expect(result.detected).toBe(true)
      expect(result.types).toContain(PIIType.PAN)
    })

    it('should detect phone number', () => {
      const result = detectPII('Call me at 9876543210')
      expect(result.detected).toBe(true)
      expect(result.types).toContain(PIIType.PHONE)
    })

    it('should detect bank account number', () => {
      const result = detectPII('Account number is 1234567890123456')
      expect(result.detected).toBe(true)
      expect(result.types).toContain(PIIType.BANK_ACCOUNT)
    })

    it('should detect IFSC code', () => {
      const result = detectPII('IFSC code is SBIN0001234')
      expect(result.detected).toBe(true)
      expect(result.types).toContain(PIIType.IFSC)
    })

    it('should detect credit card number', () => {
      const result = detectPII('Card: 1234 5678 9012 3456')
      expect(result.detected).toBe(true)
      expect(result.types).toContain(PIIType.CREDIT_CARD)
    })

    it('should detect passport number', () => {
      const result = detectPII('Passport: A1234567')
      expect(result.detected).toBe(true)
      expect(result.types).toContain(PIIType.PASSPORT)
    })

    it('should detect multiple PII types', () => {
      const result = detectPII('PAN: ABCDE1234F, Phone: 9876543210')
      expect(result.detected).toBe(true)
      expect(result.types.length).toBeGreaterThan(1)
      expect(result.types).toContain(PIIType.PAN)
      expect(result.types).toContain(PIIType.PHONE)
    })

    it('should not detect email addresses', () => {
      const result = detectPII('My email is user@example.com')
      expect(result.detected).toBe(false)
    })

    it('should not detect booking codes', () => {
      const result = detectPII('My booking code is KY-1234')
      expect(result.detected).toBe(false)
    })

    it('should not detect dates', () => {
      const result = detectPII('Date: 2024-01-15')
      expect(result.detected).toBe(false)
    })

    it('should not detect times', () => {
      const result = detectPII('Time: 14:30')
      expect(result.detected).toBe(false)
    })

    it('should return empty result for text without PII', () => {
      const result = detectPII('Hello, I want to book an appointment')
      expect(result.detected).toBe(false)
      expect(result.types).toHaveLength(0)
      expect(result.matches).toHaveLength(0)
    })
  })

  describe('containsPII', () => {
    it('should return true when PII is detected', () => {
      expect(containsPII('My Aadhaar is 1234 5678 9012')).toBe(true)
    })

    it('should return false when no PII is detected', () => {
      expect(containsPII('I want to book an appointment')).toBe(false)
    })

    it('should return false for email addresses', () => {
      expect(containsPII('Email: user@example.com')).toBe(false)
    })
  })

  describe('redactPII', () => {
    it('should redact Aadhaar number', () => {
      const result = redactPII('My Aadhaar is 1234 5678 9012')
      expect(result).toContain('XXXX XXXX')
      expect(result).not.toContain('1234 5678')
    })

    it('should redact PAN card number', () => {
      const result = redactPII('PAN: ABCDE1234F')
      expect(result).toContain('XXXXX')
      expect(result).not.toContain('ABCDE1234F')
    })

    it('should redact phone number', () => {
      const result = redactPII('Phone: 9876543210')
      expect(result).toContain('XXXX')
      expect(result).not.toContain('9876543210')
    })

    it('should redact multiple PII types', () => {
      const result = redactPII('PAN: ABCDE1234F, Phone: 9876543210')
      expect(result).not.toContain('ABCDE1234F')
      expect(result).not.toContain('9876543210')
    })

    it('should return original text if no PII detected', () => {
      const text = 'I want to book an appointment'
      expect(redactPII(text)).toBe(text)
    })

    it('should preserve email addresses', () => {
      const result = redactPII('Email: user@example.com, PAN: ABCDE1234F')
      expect(result).toContain('user@example.com')
      expect(result).not.toContain('ABCDE1234F')
    })
  })

  describe('getPIIWarningMessage', () => {
    it('should generate warning for single PII type', () => {
      const message = getPIIWarningMessage([PIIType.AADHAAR])
      expect(message).toContain('Aadhaar number')
      expect(message).toContain("don't share")
    })

    it('should generate warning for multiple PII types', () => {
      const message = getPIIWarningMessage([PIIType.PAN, PIIType.PHONE])
      expect(message).toContain('PAN card number')
      expect(message).toContain('phone number')
    })

    it('should return empty string for no PII types', () => {
      expect(getPIIWarningMessage([])).toBe('')
    })
  })
})

