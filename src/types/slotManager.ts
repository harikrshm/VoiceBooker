/**
 * SlotManager Types
 * Defines data structures for in-memory hashmap management
 */

/**
 * Booking data stored in hashmap
 */
export interface BookingData {
  booking_code: string
  topic: string
  user_email: string
  status: 'active' | 'cancelled'
}

/**
 * Waitlist entry data stored in hashmap
 */
export interface WaitlistEntryData {
  id: string
  user_email: string
  topic: string
  position: number
}

/**
 * Slot data structure in hashmap
 * Each slot can have one booking (or null if available) and multiple waitlist entries
 */
export interface SlotData {
  booking: BookingData | null
  waitlist: WaitlistEntryData[]
}

/**
 * Date range for querying Supabase
 */
export interface DateRange {
  start: string  // YYYY-MM-DD format
  end: string    // YYYY-MM-DD format
}

/**
 * Result of hashmap lookup operations
 */
export interface SlotAvailabilityResult {
  available: boolean
  booking?: BookingData | null
  waitlistCount: number
}

/**
 * Alternate slot suggestion
 */
export interface AlternateSlot {
  date: string  // YYYY-MM-DD
  time: string  // HH:mm
  distance: number  // Minutes from requested time
}

