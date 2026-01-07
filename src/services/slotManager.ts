/**
 * SlotManager Service
 * 
 * Manages in-memory hashmap for fast slot availability lookups.
 * Syncs with Supabase database for persistence.
 * 
 * Architecture:
 * - Queries Supabase once at initialization to build hashmap
 * - Uses hashmap for all availability checks (O(1) lookups)
 * - Updates Supabase first, then updates hashmap to keep in sync
 * 
 * Hashmap Key Format:
 * - Format: "YYYY-MM-DD HH:mm" (e.g., "2026-01-15 14:00")
 * - This format ensures unique identification of each time slot
 * - Keys are case-sensitive and must match exactly for lookups
 */

import { supabase, Booking, WaitlistEntry } from '../lib/supabase'
import {
  SlotData,
  BookingData,
  WaitlistEntryData,
  DateRange,
  SlotAvailabilityResult,
  AlternateSlot,
} from '../types/slotManager'

/**
 * SlotManager Class
 * Manages in-memory hashmap for slot availability
 * 
 * Each instance is per-conversation and should be cleared when conversation ends.
 */
export class SlotManager {
  /**
   * Hashmap: Key = "YYYY-MM-DD HH:mm", Value = SlotData
   * Example: "2026-01-15 14:00" -> { booking: {...}, waitlist: [...] }
   */
  private slotMap: Map<string, SlotData> = new Map()
  
  /**
   * Booking code lookup map for faster code-based searches
   * Maps booking_code -> { date, time } for quick slot location
   */
  private bookingsByCode: Map<string, { date: string; time: string }> = new Map()
  
  /**
   * Current date range loaded in hashmap
   * Used to determine if re-initialization is needed for new date ranges
   */
  private dateRange: DateRange | null = null

  /**
   * Initialize hashmap by querying Supabase for bookings and waitlist in date range
   * 
   * This method:
   * 1. Queries Supabase for active bookings in the date range
   * 2. Queries Supabase for waitlist entries in the date range
   * 3. Builds the hashmap with all retrieved data
   * 
   * @param dateRange - Date range to load data for (start and end dates in YYYY-MM-DD format)
   * @throws Error if Supabase queries fail
   */
  async initialize(dateRange: DateRange): Promise<void> {
    try {
      this.dateRange = dateRange
      this.slotMap.clear()
      this.bookingsByCode.clear()

      // Query active bookings in date range
      const { data: bookings, error: bookingsError } = await supabase
        .from('bookings')
        .select('*')
        .eq('status', 'active')
        .gte('date', dateRange.start)
        .lte('date', dateRange.end)

      if (bookingsError) {
        console.error('Error querying bookings:', bookingsError)
        throw new Error(`Failed to load bookings: ${bookingsError.message}`)
      }

      // Query waitlist entries in date range
      const { data: waitlistEntries, error: waitlistError } = await supabase
        .from('waitlist')
        .select('*')
        .gte('date', dateRange.start)
        .lte('date', dateRange.end)

      if (waitlistError) {
        console.error('Error querying waitlist:', waitlistError)
        throw new Error(`Failed to load waitlist: ${waitlistError.message}`)
      }

      // Build hashmap from bookings
      if (bookings) {
        for (const booking of bookings) {
          const key = this.getSlotKey(booking.date, booking.time)
          const bookingData: BookingData = {
            booking_code: booking.booking_code,
            topic: booking.topic,
            user_email: booking.user_email,
            status: booking.status as 'active' | 'cancelled',
          }

          // Initialize slot if not exists
          if (!this.slotMap.has(key)) {
            this.slotMap.set(key, { booking: null, waitlist: [] })
          }

          const slotData = this.slotMap.get(key)!
          slotData.booking = bookingData
          this.bookingsByCode.set(booking.booking_code, {
            date: booking.date,
            time: booking.time,
          })
        }
      }

      // Add waitlist entries to hashmap
      if (waitlistEntries) {
        for (const entry of waitlistEntries) {
          const key = this.getSlotKey(entry.date, entry.time)
          const waitlistData: WaitlistEntryData = {
            id: entry.id,
            user_email: entry.user_email,
            topic: entry.topic,
            position: entry.position,
          }

          // Initialize slot if not exists
          if (!this.slotMap.has(key)) {
            this.slotMap.set(key, { booking: null, waitlist: [] })
          }

          const slotData = this.slotMap.get(key)!
          slotData.waitlist.push(waitlistData)
          // Sort waitlist by position
          slotData.waitlist.sort((a, b) => a.position - b.position)
        }
      }

    } catch (error) {
      console.error('Error initializing SlotManager:', error)
      throw error
    }
  }

