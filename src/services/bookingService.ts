/**
 * Booking Service
 * 
 * Handles all booking-related operations with Supabase persistence and SlotManager hashmap.
 * 
 * Architecture:
 * - Uses SlotManager for fast availability checks (O(1) hashmap lookups)
 * - Uses Supabase for data persistence
 * - Updates both Supabase and SlotManager hashmap after mutations to keep in sync
 * 
 * Flow:
 * 1. Check availability via SlotManager (if available)
 * 2. Insert/update in Supabase
 * 3. Update SlotManager hashmap to reflect changes
 */

import { supabase, Booking } from '../lib/supabase'
import { SlotManager } from './slotManager'
import { GroqService } from './groqService'
import { BookingData } from '../types/slotManager'
// Email and calendar services are dynamically imported to avoid bundling in client
// They are only used in write operations (create, update, cancel) which run server-side
import {
  generateBookingConfirmationEmail,
  generateRescheduleConfirmationEmail,
  generateCancellationConfirmationEmail,
  generateWaitlistNotificationEmail,
} from '../templates/emailTemplates'

/**
 * Result of a booking operation including email and calendar status
 */
export interface BookingOperationResult {
  booking: Booking | null
  emailSent: boolean
  calendarCreated: boolean
  calendarEventId: string | null
  errors?: string[]
}

/**
 * Booking Service
 * 
 * Uses SlotManager for fast lookups and Supabase for persistence.
 * 
 * @param groqService - Service for generating booking codes
 * @param slotManager - Optional SlotManager instance for hashmap lookups (null = fallback to Supabase)
 */
export class BookingService {
  constructor(
    private groqService: GroqService,
    private slotManager: SlotManager | null = null
  ) {}

  /**
   * Check if booking code is unique
   * 
   * Checks SlotManager hashmap first (fast), then Supabase if not found.
   * 
   * @param bookingCode - Booking code in XX-YYYY format
   * @returns true if code is unique, false if already exists
   */
  async isBookingCodeUnique(bookingCode: string): Promise<boolean> {
    try {
      // Check SlotManager first
      if (this.slotManager) {
        const existing = this.slotManager.getBookingByCode(bookingCode)
        if (existing && existing.status === 'active') {
          return false
        }
      }

      // Fallback to Supabase
      const { data, error } = await supabase
        .from('bookings')
        .select('booking_code, status')
        .eq('booking_code', bookingCode)
        .eq('status', 'active')
        .single()

      if (error && error.code !== 'PGRST116') {
        // PGRST116 is "not found" which is fine
        console.error('Error checking booking code uniqueness:', error)
        return false
      }

      return !data || data.status === 'cancelled'
    } catch (error) {
      console.error('Error in isBookingCodeUnique:', error)
      return false
    }
  }

  /**
   * Generate unique booking code
   * 
   * Generates booking codes until a unique one is found.
   * Uses topic-based prefix (KY, SI, ST, WI, AC).
   * 
   * @param topic - Booking topic for prefix selection
   * @returns Unique booking code in XX-YYYY format
   */
  async generateUniqueBookingCode(topic: string): Promise<string> {
    let attempts = 0
    const maxAttempts = 10

    while (attempts < maxAttempts) {
      const bookingCode = this.groqService.generateBookingCode(topic)

      if (await this.isBookingCodeUnique(bookingCode)) {
        return bookingCode
      }

      attempts++
    }

    // Fallback: generate with timestamp
    const topicPrefixMap: Record<string, string> = {
      'KYC/Onboarding': 'KY',
      'SIP/Mandates': 'SI',
      'Statements/Tax Docs': 'ST',
      'Withdrawals & Timelines': 'WI',
      'Account Changes/Nominee': 'AC',
    }
    const prefix = topicPrefixMap[topic] || 'BC'
    const timestamp = Date.now().toString().slice(-4)
    return `${prefix}-${timestamp}`
  }

  /**
   * Check if slot is available using SlotManager
   * 
   * Uses SlotManager hashmap for O(1) lookup if available,
   * otherwise falls back to direct Supabase query.
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   * @returns true if slot is available, false if booked
   */
  async isSlotAvailable(date: string, time: string): Promise<boolean> {
    if (!this.slotManager) {
      // Fallback to direct Supabase query if SlotManager not initialized
      const { data, error } = await supabase
        .from('bookings')
        .select('id')
        .eq('date', date)
        .eq('time', time)
        .eq('status', 'active')
        .single()

      if (error && error.code !== 'PGRST116') {
        console.error('Error checking slot availability:', error)
        return false
      }

      return !data
    }

    return await this.slotManager.isSlotAvailable(date, time)
  }

