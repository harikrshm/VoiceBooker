import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY

// Check for empty strings as well
if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.trim() === '' || supabaseAnonKey.trim() === '') {
  throw new Error(
    'Missing Supabase environment variables. Please set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in your .env.local file.'
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Database types (will be expanded as we add more tables)
export type Booking = {
  id: string
  booking_code: string
  topic: string
  date: string // ISO date string
  time: string // HH:mm format
  user_email: string
  advisor_id?: string | null
  calendar_event_id?: string | null
  status: 'active' | 'cancelled'
  email_sent?: boolean
  email_sent_at?: string | null
  calendar_created_at?: string | null
  created_at: string
  updated_at: string
}

export type WaitlistEntry = {
  id: string
  date: string // ISO date string
  time: string // HH:mm format
  user_email: string
  topic: string
  position: number
  created_at: string
  expires_at: string
}

export type VoiceLog = {
  id: string
  session_id: string
  timestamp: string // TIMESTAMPTZ
  role: 'user' | 'agent'
  transcription: string
  created_at: string
}

/**
 * Get bookings by date range
 * 
 * Queries Supabase for all active bookings within the specified date range.
 * Used by SlotManager to initialize hashmap.
 * 
 * @param startDate - Start date in YYYY-MM-DD format (inclusive)
 * @param endDate - End date in YYYY-MM-DD format (inclusive)
 * @returns Array of active bookings in the date range, sorted by date and time
 * @throws Error if Supabase query fails
 */
export async function getBookingsByDateRange(
  startDate: string,
  endDate: string
): Promise<Booking[]> {
  try {
    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .eq('status', 'active')
      .gte('date', startDate)
      .lte('date', endDate)
      .order('date', { ascending: true })
      .order('time', { ascending: true })

    if (error) {
      console.error('Error fetching bookings by date range:', error)
      throw error
    }

    return data || []
  } catch (error) {
    console.error('Error in getBookingsByDateRange:', error)
    throw error
  }
}

/**
 * Get waitlist entries by date range
 * 
 * Queries Supabase for all waitlist entries within the specified date range.
 * Used by SlotManager to initialize hashmap.
 * 
 * @param startDate - Start date in YYYY-MM-DD format (inclusive)
 * @param endDate - End date in YYYY-MM-DD format (inclusive)
 * @returns Array of waitlist entries in the date range, sorted by date, time, and position
 * @throws Error if Supabase query fails
 */
export async function getWaitlistByDateRange(
  startDate: string,
  endDate: string
): Promise<WaitlistEntry[]> {
  try {
    const { data, error } = await supabase
      .from('waitlist')
      .select('*')
      .gte('date', startDate)
      .lte('date', endDate)
      .order('date', { ascending: true })
      .order('time', { ascending: true })
      .order('position', { ascending: true })

    if (error) {
      console.error('Error fetching waitlist by date range:', error)
      throw error
    }

    return data || []
  } catch (error) {
    console.error('Error in getWaitlistByDateRange:', error)
    throw error
  }
}

