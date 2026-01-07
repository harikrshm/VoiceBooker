/**
 * Date/Time Converter Utility
 * 
 * Converts between Supabase database formats and Google Calendar API formats.
 * 
 * Supabase formats:
 * - date: DATE type (YYYY-MM-DD)
 * - time: TIME type (HH:mm)
 * 
 * Google Calendar format:
 * - RFC3339 with timezone (e.g., "2026-01-15T14:00:00+05:30")
 * 
 * All times are in IST (Asia/Kolkata) timezone.
 */

import { format, parse } from 'date-fns'
import { toZonedTime, fromZonedTime } from 'date-fns-tz'

const IST_TIMEZONE = 'Asia/Kolkata'
const IST_OFFSET = '+05:30'

/**
 * Convert Supabase date and time to Google Calendar RFC3339 format
 * 
 * @param date - Date in YYYY-MM-DD format (Supabase DATE type)
 * @param time - Time in HH:mm or HH:mm:ss format (Supabase TIME type)
 * @returns RFC3339 formatted string with IST timezone (e.g., "2026-01-15T14:00:00+05:30")
 * @throws Error if date or time format is invalid
 */
export function convertToGoogleCalendarFormat(date: string, time: string): string {
  try {
    // Validate date format (YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/
    if (!dateRegex.test(date)) {
      throw new Error(`Invalid date format: ${date}. Expected YYYY-MM-DD`)
    }

    // Normalize time format: strip seconds if present (HH:mm:ss -> HH:mm)
    // Supabase TIME type returns HH:mm:ss, but we only need HH:mm
    let normalizedTime = time
    if (time.includes(':') && time.split(':').length === 3) {
      // Time is in HH:mm:ss format, strip seconds
      const [hours, minutes] = time.split(':')
      normalizedTime = `${hours}:${minutes}`
    }

    // Validate time format (after normalization, should be HH:mm)
    const timeRegex = /^\d{2}:\d{2}$/
    if (!timeRegex.test(normalizedTime)) {
      throw new Error(`Invalid time format: ${time}. Expected HH:mm or HH:mm:ss`)
    }

    // Parse date components
    const [year, month, day] = date.split('-').map(Number)
    
    // Parse time components (using normalized time)
    const [hours, minutes] = normalizedTime.split(':').map(Number)

    // Validate ranges
    if (month < 1 || month > 12) {
      throw new Error(`Invalid month: ${month}`)
    }
    if (day < 1 || day > 31) {
      throw new Error(`Invalid day: ${day}`)
    }
    if (hours < 0 || hours > 23) {
      throw new Error(`Invalid hours: ${hours}`)
    }
    if (minutes < 0 || minutes > 59) {
      throw new Error(`Invalid minutes: ${minutes}`)
    }

    // Create Date object in IST timezone
    // Create a date representing the IST time
    const istDate = new Date(year, month - 1, day, hours, minutes, 0, 0)
    
    // Convert to UTC-equivalent Date object (for proper timezone handling)
    const utcDate = fromZonedTime(istDate, IST_TIMEZONE)
    
    // Format as RFC3339 with IST timezone offset
    // Format: YYYY-MM-DDTHH:mm:ss+05:30
    const rfc3339 = format(utcDate, "yyyy-MM-dd'T'HH:mm:ss") + IST_OFFSET

    return rfc3339
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to convert to Google Calendar format: ${error.message}`)
    }
    throw new Error('Failed to convert to Google Calendar format: Unknown error')
  }
}

/**
 * Parse Google Calendar RFC3339 format back to Supabase format
 * 
 * @param rfc3339 - RFC3339 formatted string (e.g., "2026-01-15T14:00:00+05:30")
 * @returns Object with date (YYYY-MM-DD) and time (HH:mm) in Supabase format
 * @throws Error if RFC3339 format is invalid
 */
export function parseGoogleCalendarDateTime(rfc3339: string): { date: string; time: string } {
  try {
    // Parse RFC3339 format: YYYY-MM-DDTHH:mm:ss+05:30 or YYYY-MM-DDTHH:mm:ssZ
    const rfc3339Regex = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})([+-]\d{2}:\d{2}|Z)$/
    const match = rfc3339.match(rfc3339Regex)
    
    if (!match) {
      throw new Error(`Invalid RFC3339 format: ${rfc3339}`)
    }

    const [, datePart, timePart, timezone] = match

    // Parse the datetime
    let date: Date
    if (timezone === 'Z') {
      // UTC timezone
      date = parse(`${datePart}T${timePart}Z`, "yyyy-MM-dd'T'HH:mm:ss'Z'", new Date())
    } else {
      // Parse with timezone offset
      date = parse(`${datePart}T${timePart}${timezone}`, "yyyy-MM-dd'T'HH:mm:ssXXX", new Date())
    }

    // Convert to IST timezone
    const istDate = toZonedTime(date, IST_TIMEZONE)

    // Extract date and time components
    const dateStr = format(istDate, 'yyyy-MM-dd')
    const timeStr = format(istDate, 'HH:mm')

    return {
      date: dateStr,
      time: timeStr,
    }
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to parse Google Calendar datetime: ${error.message}`)
    }
    throw new Error('Failed to parse Google Calendar datetime: Unknown error')
  }
}

