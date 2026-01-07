import { BookingTopic } from '../types/booking'
import { GroqService } from '../services/groqService'

/**
 * Topic Classification Utility
 * Maps user input to booking topics using keyword matching and LLM fallback
 */

// Keyword mappings for each topic
const TOPIC_KEYWORDS: Record<BookingTopic, string[]> = {
  [BookingTopic.KYC_ONBOARDING]: [
    'kyc',
    'know your customer',
    'onboarding',
    'on board',
    'account opening',
    'account setup',
    'new account',
    'verification',
    'identity verification',
  ],
  [BookingTopic.SIP_MANDATES]: [
    'sip',
    'systematic investment plan',
    'mandate',
    'mandates',
    'auto debit',
    'auto-debit',
    'recurring',
    'monthly investment',
    'sip setup',
  ],
  [BookingTopic.STATEMENTS_TAX_DOCS]: [
    'statement',
    'statements',
    'tax',
    'tax document',
    'tax documents',
    'form 16',
    'form16',
    'it return',
    'income tax',
    'account statement',
    'transaction history',
    'passbook',
  ],
  [BookingTopic.WITHDRAWALS_TIMELINES]: [
    'withdrawal',
    'withdrawals',
    'withdraw',
    'redemption',
    'redeem',
    'timeline',
    'timelines',
    'time frame',
    'processing time',
    'when will i get',
    'how long',
  ],
  [BookingTopic.ACCOUNT_CHANGES_NOMINEE]: [
    'nominee',
    'nomination',
    'change nominee',
    'update nominee',
    'account change',
    'account changes',
    'update account',
    'modify account',
    'change details',
    'update details',
    'profile update',
  ],
}

/**
 * Classify topic from user input
 * Uses keyword matching first, then LLM fallback if no match found
 */
export async function classifyTopic(
  userInput: string,
  groqService?: GroqService
): Promise<BookingTopic | null> {
  const normalizedInput = userInput.toLowerCase().trim()

  // Try keyword matching first
  for (const [topic, keywords] of Object.entries(TOPIC_KEYWORDS)) {
    for (const keyword of keywords) {
      if (normalizedInput.includes(keyword)) {
        return topic as BookingTopic
      }
    }
  }

  // If no keyword match and GroqService provided, use LLM fallback
  if (groqService) {
    try {
      const extracted = await groqService.extractInformation(userInput, {
        topic: true,
      })

      if (extracted.topic) {
        // Map extracted topic to enum
        const topicMap: Record<string, BookingTopic> = {
          'kyc/onboarding': BookingTopic.KYC_ONBOARDING,
          'sip/mandates': BookingTopic.SIP_MANDATES,
          'statements/tax docs': BookingTopic.STATEMENTS_TAX_DOCS,
          'withdrawals & timelines': BookingTopic.WITHDRAWALS_TIMELINES,
          'account changes/nominee': BookingTopic.ACCOUNT_CHANGES_NOMINEE,
        }

        const normalizedTopic = extracted.topic.toLowerCase()
        return topicMap[normalizedTopic] || null
      }
    } catch (error) {
      console.error('Error in LLM topic classification:', error)
    }
  }

  return null
}

/**
 * Get all available topics as an array
 */
export function getAvailableTopics(): BookingTopic[] {
  return Object.values(BookingTopic)
}

/**
 * Get topic display name
 */
export function getTopicDisplayName(topic: BookingTopic): string {
  return topic
}

/**
 * Check if a string is a valid topic
 */
export function isValidTopic(topic: string): boolean {
  return Object.values(BookingTopic).includes(topic as BookingTopic)
}