  /**
   * Create a new booking
   * 
   * Flow:
   * 1. Ensure booking code is unique
   * 2. Insert into Supabase
   * 3. Update SlotManager hashmap to keep in sync
   * 4. Query Supabase again to get complete booking record
   * 5. Send confirmation email
   * 6. Create calendar event
   * 7. Update Supabase with calendar_event_id
   * 
   * @param bookingCode - Booking code in XX-YYYY format
   * @param topic - Booking topic
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   * @param userEmail - User email address
   * @returns BookingOperationResult with booking, email/calendar status, and errors
   */
  async createBooking(
    bookingCode: string,
    topic: string,
    date: string,
    time: string,
    userEmail: string
  ): Promise<BookingOperationResult> {
    try {
      // Check slot availability first (prevents double-booking)
      const available = await this.isSlotAvailable(date, time)
      if (!available) {
        console.error(`Slot ${date} ${time} is not available`)
        return {
          booking: null,
          emailSent: false,
          calendarCreated: false,
          calendarEventId: null,
          errors: ['Slot is not available'],
        }
      }

      // Ensure booking code is unique
      const isUnique = await this.isBookingCodeUnique(bookingCode)
      if (!isUnique) {
        bookingCode = await this.generateUniqueBookingCode(topic)
      }

      // Insert into Supabase
      const { data, error } = await supabase
        .from('bookings')
        .insert({
          booking_code: bookingCode,
          topic,
          date,
          time,
          user_email: userEmail,
          status: 'active',
        })
        .select()
        .single()

      if (error) {
        // Check if error is due to unique constraint violation (double-booking)
        if (error.code === '23505' || error.message?.includes('duplicate key')) {
          console.error(`Slot ${date} ${time} is already booked (database constraint violation)`)
          return null
        }
        console.error('Error creating booking in Supabase:', error)
        return null
      }

      // Update SlotManager hashmap
      if (this.slotManager && data) {
        const bookingData: BookingData = {
          booking_code: data.booking_code,
          topic: data.topic,
          user_email: data.user_email,
          status: data.status as 'active' | 'cancelled',
        }
        this.slotManager.addBooking(date, time, bookingData)
      }

      // Query Supabase again to get complete booking record (source of truth)
      const completeBooking = await this.getBookingByIdFromSupabase(data.id)
      if (!completeBooking) {
        console.error('Failed to retrieve complete booking after creation')
        return {
          booking: data,
          emailSent: false,
          calendarCreated: false,
          calendarEventId: null,
          errors: ['Failed to retrieve complete booking record'],
        }
      }

      // Initialize result
      const result: BookingOperationResult = {
        booking: completeBooking,
        emailSent: false,
        calendarCreated: false,
        calendarEventId: null,
        errors: [],
      }

      // Send confirmation email (non-blocking)
      // Dynamic import to avoid bundling in client
      try {
        const { sendEmailWithRetry } = await import('./emailService')
        const emailTemplate = generateBookingConfirmationEmail(completeBooking)
        const emailSuccess = await sendEmailWithRetry(
          completeBooking,
          emailTemplate.subject,
          emailTemplate.htmlBody
        )
        result.emailSent = emailSuccess
        
        // Update tracking fields in Supabase if email succeeded
        if (emailSuccess) {
          const { error: updateError } = await supabase
            .from('bookings')
            .update({ 
              email_sent: true,
              email_sent_at: new Date().toISOString(),
            })
            .eq('id', completeBooking.id)

          if (updateError) {
            console.error('Error updating email tracking in Supabase:', updateError)
          }
        } else {
          result.errors?.push('Failed to send confirmation email')
        }
      } catch (error) {
        console.error('Error sending confirmation email:', error)
        result.errors?.push('Error sending confirmation email')
      }

      // Create calendar event (non-blocking)
      // Dynamic import to avoid bundling in client
      try {
        const { createCalendarEventWithRetry } = await import('./calendarService')
        const calendarEventId = await createCalendarEventWithRetry(completeBooking)
        result.calendarCreated = !!calendarEventId
        result.calendarEventId = calendarEventId

        // Update Supabase with calendar_event_id and tracking if calendar creation succeeded
        if (calendarEventId) {
          const { error: updateError } = await supabase
            .from('bookings')
            .update({ 
              calendar_event_id: calendarEventId,
              calendar_created_at: new Date().toISOString(),
            })
            .eq('id', completeBooking.id)

          if (updateError) {
            console.error('Error updating calendar_event_id in Supabase:', updateError)
            result.errors?.push('Failed to save calendar event ID')
          } else {
            // Update the booking object with calendar_event_id
            result.booking = { ...completeBooking, calendar_event_id: calendarEventId }
          }
        } else {
          result.errors?.push('Failed to create calendar event')
        }
      } catch (error) {
        console.error('Error creating calendar event:', error)
        result.errors?.push('Error creating calendar event')
      }

      return result
    } catch (error) {
      console.error('Error in createBooking:', error)
      return {
        booking: null,
        emailSent: false,
        calendarCreated: false,
        calendarEventId: null,
        errors: ['Failed to create booking'],
      }
    }
  }

