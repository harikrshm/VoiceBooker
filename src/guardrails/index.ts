/**
 * Guardrails Middleware
 * Combines PII detection and investment advice detection
 */

import {
  detectPII,
  containsPII,
  redactPII,
  getPIIWarningMessage,
  PIIType,
  PIIDetectionResult,
} from './piiDetector'
import {
  containsInvestmentAdvice,
  hasInvestmentAdvice,
  getInvestmentAdviceResponse,
  InvestmentAdviceDetectionResult,
} from './investmentAdviceDetector'

export interface GuardrailResult {
  passed: boolean
  piiDetected: boolean
  investmentAdviceDetected: boolean
  piiTypes: PIIType[]
  investmentAdviceResult?: InvestmentAdviceDetectionResult
  warningMessage?: string
  redactedText?: string
}

/**
 * Combined guardrail check
 * Checks for both PII and investment advice
 */
export function checkGuardrails(text: string): GuardrailResult {
  // Check for PII
  const piiResult = detectPII(text)
  const piiDetected = piiResult.detected

  // Check for investment advice
  const investmentAdviceResult = containsInvestmentAdvice(text)
  const investmentAdviceDetected = investmentAdviceResult.detected

  // Determine if guardrails passed
  const passed = !piiDetected && !investmentAdviceDetected

  // Build warning message
  let warningMessage = ''
  if (piiDetected && investmentAdviceDetected) {
    warningMessage = `${getPIIWarningMessage(piiResult.types)} Also, ${investmentAdviceResult.message}`
  } else if (piiDetected) {
    warningMessage = getPIIWarningMessage(piiResult.types)
  } else if (investmentAdviceDetected) {
    warningMessage = investmentAdviceResult.message
  }

  // Redact PII if detected
  const redactedText = piiDetected ? redactPII(text) : undefined

  return {
    passed,
    piiDetected,
    investmentAdviceDetected,
    piiTypes: piiResult.types,
    investmentAdviceResult: investmentAdviceDetected
      ? investmentAdviceResult
      : undefined,
    warningMessage: warningMessage || undefined,
    redactedText,
  }
}

/**
 * Quick check - returns boolean
 */
export function passesGuardrails(text: string): boolean {
  return checkGuardrails(text).passed
}

// Re-export all functions for convenience
export {
  detectPII,
  containsPII,
  redactPII,
  getPIIWarningMessage,
  PIIType,
  containsInvestmentAdvice,
  hasInvestmentAdvice,
  getInvestmentAdviceResponse,
}

export type { PIIDetectionResult, InvestmentAdviceDetectionResult }

