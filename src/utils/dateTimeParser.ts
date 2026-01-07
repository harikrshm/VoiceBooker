import { format, parse, isSameDay, isBefore } from 'date-fns'
import { toZonedTime, fromZonedTime } from 'date-fns-tz'
import { GroqService } from '../services/groqService'

const IST_TIMEZONE = 'Asia/Kolkata'
const BUSINESS_START_HOUR = 9 // 9 AM IST
const BUSINESS_END_HOUR = 18 // 6 PM IST
const SLOT_DURATION_MINUTES = 30
const MIN_ADVANCE_DAYS = 1
const MAX_ADVANCE_DAYS = 30

/**
 * Parsed DateTime Result
 */
export interface ParsedDateTime {
  date: string // YYYY-MM-DD
  time: string // HH:mm
  dateTime: Date // Full Date object in IST
  isValid: boolean
  error?: string
}

// Store GroqService instance for date/time parsing
let groqServiceInstance: GroqService | null = null

/**
 * Set the GroqService instance for date/time parsing
 */
export function setGroqService(service: GroqService) {
  groqServiceInstance = service
}

/**
 * Parse natural language date/time input using LLM and convert to IST
 */
export async function parseDateTime(userInput: string, referenceDate?: Date, groqService?: GroqService): Promise<ParsedDateTime> {
  const service = groqService || groqServiceInstance
  if (!service) {
    return {
      date: '',
      time: '',
      dateTime: new Date(),
      isValid: false,
      error: 'GroqService not available for date/time parsing',
    }
  }

  // Use LLM to parse date/time
  const llmResult = await service.parseDateTime(userInput, referenceDate)
  
  if (!llmResult.isValid) {
    return llmResult
  }

  // Continue with validation (business hours, booking window, slot normalization)
  const now = referenceDate || new Date()
  const istNow = toZonedTime(now, IST_TIMEZONE)
  
  // The LLM returns date/time strings assuming IST (YYYY-MM-DD HH:mm)
  // Parse the date and time strings
  const [year, month, day] = llmResult.date.split('-').map(Number)
  const [hour, minute] = llmResult.time.split(':').map(Number)
  
  // Create a Date object representing the IST time
  // Use fromZonedTime to create a Date from IST zoned time
  const istDate = new Date(year, month - 1, day, hour, minute, 0, 0)
  // Convert from IST to UTC-equivalent Date object
  const istDateTime = fromZonedTime(istDate, IST_TIMEZONE)
  
  // Normalize to 30-minute slots
  const normalizedDateTime = normalizeToSlot(istDateTime)

  // Validate business hours
  const businessHoursValidation = validateBusinessHours(normalizedDateTime)
  if (!businessHoursValidation.isValid) {
    return {
      date: format(normalizedDateTime, 'yyyy-MM-dd'),
      time: format(normalizedDateTime, 'HH:mm'),
      dateTime: normalizedDateTime,
      isValid: false,
      error: businessHoursValidation.error,
    }
  }

  // Validate booking window
  const windowValidation = validateBookingWindow(normalizedDateTime, istNow)
  if (!windowValidation.isValid) {
    return {
      date: format(normalizedDateTime, 'yyyy-MM-dd'),
      time: format(normalizedDateTime, 'HH:mm'),
      dateTime: normalizedDateTime,
      isValid: false,
      error: windowValidation.error,
    }
  }

  return {
    date: format(normalizedDateTime, 'yyyy-MM-dd'),
    time: format(normalizedDateTime, 'HH:mm'),
    dateTime: normalizedDateTime,
    isValid: true,
  }
}

/**
 * Normalize time to nearest 30-minute slot (:00 or :30)
 */
export function normalizeToSlot(dateTime: Date): Date {
  const normalized = new Date(dateTime)
  const minutes = normalized.getMinutes()
  
  if (minutes <= 15) {
    normalized.setMinutes(0, 0, 0)
  } else if (minutes <= 45) {
    normalized.setMinutes(30, 0, 0)
  } else {
    // Round up to next hour
    normalized.setHours(normalized.getHours() + 1)
    normalized.setMinutes(0, 0, 0)
  }

  return normalized
}

/**
 * Validate business hours (Monday-Friday, 9 AM - 6 PM IST)
 */
export function validateBusinessHours(dateTime: Date): {
  isValid: boolean
  error?: string
} {
  const istDateTime = toZonedTime(dateTime, IST_TIMEZONE)
  const dayOfWeek = istDateTime.getDay() // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
  const hour = istDateTime.getHours()
  const minute = istDateTime.getMinutes()

  // Check if weekday (Monday-Friday)
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return {
      isValid: false,
      error: 'Appointments are only available Monday through Friday',
    }
  }

  // Check business hours (9 AM - 6 PM)
  const timeInMinutes = hour * 60 + minute
  const startTimeInMinutes = BUSINESS_START_HOUR * 60
  const endTimeInMinutes = BUSINESS_END_HOUR * 60

  if (timeInMinutes < startTimeInMinutes || timeInMinutes >= endTimeInMinutes) {
    return {
      isValid: false,
      error: `Appointments are only available between ${BUSINESS_START_HOUR} AM and ${BUSINESS_END_HOUR} PM IST`,
    }
  }

  return { isValid: true }
}

/**
 * Validate booking window (1-30 days in advance, same-day allowed if within hours)
 */
export function validateBookingWindow(
  requestedDateTime: Date,
  referenceDate: Date = new Date()
): { isValid: boolean; error?: string } {
  const istRequested = toZonedTime(requestedDateTime, IST_TIMEZONE)
  const istReference = toZonedTime(referenceDate, IST_TIMEZONE)

  // Check if same day
  if (isSameDay(istRequested, istReference)) {
    // Same-day bookings allowed if requested time is in the future
    if (isBefore(istRequested, istReference)) {
      return {
        isValid: false,
        error: 'Cannot book appointments in the past',
      }
    }
    return { isValid: true }
  }

  // Check if in the past
  if (isBefore(istRequested, istReference)) {
    return {
      isValid: false,
      error: 'Cannot book appointments in the past',
    }
  }

  // Calculate days difference
  const daysDiff = Math.floor(
    (istRequested.getTime() - istReference.getTime()) / (1000 * 60 * 60 * 24)
  )

  if (daysDiff < MIN_ADVANCE_DAYS) {
    return {
      isValid: false,
      error: `Appointments must be booked at least ${MIN_ADVANCE_DAYS} day(s) in advance`,
    }
  }

  if (daysDiff > MAX_ADVANCE_DAYS) {
    return {
      isValid: false,
      error: `Appointments can only be booked up to ${MAX_ADVANCE_DAYS} days in advance`,
    }
  }

  return { isValid: true }
}

/**
 * Format date/time for display
 */
export function formatDateTime(date: string, time: string): string {
  try {
    const dateObj = parse(`${date} ${time}`, 'yyyy-MM-dd HH:mm', new Date())
    return format(dateObj, 'EEEE, MMMM dd, yyyy at h:mm a')
  } catch {
    return `${date} at ${time}`
  }
}

/**
 * Get current IST date/time
 */
export function getCurrentIST(): Date {
  return toZonedTime(new Date(), IST_TIMEZONE)
}

