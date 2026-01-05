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