  /**
   * Get hashmap key from date and time
   * 
   * Key Format: "YYYY-MM-DD HH:mm"
   * Example: getSlotKey("2026-01-15", "14:00") returns "2026-01-15 14:00"
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format (24-hour)
   * @returns Hashmap key string
   */
  private getSlotKey(date: string, time: string): string {
    return `${date} ${time}`
  }

  /**
   * Check if a slot is available
   * 
   * Uses hashmap lookup for O(1) performance if slot is in hashmap.
   * Falls back to Supabase query if slot is not in hashmap (e.g., outside loaded range).
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   * @returns Promise<boolean> - true if slot is available, false if booked
   */
  async isSlotAvailable(date: string, time: string): Promise<boolean> {
    const key = this.getSlotKey(date, time)
    const slotData = this.slotMap.get(key)

    // If slot is in hashmap, use hashmap data (fast O(1) lookup)
    if (slotData) {
      return slotData.booking === null || slotData.booking.status === 'cancelled'
    }

    // If slot not in hashmap, check Supabase (might be outside loaded range or not yet loaded)
    // This prevents false positives where hashmap assumes available but Supabase has booking
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select('id')
        .eq('date', date)
        .eq('time', time)
        .eq('status', 'active')
        .single()

      if (error && error.code !== 'PGRST116') {
        // PGRST116 is "not found" which means slot is available
        // Other errors are unexpected, log and return false (safe default)
        console.error('Error checking slot availability in Supabase:', error)
        return false
      }

      // Slot is available if no active booking found
      return !data
    } catch (error) {
      console.error('Exception checking slot availability in Supabase:', error)
      return false // Safe default: assume booked if error
    }
  }

  /**
   * Find alternate available slots near the preferred time
   * 
   * Searches hashmap for available slots, prioritizing same day,
   * then adjacent days. Returns slots sorted by distance from preferred time.
   * 
   * @param preferredDate - Preferred date in YYYY-MM-DD format
   * @param preferredTime - Preferred time in HH:mm format
   * @param count - Maximum number of alternate slots to return (default: 2)
   * @returns Promise<Array> of available slots sorted by proximity to preferred time
   */
  async findAlternateSlots(
    preferredDate: string,
    preferredTime: string,
    count: number = 2
  ): Promise<Array<{ date: string; time: string }>> {
    const [prefHour, prefMinute] = preferredTime.split(':').map(Number)
    const preferredMinutes = prefHour * 60 + prefMinute

    const alternates: AlternateSlot[] = []

    // Search same day first
    for (let hour = 9; hour < 18; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
        if (await this.isSlotAvailable(preferredDate, timeStr)) {
          const slotMinutes = hour * 60 + minute
          const distance = Math.abs(slotMinutes - preferredMinutes)
          alternates.push({
            date: preferredDate,
            time: timeStr,
            distance,
          })
        }
      }
    }

    // If not enough slots on same day, search adjacent days
    if (alternates.length < count && this.dateRange) {
      const prefDate = new Date(preferredDate)
      
      // Check next day
      const nextDay = new Date(prefDate)
      nextDay.setDate(nextDay.getDate() + 1)
      const nextDayStr = nextDay.toISOString().split('T')[0]

      if (nextDayStr <= this.dateRange.end) {
        for (let hour = 9; hour < 18; hour++) {
          for (let minute = 0; minute < 60; minute += 30) {
            const timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
            if (await this.isSlotAvailable(nextDayStr, timeStr)) {
              const slotMinutes = hour * 60 + minute
              const distance = Math.abs(slotMinutes - preferredMinutes) + 1440 // Add day penalty
              alternates.push({
                date: nextDayStr,
                time: timeStr,
                distance,
              })
            }
          }
        }
      }

      // Check previous day
      const prevDay = new Date(prefDate)
      prevDay.setDate(prevDay.getDate() - 1)
      const prevDayStr = prevDay.toISOString().split('T')[0]

      if (prevDayStr >= this.dateRange.start) {
        for (let hour = 9; hour < 18; hour++) {
          for (let minute = 0; minute < 60; minute += 30) {
            const timeStr = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
            if (this.isSlotAvailable(prevDayStr, timeStr)) {
              const slotMinutes = hour * 60 + minute
              const distance = Math.abs(slotMinutes - preferredMinutes) + 1440 // Add day penalty
              alternates.push({
                date: prevDayStr,
                time: timeStr,
                distance,
              })
            }
          }
        }
      }
    }

    // Sort by distance and return top N
    alternates.sort((a, b) => a.distance - b.distance)
    return alternates.slice(0, count).map(({ date, time }) => ({ date, time }))
  }

  /**
   * Add booking to hashmap
   * 
   * Called after successful Supabase insert to keep hashmap in sync.
   * Updates the hashmap key "YYYY-MM-DD HH:mm" with booking data.
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   * @param booking - Booking data to store
   */
  addBooking(date: string, time: string, booking: BookingData): void {
    const key = this.getSlotKey(date, time)

    // Initialize slot if not exists
    if (!this.slotMap.has(key)) {
      this.slotMap.set(key, { booking: null, waitlist: [] })
    }

    const slotData = this.slotMap.get(key)!
    slotData.booking = booking
    this.bookingsByCode.set(booking.booking_code, { date, time })

  }

  /**
   * Remove booking from hashmap (set to null)
   * 
   * Called after successful Supabase update (cancel) or delete.
   * Sets the booking to null, making the slot available again.
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   */
  removeBooking(date: string, time: string): void {
    const key = this.getSlotKey(date, time)
    const slotData = this.slotMap.get(key)

    if (slotData && slotData.booking) {
      this.bookingsByCode.delete(slotData.booking.booking_code)
      slotData.booking = null
    }
  }

  /**
   * Add waitlist entry to hashmap
   * 
   * Called after successful Supabase insert to keep hashmap in sync.
   * Adds entry to the waitlist array for the slot.
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   * @param entry - Waitlist entry data
   */
  addToWaitlist(date: string, time: string, entry: WaitlistEntryData): void {
    const key = this.getSlotKey(date, time)

    // Initialize slot if not exists
    if (!this.slotMap.has(key)) {
      this.slotMap.set(key, { booking: null, waitlist: [] })
    }

    const slotData = this.slotMap.get(key)!
    slotData.waitlist.push(entry)
    // Sort by position
    slotData.waitlist.sort((a, b) => a.position - b.position)

  }

  /**
   * Remove waitlist entry from hashmap
   * 
   * Called after successful Supabase delete to keep hashmap in sync.
   * Removes entry from the waitlist array for the slot.
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   * @param entryId - ID of waitlist entry to remove
   */
  removeFromWaitlist(date: string, time: string, entryId: string): void {
    const key = this.getSlotKey(date, time)
    const slotData = this.slotMap.get(key)

    if (slotData) {
      slotData.waitlist = slotData.waitlist.filter((entry) => entry.id !== entryId)
    }
  }

  /**
   * Get booking by code from hashmap
   * 
   * Uses booking code lookup map for fast access.
   * Returns null if not found in hashmap (should fallback to Supabase query).
   * 
   * @param code - Booking code in XX-YYYY format
   * @returns Booking data or null if not found
   */
  getBookingByCode(code: string): BookingData | null {
    const slotInfo = this.bookingsByCode.get(code)
    if (!slotInfo) {
      return null
    }

    const key = this.getSlotKey(slotInfo.date, slotInfo.time)
    const slotData = this.slotMap.get(key)
    
    return slotData?.booking || null
  }

  /**
   * Get waitlist entries for a slot
   * 
   * Returns all waitlist entries for the specified slot from hashmap.
   * Entries are sorted by position.
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   * @returns Array of waitlist entries, sorted by position
   */
  getWaitlistForSlot(date: string, time: string): WaitlistEntryData[] {
    const key = this.getSlotKey(date, time)
    const slotData = this.slotMap.get(key)
    
    return slotData?.waitlist || []
  }

  /**
   * Get slot data for a specific date/time
   * 
   * Returns the complete SlotData (booking + waitlist) for a slot.
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   * @returns SlotData or null if slot not in hashmap
   */
  getSlotData(date: string, time: string): SlotData | null {
    const key = this.getSlotKey(date, time)
    return this.slotMap.get(key) || null
  }

  /**
   * Clear hashmap (for conversation end or reset)
   * 
   * Removes all data from hashmap and resets date range.
   * Should be called when conversation ends to free memory.
   */
  clear(): void {
    this.slotMap.clear()
    this.bookingsByCode.clear()
    this.dateRange = null
  }

  /**
   * Get current date range loaded in hashmap
   * 
   * @returns DateRange or null if not initialized
   */
  getDateRange(): DateRange | null {
    return this.dateRange
  }

  /**
   * Get hashmap size for debugging
   * 
   * @returns Number of slots in hashmap
   */
  getSize(): number {
    return this.slotMap.size
  }
}
