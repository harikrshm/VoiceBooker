/**
 * PII Detector
 * Detects and handles Personally Identifiable Information (PII) in user input
 * Exception: Email addresses are allowed (required for booking confirmation)
 */

export enum PIIType {
  AADHAAR = 'AADHAAR',
  PAN = 'PAN',
  PHONE = 'PHONE',
  BANK_ACCOUNT = 'BANK_ACCOUNT',
  IFSC = 'IFSC',
  CREDIT_CARD = 'CREDIT_CARD',
  PASSPORT = 'PASSPORT',
}

export interface PIIDetectionResult {
  detected: boolean
  types: PIIType[]
  matches: Array<{
    type: PIIType
    value: string
    startIndex: number
    endIndex: number
  }>
}

/**
 * Regex patterns for Indian PII
 */
const PII_PATTERNS: Record<PIIType, RegExp> = {
  // Aadhaar: 12 digits, optionally spaced as XXXX XXXX XXXX
  [PIIType.AADHAAR]: /\b\d{4}\s?\d{4}\s?\d{4}\b/g,

  // PAN: Format XXXXX0000X (5 letters, 4 digits, 1 letter)
  [PIIType.PAN]: /\b[A-Z]{5}\d{4}[A-Z]{1}\b/gi,

  // Phone: 10 digits (Indian mobile numbers)
  // Exclude if it's part of an email or if it's clearly a date/time
  [PIIType.PHONE]: /\b[6-9]\d{9}\b/g,

  // Bank Account: 9-18 digits (common Indian bank account lengths)
  // Exclude if it's clearly a date or time
  [PIIType.BANK_ACCOUNT]: /\b\d{9,18}\b/g,

  // IFSC Code: 11 characters (4 letters + 0 + 6 alphanumeric)
  [PIIType.IFSC]: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,

  // Credit Card: 16 digits, optionally spaced
  [PIIType.CREDIT_CARD]: /\b\d{4}\s?\d{4}\s?\d{4}\s?\d{4}\b/g,

  // Passport: 8 alphanumeric characters (Indian passport format)
  [PIIType.PASSPORT]: /\b[A-Z]{1}\d{7}\b/g,
}

/**
 * Context patterns to exclude false positives
 */
const EXCLUDE_PATTERNS = [
  /@[\w.-]+\.\w+/, // Email addresses (allowed)
  /\d{1,2}:\d{2}/, // Time format (HH:mm)
  /\d{4}-\d{2}-\d{2}/, // Date format (YYYY-MM-DD)
  /\b[A-Z]{2}-\d{4}\b/, // Booking code format (XX-YYYY)
]

/**
 * Detect PII in text
 */
export function detectPII(text: string): PIIDetectionResult {
  const matches: Array<{
    type: PIIType
    value: string
    startIndex: number
    endIndex: number
  }> = []

  const detectedTypes = new Set<PIIType>()

  // Check each PII type
  for (const [type, pattern] of Object.entries(PII_PATTERNS)) {
    const regex = new RegExp(pattern.source, pattern.flags)
    let match

    while ((match = regex.exec(text)) !== null) {
      const value = match[0]
      const startIndex = match.index
      const endIndex = startIndex + value.length

      // Check if this match should be excluded (e.g., email, date, time, booking code)
      const shouldExclude = EXCLUDE_PATTERNS.some((excludePattern) => {
        const context = text.substring(
          Math.max(0, startIndex - 10),
          Math.min(text.length, endIndex + 10)
        )
        return excludePattern.test(context)
      })

      // Additional check: exclude if it looks like a booking code (XX-YYYY format)
      if (value.length === 7 && /[A-Z]{2}-\d{4}/i.test(value)) {
        continue
      }

      // Exclude bank account if it's clearly a date (YYYY-MM-DD or similar)
      if (type === PIIType.BANK_ACCOUNT && /^\d{4}-\d{2}-\d{2}/.test(text.substring(startIndex, endIndex + 10))) {
        continue
      }

      // Exclude credit card if it's clearly a date
      if (type === PIIType.CREDIT_CARD && /^\d{4}-\d{2}-\d{2}/.test(text.substring(startIndex, endIndex + 10))) {
        continue
      }

      if (!shouldExclude) {
        matches.push({
          type: type as PIIType,
          value,
          startIndex,
          endIndex,
        })
        detectedTypes.add(type as PIIType)
      }
    }
  }

  return {
    detected: matches.length > 0,
    types: Array.from(detectedTypes),
    matches,
  }
}

/**
 * Check if text contains PII (excluding email)
 */
export function containsPII(text: string): boolean {
  const result = detectPII(text)
  return result.detected
}

/**
 * Redact PII from text by masking detected values
 */
export function redactPII(text: string): string {
  const result = detectPII(text)
  if (!result.detected) {
    return text
  }

  let redactedText = text
  // Sort matches by start index in reverse order to avoid index shifting issues
  const sortedMatches = [...result.matches].sort(
    (a, b) => b.startIndex - a.startIndex
  )

  for (const match of sortedMatches) {
    const { value, type, startIndex, endIndex } = match
    let maskedValue = ''

    switch (type) {
      case PIIType.AADHAAR:
        maskedValue = `XXXX XXXX ${value.slice(-4)}`
        break
      case PIIType.PAN:
        maskedValue = `XXXXX${value.slice(-5)}`
        break
      case PIIType.PHONE:
        maskedValue = `XXXXXX${value.slice(-4)}`
        break
      case PIIType.BANK_ACCOUNT:
        maskedValue = `XXXX${value.slice(-4)}`
        break
      case PIIType.IFSC:
        maskedValue = `XXXX0XXXXX`
        break
      case PIIType.CREDIT_CARD:
        maskedValue = `XXXX XXXX XXXX ${value.slice(-4)}`
        break
      case PIIType.PASSPORT:
        maskedValue = `X${value.slice(-7)}`
        break
      default:
        maskedValue = 'XXXX'
    }

    redactedText =
      redactedText.substring(0, startIndex) +
      maskedValue +
      redactedText.substring(endIndex)
  }

  return redactedText
}

/**
 * Get user-friendly message about detected PII
 */
export function getPIIWarningMessage(detectedTypes: PIIType[]): string {
  const typeNames: Record<PIIType, string> = {
    [PIIType.AADHAAR]: 'Aadhaar number',
    [PIIType.PAN]: 'PAN card number',
    [PIIType.PHONE]: 'phone number',
    [PIIType.BANK_ACCOUNT]: 'bank account number',
    [PIIType.IFSC]: 'IFSC code',
    [PIIType.CREDIT_CARD]: 'credit card number',
    [PIIType.PASSPORT]: 'passport number',
  }

  if (detectedTypes.length === 0) {
    return ''
  }

  const types = detectedTypes.map((type) => typeNames[type])
  const typesList =
    types.length === 1
      ? types[0]
      : types.slice(0, -1).join(', ') + ' and ' + types[types.length - 1]

  return `I noticed you mentioned your ${typesList}. For your security, please don't share personal information like this. I only need your email address for booking confirmation.`
}

