/**
 * Date Range Calculator Utility
 * 
 * Calculates date ranges for SlotManager initialization.
 * Used to determine the date range for loading booking and waitlist data.
 */

import { DateRange } from '@/types/slotManager'

/**
 * Calculate date range for SlotManager initialization
 * 
 * If a preferred date is provided, returns ±7 days around that date.
 * Otherwise, returns today to +30 days (default range).
 * 
 * @param preferredDate - Optional preferred date in YYYY-MM-DD format
 * @returns DateRange with start and end dates in YYYY-MM-DD format
 */
export function calculateDateRange(preferredDate?: string): DateRange {
  const today = new Date()
  const todayStr = today.toISOString().split('T')[0]

  if (preferredDate) {
    // Use preferred date ±7 days
    const prefDate = new Date(preferredDate)
    const startDate = new Date(prefDate)
    startDate.setDate(startDate.getDate() - 7)
    const endDate = new Date(prefDate)
    endDate.setDate(endDate.getDate() + 7)

    return {
      start: startDate.toISOString().split('T')[0],
      end: endDate.toISOString().split('T')[0],
    }
  }

  // Default: next 30 days
  const endDate = new Date(today)
  endDate.setDate(endDate.getDate() + 30)

  return {
    start: todayStr,
    end: endDate.toISOString().split('T')[0],
  }
}