  /**
   * Get booking from Supabase by booking code
   * 
   * Queries Supabase directly to get the latest booking data.
   * This is used for email/calendar operations to ensure we have the source of truth.
   * 
   * @param bookingCode - Booking code in XX-YYYY format
   * @returns Booking from Supabase or null if not found
   */
  async getBookingFromSupabase(bookingCode: string): Promise<Booking | null> {
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('booking_code', bookingCode)
        .single()

      if (error) {
        if (error.code === 'PGRST116') {
          return null // Not found
        }
        console.error('Error getting booking from Supabase:', error)
        return null
      }

      return data
    } catch (error) {
      console.error('Error in getBookingFromSupabase:', error)
      return null
    }
  }

  /**
   * Get booking from Supabase by ID
   * 
   * Queries Supabase directly to get the latest booking data.
   * This is used for email/calendar operations to ensure we have the source of truth.
   * 
   * @param id - Booking ID (UUID)
   * @returns Booking from Supabase or null if not found
   */
  async getBookingByIdFromSupabase(id: string): Promise<Booking | null> {
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('id', id)
        .single()

      if (error) {
        if (error.code === 'PGRST116') {
          return null // Not found
        }
        console.error('Error getting booking by ID from Supabase:', error)
        return null
      }

      return data
    } catch (error) {
      console.error('Error in getBookingByIdFromSupabase:', error)
      return null
    }
  }

  /**
   * Get booking by booking code
   * 
   * Checks SlotManager hashmap first (fast), then Supabase if not found.
   * 
   * @param bookingCode - Booking code in XX-YYYY format
   * @returns Booking or null if not found
   */
  async getBookingByCode(bookingCode: string): Promise<Booking | null> {
    try {
      // Check SlotManager first
      if (this.slotManager) {
        const bookingData = this.slotManager.getBookingByCode(bookingCode)
        if (bookingData && bookingData.status === 'active') {
          // Need to get full booking from Supabase for complete data
          const { data, error } = await supabase
            .from('bookings')
            .select('*')
            .eq('booking_code', bookingCode)
            .single()

          if (!error && data) {
            return data
          }
        }
      }

      // Fallback to Supabase
      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('booking_code', bookingCode)
        .single()

      if (error) {
        if (error.code === 'PGRST116') {
          return null // Not found
        }
        console.error('Error getting booking by code:', error)
        return null
      }

      return data
    } catch (error) {
      console.error('Error in getBookingByCode:', error)
      return null
    }
  }

  /**
   * Update booking (for reschedule)
   * 
   * Flow:
   * 1. Query Supabase to get existing booking (for old details and calendar_event_id)
   * 2. Update Supabase
   * 3. Query Supabase again to get updated booking record
   * 4. Update SlotManager hashmap: remove old slot, add new slot
   * 5. Send reschedule confirmation email
   * 6. Update calendar event (delete old, create new)
   * 7. Update Supabase with new calendar_event_id
   * 
   * @param bookingCode - Booking code to update
   * @param updates - Partial booking updates (topic, date, time)
   * @returns BookingOperationResult with updated booking, email/calendar status, and errors
   */
  async updateBooking(
    bookingCode: string,
    updates: {
      topic?: string
      date?: string
      time?: string
    }
  ): Promise<BookingOperationResult> {
    try {
      // Query Supabase to get existing booking (for old details and calendar_event_id)
      const oldBooking = await this.getBookingFromSupabase(bookingCode)
      if (!oldBooking) {
        console.error('Booking not found:', bookingCode)
        return {
          booking: null,
          emailSent: false,
          calendarCreated: false,
          calendarEventId: null,
          errors: ['Booking not found'],
        }
      }

      const oldDate = oldBooking.date
      const oldTime = oldBooking.time

      // Update Supabase
      const { data, error } = await supabase
        .from('bookings')
        .update(updates)
        .eq('booking_code', bookingCode)
        .select()
        .single()

      if (error) {
        console.error('Error updating booking in Supabase:', error)
        return {
          booking: null,
          emailSent: false,
          calendarCreated: false,
          calendarEventId: null,
          errors: ['Failed to update booking'],
        }
      }

      // Query Supabase again to get updated booking record (source of truth)
      const updatedBooking = await this.getBookingByIdFromSupabase(data.id)
      if (!updatedBooking) {
        console.error('Failed to retrieve updated booking')
        return {
          booking: data,
          emailSent: false,
          calendarCreated: false,
          calendarEventId: null,
          errors: ['Failed to retrieve updated booking record'],
        }
      }

      // Update SlotManager hashmap
      if (this.slotManager && updatedBooking) {
        // Remove old slot
        if (oldDate && oldTime) {
          this.slotManager.removeBooking(oldDate, oldTime)
        }

        // Add new slot
        const newDate = updates.date || oldDate
        const newTime = updates.time || oldTime
        if (newDate && newTime) {
          const bookingData: BookingData = {
            booking_code: updatedBooking.booking_code,
            topic: updatedBooking.topic,
            user_email: updatedBooking.user_email,
            status: updatedBooking.status as 'active' | 'cancelled',
          }
          this.slotManager.addBooking(newDate, newTime, bookingData)
        }
      }

      // Initialize result
      const result: BookingOperationResult = {
        booking: updatedBooking,
        emailSent: false,
        calendarCreated: false,
        calendarEventId: updatedBooking.calendar_event_id || null,
        errors: [],
      }

      // Send reschedule confirmation email (non-blocking)
      // Dynamic import to avoid bundling in client
      try {
        const { sendEmailWithRetry } = await import('./emailService')
        const emailTemplate = generateRescheduleConfirmationEmail(updatedBooking, oldBooking)
        const emailSuccess = await sendEmailWithRetry(
          updatedBooking,
          emailTemplate.subject,
          emailTemplate.htmlBody
        )
        result.emailSent = emailSuccess
        if (!emailSuccess) {
          result.errors?.push('Failed to send reschedule confirmation email')
        }
      } catch (error) {
        console.error('Error sending reschedule confirmation email:', error)
        result.errors?.push('Error sending reschedule confirmation email')
      }

      // Update calendar event if date/time changed (non-blocking)
      const dateTimeChanged = updates.date || updates.time
      if (dateTimeChanged) {
        try {
          // Dynamic import to avoid bundling in client
          const { updateCalendarEventWithRetry } = await import('./calendarService')
          const calendarEventId = await updateCalendarEventWithRetry(oldBooking, updatedBooking)
          result.calendarCreated = !!calendarEventId
          result.calendarEventId = calendarEventId

          // Update Supabase with new calendar_event_id and tracking if calendar operation succeeded
          if (calendarEventId) {
            const { error: updateError } = await supabase
              .from('bookings')
              .update({ 
                calendar_event_id: calendarEventId,
                calendar_created_at: new Date().toISOString(),
              })
              .eq('id', updatedBooking.id)

            if (updateError) {
              console.error('Error updating calendar_event_id in Supabase:', updateError)
              result.errors?.push('Failed to save calendar event ID')
            } else {
              // Update the booking object with calendar_event_id
              result.booking = { ...updatedBooking, calendar_event_id: calendarEventId }
            }
          } else {
            result.errors?.push('Failed to update calendar event')
          }
        } catch (error) {
          console.error('Error updating calendar event:', error)
          result.errors?.push('Error updating calendar event')
        }
      }

      return result
    } catch (error) {
      console.error('Error in updateBooking:', error)
      return {
        booking: null,
        emailSent: false,
        calendarCreated: false,
        calendarEventId: null,
        errors: ['Failed to update booking'],
      }
    }
  }

  /**
   * Cancel booking
   * 
   * Flow:
   * 1. Query Supabase to get existing booking (for details and calendar_event_id)
   * 2. Update Supabase (set status to 'cancelled')
   * 3. Query Supabase again to get cancelled booking record
   * 4. Update SlotManager hashmap (remove booking, making slot available)
   * 5. Send cancellation confirmation email
   * 6. Delete calendar event
   * 
   * @param bookingCode - Booking code to cancel
   * @returns BookingOperationResult with cancelled booking, email/calendar status, and errors
   */
  async cancelBooking(bookingCode: string): Promise<BookingOperationResult> {
    try {
      // Query Supabase to get existing booking (for details and calendar_event_id)
      const existingBooking = await this.getBookingFromSupabase(bookingCode)
      if (!existingBooking) {
        console.error('Booking not found:', bookingCode)
        return {
          booking: null,
          emailSent: false,
          calendarCreated: false,
          calendarEventId: null,
          errors: ['Booking not found'],
        }
      }

      // Update Supabase (set status to 'cancelled')
      const { error } = await supabase
        .from('bookings')
        .update({ status: 'cancelled' })
        .eq('booking_code', bookingCode)

      if (error) {
        console.error('Error cancelling booking in Supabase:', error)
        return {
          booking: null,
          emailSent: false,
          calendarCreated: false,
          calendarEventId: null,
          errors: ['Failed to cancel booking'],
        }
      }

      // Query Supabase again to get cancelled booking record (source of truth)
      const cancelledBooking = await this.getBookingFromSupabase(bookingCode)
      if (!cancelledBooking) {
        console.error('Failed to retrieve cancelled booking')
        return {
          booking: { ...existingBooking, status: 'cancelled' },
          emailSent: false,
          calendarCreated: false,
          calendarEventId: null,
          errors: ['Failed to retrieve cancelled booking record'],
        }
      }

      // Update SlotManager hashmap
      if (this.slotManager) {
        this.slotManager.removeBooking(existingBooking.date, existingBooking.time)
      }

      // Initialize result
      const result: BookingOperationResult = {
        booking: cancelledBooking,
        emailSent: false,
        calendarCreated: false,
        calendarEventId: cancelledBooking.calendar_event_id || null,
        errors: [],
      }

      // Send cancellation confirmation email (non-blocking)
      // Dynamic import to avoid bundling in client
      try {
        const { sendEmailWithRetry } = await import('./emailService')
        const emailTemplate = generateCancellationConfirmationEmail(cancelledBooking)
        const emailSuccess = await sendEmailWithRetry(
          cancelledBooking,
          emailTemplate.subject,
          emailTemplate.htmlBody
        )
        result.emailSent = emailSuccess
        
        // Update tracking fields in Supabase if email succeeded
        if (emailSuccess) {
          const { error: updateError } = await supabase
            .from('bookings')
            .update({ 
              email_sent: true,
              email_sent_at: new Date().toISOString(),
            })
            .eq('id', cancelledBooking.id)

          if (updateError) {
            console.error('Error updating email tracking in Supabase:', updateError)
          }
        } else {
          result.errors?.push('Failed to send cancellation confirmation email')
        }
      } catch (error) {
        console.error('Error sending cancellation confirmation email:', error)
        result.errors?.push('Error sending cancellation confirmation email')
      }

      // Delete calendar event if it exists (non-blocking)
      if (existingBooking.calendar_event_id) {
        try {
          // Dynamic import to avoid bundling in client
          const { deleteCalendarEventWithRetry } = await import('./calendarService')
          const deleted = await deleteCalendarEventWithRetry(existingBooking)
          if (!deleted) {
            result.errors?.push('Failed to delete calendar event')
          }
        } catch (error) {
          console.error('Error deleting calendar event:', error)
          result.errors?.push('Error deleting calendar event')
        }
      }

      return result
    } catch (error) {
      console.error('Error in cancelBooking:', error)
      return {
        booking: null,
        emailSent: false,
        calendarCreated: false,
        calendarEventId: null,
        errors: ['Failed to cancel booking'],
      }
    }
  }

  /**
   * Get all active bookings for a date
   * 
   * Uses SlotManager hashmap if available, otherwise queries Supabase.
   * 
   * @param date - Date in YYYY-MM-DD format
   * @returns Array of active bookings for the date, sorted by time
   */
  async getBookingsForDate(date: string): Promise<Booking[]> {
    try {
      if (this.slotManager) {
        // Search through SlotManager hashmap
        const bookings: Booking[] = []
        const dateRange = this.slotManager.getDateRange()
        
        if (dateRange && date >= dateRange.start && date <= dateRange.end) {
          // Iterate through hashmap to find bookings for this date
          // This is less efficient but works with current structure
          // In production, we might want to add a date index
          for (let hour = 9; hour < 18; hour++) {
            for (let minute = 0; minute < 60; minute += 30) {
              const time = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
              const slotData = this.slotManager.getSlotData(date, time)
              
              if (slotData?.booking && slotData.booking.status === 'active') {
                // Need to get full booking from Supabase
                const booking = await this.getBookingByCode(slotData.booking.booking_code)
                if (booking) {
                  bookings.push(booking)
                }
              }
            }
          }
        }
        
        return bookings.sort((a, b) => a.time.localeCompare(b.time))
      }

      // Fallback to Supabase
      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .eq('date', date)
        .eq('status', 'active')
        .order('time', { ascending: true })

      if (error) {
        console.error('Error getting bookings for date:', error)
        return []
      }

      return data || []
    } catch (error) {
      console.error('Error in getBookingsForDate:', error)
      return []
    }
  }
}
