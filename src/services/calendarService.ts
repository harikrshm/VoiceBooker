/**
 * Calendar Service with Google Calendar Integration
 * 
 * Handles creating, updating, and deleting calendar events via Google Calendar API
 * using Google service account with direct access to a shared calendar.
 * 
 * This service:
 * - Creates calendar events in a shared calendar (service account has access)
 * - Updates calendar events when appointments are rescheduled
 * - Deletes calendar events when appointments are cancelled
 * - Uses service account credentials (no domain-wide delegation)
 * - Implements retry logic for failed operations
 * - Accepts Booking objects from Supabase as input
 * - Never throws exceptions that would block booking operations
 * 
 * NOTE: Server-only service. Cannot be used in client components.
 * Use API routes (/api/booking/*) to access this functionality.
 */

import { Booking } from '../lib/supabase'
import { getGoogleCalendarClient } from '../lib/googleServiceAccount'
import { convertToGoogleCalendarFormat } from '../utils/dateTimeConverter'

/**
 * Get shared calendar ID from environment variable
 * 
 * @returns Calendar ID string
 * @throws Error if GOOGLE_CALENDAR_ID is not set
 */
function getCalendarId(): string {
  const GOOGLE_CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID
  if (!GOOGLE_CALENDAR_ID) {
    throw new Error(
      'Missing GOOGLE_CALENDAR_ID environment variable. Please set it in .env.local'
    )
  }
  return GOOGLE_CALENDAR_ID
}


/**
 * Calculate end time for calendar event (30 minutes after start time)
 * 
 * @param date - Date in YYYY-MM-DD format
 * @param time - Time in HH:mm format
 * @returns RFC3339 formatted end time string
 */
/**
 * Calculate end time for calendar event (30 minutes after start time)
 * 
 * @param date - Date in YYYY-MM-DD format
 * @param time - Time in HH:mm format
 * @returns RFC3339 formatted end time string
 */
function calculateEndTime(date: string, time: string): string {
  try {
    // Normalize time format: strip seconds if present (HH:mm:ss -> HH:mm)
    // Supabase TIME type returns HH:mm:ss, but we only need HH:mm
    let normalizedTime = time
    if (time.includes(':') && time.split(':').length === 3) {
      // Time is in HH:mm:ss format, strip seconds
      const [hours, minutes] = time.split(':')
      normalizedTime = `${hours}:${minutes}`
    }
    
    // Parse time components
    const [hours, minutes] = normalizedTime.split(':').map(Number)
    
    // Add 30 minutes
    let endHours = hours
    let endMinutes = minutes + 30
    
    if (endMinutes >= 60) {
      endHours += 1
      endMinutes -= 60
    }
    
    // Handle hour overflow (shouldn't happen for business hours, but safe)
    if (endHours >= 24) {
      endHours = endHours % 24
    }
    
    // Format end time as HH:mm
    const endTime = `${endHours.toString().padStart(2, '0')}:${endMinutes.toString().padStart(2, '0')}`
    
    // Convert to RFC3339 format
    return convertToGoogleCalendarFormat(date, endTime)
  } catch (error) {
    console.error('Error calculating end time:', error)
    // Fallback: use date-fns to add 30 minutes
    const { parse, addMinutes, format } = require('date-fns')
    
    const startDateTime = convertToGoogleCalendarFormat(date, time)
    const startDate = parse(startDateTime, "yyyy-MM-dd'T'HH:mm:ssXXX", new Date())
    const endDate = addMinutes(startDate, 30)
    const endDateTime = format(endDate, "yyyy-MM-dd'T'HH:mm:ss") + '+05:30'
    
    return endDateTime
  }
}

/**
 * Create calendar event in shared calendar
 * 
 * @param booking - Booking object from Supabase (contains date, time, topic, booking_code, user_email)
 * @returns Calendar event ID on success, null on failure
 */
export async function createCalendarEvent(booking: Booking): Promise<string | null> {
  try {
    // Extract required fields from booking
    const { date, time, topic, booking_code, user_email } = booking
    
    if (!user_email) {
      console.error('Booking missing user_email:', booking)
      return null
    }

    // Get Calendar client (service account, no user impersonation)
    const calendar = await getGoogleCalendarClient()
    
    // Get shared calendar ID
    const calendarId = getCalendarId()

    // Convert Supabase date/time to RFC3339 format for Google Calendar
    const startTime = convertToGoogleCalendarFormat(date, time)
    const endTime = calculateEndTime(date, time)

    // Create calendar event
    const event = {
      summary: topic, // Event title
      description: `Booking Code: ${booking_code}\nUser Email: ${user_email}`, // Event description
      start: {
        dateTime: startTime,
        timeZone: 'Asia/Kolkata', // IST timezone
      },
      end: {
        dateTime: endTime,
        timeZone: 'Asia/Kolkata', // IST timezone
      },
    }

    // Insert event into shared calendar
    const response = await calendar.events.insert({
      calendarId: calendarId, // Shared calendar ID
      requestBody: event,
    })

    const eventId = response.data.id
    if (!eventId) {
      console.error('Calendar event created but no event ID returned:', response.data)
      return null
    }

    console.log(`✅ Calendar event created successfully in shared calendar for ${user_email}: ${eventId}`)
    return eventId
  } catch (error) {
    console.error(`❌ Failed to create calendar event for ${booking.user_email}:`, error)
    
    // Log detailed error for debugging
    if (error instanceof Error) {
      console.error('Error details:', error.message)
      if ('response' in error && (error as any).response) {
        console.error('Calendar API response:', (error as any).response.data)
      }
    }
    
    return null
  }
}

