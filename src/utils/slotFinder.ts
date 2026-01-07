/**
 * Slot Finder Utility
 * Provides functions for finding available slots using SlotManager
 */

import { SlotManager } from '../services/slotManager'

/**
 * Check if a specific slot is available
 * Uses SlotManager for fast hashmap lookup
 */
export async function isSlotAvailable(
  date: string,
  time: string,
  slotManager?: SlotManager | null
): Promise<boolean> {
  try {
    if (!slotManager) {
      console.warn('SlotManager not provided, slot availability check may be slow')
      // Fallback: would need to query Supabase directly
      // For now, return false to be safe
      return false
    }

    return await slotManager.isSlotAvailable(date, time)
  } catch (error) {
    console.error('Error in isSlotAvailable:', error)
    return false
  }
}

/**
 * Find alternate available slots near the preferred time
 * Returns up to maxSlots slots closest to the preferred time
 */
export async function findAlternateSlots(
  preferredDate: string,
  preferredTime: string,
  maxSlots: number = 2,
  slotManager?: SlotManager | null
): Promise<Array<{ date: string; time: string }>> {
  try {
    if (!slotManager) {
      console.warn('SlotManager not provided, alternate slot search may be slow')
      return []
    }

    return await slotManager.findAlternateSlots(preferredDate, preferredTime, maxSlots)
  } catch (error) {
    console.error('Error finding alternate slots:', error)
    return []
  }
}

/**
 * Get all available slots for a given date
 * Uses SlotManager to search through hashmap
 */
export async function getAvailableSlotsForDate(
  date: string,
  slotManager?: SlotManager | null
): Promise<Array<{ date: string; time: string }>> {
  try {
    if (!slotManager) {
      console.warn('SlotManager not provided')
      return []
    }

    const availableSlots: Array<{ date: string; time: string }> = []

    // Check all time slots for the date
    for (let hour = 9; hour < 18; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const time = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
        if (await slotManager.isSlotAvailable(date, time)) {
          availableSlots.push({ date, time })
        }
      }
    }

    return availableSlots
  } catch (error) {
    console.error('Error getting available slots:', error)
    return []
  }
}