/**
 * Format Supabase date and time for email display
 * 
 * @param date - Date in YYYY-MM-DD format (from Supabase)
 * @param time - Time in HH:mm or HH:mm:ss format (from Supabase)
 * @returns Object with formatted date (e.g., "January 15, 2026") and time (e.g., "2:00 PM")
 * @throws Error if date or time format is invalid
 */
export function formatDateTimeForEmail(date: string, time: string): {
  formattedDate: string
  formattedTime: string
} {
  try {
    // Validate date format
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/
    if (!dateRegex.test(date)) {
      throw new Error(`Invalid date format: ${date}. Expected YYYY-MM-DD`)
    }

    // Normalize time format: strip seconds if present (HH:mm:ss -> HH:mm)
    // Supabase TIME type returns HH:mm:ss, but we only need HH:mm
    let normalizedTime = time
    if (time.includes(':') && time.split(':').length === 3) {
      // Time is in HH:mm:ss format, strip seconds
      const [hours, minutes] = time.split(':')
      normalizedTime = `${hours}:${minutes}`
    }

    // Validate time format (after normalization, should be HH:mm)
    const timeRegex = /^\d{2}:\d{2}$/
    if (!timeRegex.test(normalizedTime)) {
      throw new Error(`Invalid time format: ${time}. Expected HH:mm or HH:mm:ss`)
    }

    // Parse date components
    const [year, month, day] = date.split('-').map(Number)
    const [hours, minutes] = normalizedTime.split(':').map(Number)

    // Create Date object in IST
    const istDate = new Date(year, month - 1, day, hours, minutes, 0, 0)
    const utcDate = fromZonedTime(istDate, IST_TIMEZONE)
    const zonedDate = toZonedTime(utcDate, IST_TIMEZONE)

    // Format date as "January 15, 2026"
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ]
    const formattedDate = `${monthNames[zonedDate.getMonth()]} ${zonedDate.getDate()}, ${zonedDate.getFullYear()}`

    // Format time as "2:00 PM" (12-hour format)
    const hour12 = zonedDate.getHours() % 12 || 12
    const ampm = zonedDate.getHours() >= 12 ? 'PM' : 'AM'
    const formattedTime = `${hour12}:${zonedDate.getMinutes().toString().padStart(2, '0')} ${ampm}`

    return {
      formattedDate,
      formattedTime,
    }
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to format date/time for email: ${error.message}`)
    }
    throw new Error('Failed to format date/time for email: Unknown error')
  }
}

