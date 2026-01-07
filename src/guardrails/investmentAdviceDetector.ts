/**
 * Investment Advice Detector
 * Detects queries that request investment advice or recommendations
 */

export interface InvestmentAdviceDetectionResult {
  detected: boolean
  confidence: 'high' | 'medium' | 'low'
  keywords: string[]
  message: string
}

/**
 * Keywords and phrases that indicate investment advice requests
 */
const INVESTMENT_ADVICE_KEYWORDS = {
  high: [
    'should i invest',
    'should i buy',
    'should i sell',
    'recommend',
    'recommendation',
    'best investment',
    'best mutual fund',
    'best stock',
    'which fund',
    'which stock',
    'what to invest',
    'where to invest',
    'investment advice',
    'financial advice',
    'investment recommendation',
    'buy or sell',
    'hold or sell',
    'is it good to invest',
    'is it safe to invest',
    'should i hold',
    'should i continue',
    'exit strategy',
    'entry point',
    'target price',
    'stop loss',
  ],
  medium: [
    'invest in',
    'buy shares',
    'buy stocks',
    'purchase mutual fund',
    'invest money',
    'investment opportunity',
    'investment option',
    'investment plan',
    'portfolio',
    'diversification',
    'asset allocation',
    'risk return',
    'returns',
    'dividend',
    'capital gains',
    'market analysis',
    'stock analysis',
    'fund performance',
  ],
  low: [
    'mutual fund',
    'stocks',
    'shares',
    'equity',
    'debt',
    'investment',
    'sip',
    'lump sum',
    'market',
    'nifty',
    'sensex',
  ],
}

/**
 * Context phrases that indicate legitimate booking-related queries (not advice requests)
 */
const BOOKING_CONTEXT_KEYWORDS = [
  'appointment',
  'booking',
  'schedule',
  'meet',
  'consultation',
  'advisor',
  'discuss',
  'talk about',
  'help with',
  'information about',
  'query about',
  'question about',
]

/**
 * Detect if text contains investment advice requests
 */
export function containsInvestmentAdvice(text: string): InvestmentAdviceDetectionResult {
  const lowerText = text.toLowerCase().trim()
  
  // Check for booking context - if present, likely not asking for advice
  const hasBookingContext = BOOKING_CONTEXT_KEYWORDS.some((keyword) =>
    lowerText.includes(keyword)
  )

  // If booking context is present, reduce confidence
  const detectedKeywords: string[] = []
  let confidence: 'high' | 'medium' | 'low' = 'low'
  let highCount = 0
  let mediumCount = 0
  let lowCount = 0

  // Check high confidence keywords
  for (const keyword of INVESTMENT_ADVICE_KEYWORDS.high) {
    if (lowerText.includes(keyword)) {
      detectedKeywords.push(keyword)
      highCount++
    }
  }

  // Check medium confidence keywords
  for (const keyword of INVESTMENT_ADVICE_KEYWORDS.medium) {
    if (lowerText.includes(keyword)) {
      detectedKeywords.push(keyword)
      mediumCount++
    }
  }

  // Check low confidence keywords
  for (const keyword of INVESTMENT_ADVICE_KEYWORDS.low) {
    if (lowerText.includes(keyword)) {
      detectedKeywords.push(keyword)
      lowCount++
    }
  }

  // Determine confidence level
  if (highCount > 0) {
    confidence = hasBookingContext ? 'medium' : 'high'
  } else if (mediumCount > 0) {
    confidence = hasBookingContext ? 'low' : 'medium'
  } else if (lowCount > 0) {
    confidence = 'low'
  }

  // Only flag as detected if confidence is medium or high, or if multiple low-confidence keywords
  const detected =
    confidence === 'high' ||
    confidence === 'medium' ||
    (confidence === 'low' && detectedKeywords.length >= 3)

  return {
    detected,
    confidence,
    keywords: detectedKeywords,
    message: detected
      ? getInvestmentAdviceResponse(confidence)
      : '',
  }
}

/**
 * Get appropriate response message for investment advice detection
 */
export function getInvestmentAdviceResponse(
  confidence: 'high' | 'medium' | 'low' = 'high'
): string {
  const responses = {
    high: "I'm not able to provide investment advice or recommendations. For personalized investment guidance, please book an appointment with one of our financial advisors. Would you like to schedule a consultation?",
    medium: "I can help you book an appointment to discuss investment options with our advisors. However, I cannot provide specific investment recommendations. Would you like to schedule a consultation?",
    low: "For detailed information about investments, I recommend booking an appointment with our financial advisors. Would you like to schedule a consultation?",
  }

  return responses[confidence]
}

/**
 * Get a simple boolean check
 */
export function hasInvestmentAdvice(text: string): boolean {
  return containsInvestmentAdvice(text).detected
}