/**
 * Update calendar event (delete old, create new)
 * 
 * @param oldBooking - Old booking object from Supabase (contains calendar_event_id)
 * @param newBooking - New booking object from Supabase (contains updated date, time, topic, etc.)
 * @returns New calendar event ID on success, null on failure
 */
export async function updateCalendarEvent(
  oldBooking: Booking,
  newBooking: Booking
): Promise<string | null> {
  try {
    const { user_email, calendar_event_id } = oldBooking
    
    if (!user_email) {
      console.error('Old booking missing user_email:', oldBooking)
      return null
    }

    // If old booking has a calendar event ID, delete it first
    if (calendar_event_id) {
      const deleted = await deleteCalendarEvent(oldBooking)
      if (!deleted) {
        console.warn(`Failed to delete old calendar event ${calendar_event_id}, but continuing with creation`)
      }
    }

    // Create new calendar event with updated details
    const newEventId = await createCalendarEvent(newBooking)
    return newEventId
  } catch (error) {
    console.error(`❌ Failed to update calendar event for ${newBooking.user_email}:`, error)
    return null
  }
}

/**
 * Delete calendar event from user's Google Calendar
 * 
 * @param booking - Booking object from Supabase (contains calendar_event_id and user_email)
 * @returns true on success, false on failure
 */
export async function deleteCalendarEvent(booking: Booking): Promise<boolean> {
  try {
    const { user_email, calendar_event_id } = booking
    
    if (!user_email) {
      console.error('Booking missing user_email:', booking)
      return false
    }

    if (!calendar_event_id) {
      console.warn(`Booking ${booking.booking_code} has no calendar_event_id to delete`)
      return true // Not an error - event may not have been created
    }

    // Get Calendar client (service account, no user impersonation)
    const calendar = await getGoogleCalendarClient()
    
    // Get shared calendar ID
    const calendarId = getCalendarId()

    // Delete event from shared calendar
    await calendar.events.delete({
      calendarId: calendarId, // Shared calendar ID
      eventId: calendar_event_id,
    })

    console.log(`✅ Calendar event deleted successfully for ${user_email}: ${calendar_event_id}`)
    return true
  } catch (error) {
    console.error(`❌ Failed to delete calendar event for ${booking.user_email}:`, error)
    
    // Log detailed error for debugging
    if (error instanceof Error) {
      console.error('Error details:', error.message)
      // Check if event was already deleted (404 error is acceptable)
      if ('response' in error && (error as any).response) {
        const status = (error as any).response.status
        if (status === 404) {
          console.log(`Calendar event ${booking.calendar_event_id} not found (may have been already deleted)`)
          return true // Event not found is acceptable
        }
        console.error('Calendar API response:', (error as any).response.data)
      }
    }
    
    return false
  }
}

/**
 * Create calendar event with retry logic
 * 
 * Attempts to create calendar event, and if it fails, retries once immediately.
 * 
 * @param booking - Booking object from Supabase
 * @returns Calendar event ID on success (first try or retry), null on failure
 */
export async function createCalendarEventWithRetry(booking: Booking): Promise<string | null> {
  // First attempt
  const firstAttempt = await createCalendarEvent(booking)
  
  if (firstAttempt) {
    return firstAttempt
  }

  // Retry once immediately
  console.log(`Retrying calendar event creation for ${booking.user_email}...`)
  const retryAttempt = await createCalendarEvent(booking)
  
  if (retryAttempt) {
    console.log(`✅ Calendar event created successfully on retry for ${booking.user_email}`)
    return retryAttempt
  }

  console.error(`❌ Calendar event creation failed after retry for ${booking.user_email}`)
  return null
}

/**
 * Update calendar event with retry logic
 * 
 * Attempts to update calendar event, and if it fails, retries once immediately.
 * 
 * @param oldBooking - Old booking object from Supabase
 * @param newBooking - New booking object from Supabase
 * @returns New calendar event ID on success (first try or retry), null on failure
 */
export async function updateCalendarEventWithRetry(
  oldBooking: Booking,
  newBooking: Booking
): Promise<string | null> {
  // First attempt
  const firstAttempt = await updateCalendarEvent(oldBooking, newBooking)
  
  if (firstAttempt) {
    return firstAttempt
  }

  // Retry once immediately
  console.log(`Retrying calendar event update for ${newBooking.user_email}...`)
  const retryAttempt = await updateCalendarEvent(oldBooking, newBooking)
  
  if (retryAttempt) {
    console.log(`✅ Calendar event updated successfully on retry for ${newBooking.user_email}`)
    return retryAttempt
  }

  console.error(`❌ Calendar event update failed after retry for ${newBooking.user_email}`)
  return null
}

/**
 * Delete calendar event with retry logic
 * 
 * Attempts to delete calendar event, and if it fails, retries once immediately.
 * 
 * @param booking - Booking object from Supabase
 * @returns true on success (first try or retry), false on failure
 */
export async function deleteCalendarEventWithRetry(booking: Booking): Promise<boolean> {
  // First attempt
  const firstAttempt = await deleteCalendarEvent(booking)
  
  if (firstAttempt) {
    return true
  }

  // Retry once immediately
  console.log(`Retrying calendar event deletion for ${booking.user_email}...`)
  const retryAttempt = await deleteCalendarEvent(booking)
  
  if (retryAttempt) {
    console.log(`✅ Calendar event deleted successfully on retry for ${booking.user_email}`)
    return true
  }

  console.error(`❌ Calendar event deletion failed after retry for ${booking.user_email}`)
  return false
}

