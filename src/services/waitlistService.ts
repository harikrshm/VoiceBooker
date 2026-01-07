/**
 * Waitlist Service
 * 
 * Handles waitlist operations with Supabase persistence and SlotManager hashmap.
 * 
 * Architecture:
 * - Uses SlotManager for fast waitlist lookups (O(1) hashmap access)
 * - Uses Supabase for data persistence
 * - Updates both Supabase and SlotManager hashmap after mutations
 * 
 * Flow:
 * 1. Check waitlist via SlotManager (if available)
 * 2. Insert/update/delete in Supabase
 * 3. Update SlotManager hashmap to reflect changes
 */

import { supabase, WaitlistEntry, Booking } from '../lib/supabase'
import { SlotManager } from './slotManager'
import { WaitlistEntryData } from '../types/slotManager'
import { addHours } from 'date-fns'
// Email and calendar services are dynamically imported to avoid bundling in client
// They are only used in server-side operations
import { generateWaitlistNotificationEmail } from '../templates/emailTemplates'

const WAITLIST_EXPIRY_HOURS = 24

/**
 * Waitlist Service
 * 
 * Uses SlotManager for fast lookups and Supabase for persistence.
 * 
 * @param slotManager - Optional SlotManager instance for hashmap lookups (null = fallback to Supabase)
 */
export class WaitlistService {
  constructor(private slotManager: SlotManager | null = null) {}

  /**
   * Add user to waitlist
   * 
   * Flow:
   * 1. Check if user already on waitlist
   * 2. Calculate position based on existing entries
   * 3. Insert into Supabase
   * 4. Update SlotManager hashmap to keep in sync
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   * @param userEmail - User email address
   * @param topic - Booking topic
   * @returns Waitlist entry with id and position, or null if failed
   */
  async addToWaitlist(
    date: string,
    time: string,
    userEmail: string,
    topic: string
  ): Promise<{ id: string; position: number } | null> {
    try {
      // Get current waitlist to calculate position
      const currentWaitlist = await this.getWaitlistForSlot(date, time)
      
      // Check if user is already on waitlist
      if (currentWaitlist.some((e) => e.user_email === userEmail)) {
        return null
      }

      const position = currentWaitlist.length + 1
      const expiresAt = addHours(new Date(), WAITLIST_EXPIRY_HOURS).toISOString()

      // Insert into Supabase
      const { data, error } = await supabase
        .from('waitlist')
        .insert({
          date,
          time,
          user_email: userEmail,
          topic,
          position,
          expires_at: expiresAt,
        })
        .select()
        .single()

      if (error) {
        console.error('Error adding to waitlist in Supabase:', error)
        return null
      }

      // Update SlotManager hashmap
      if (this.slotManager && data) {
        const waitlistData: WaitlistEntryData = {
          id: data.id,
          user_email: data.user_email,
          topic: data.topic,
          position: data.position,
        }
        this.slotManager.addToWaitlist(date, time, waitlistData)
      }

      return {
        id: data.id,
        position: data.position,
      }
    } catch (error) {
      console.error('Error in addToWaitlist:', error)
      return null
    }
  }

  /**
   * Get waitlist entries for a slot
   * 
   * Uses SlotManager hashmap if available (fast), otherwise queries Supabase.
   * Only returns non-expired entries.
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   * @returns Array of waitlist entries, sorted by position
   */
  async getWaitlistForSlot(date: string, time: string): Promise<WaitlistEntry[]> {
    try {
      if (this.slotManager) {
        const waitlistData = this.slotManager.getWaitlistForSlot(date, time)
        
        // Convert to WaitlistEntry format (need to query Supabase for full data)
        if (waitlistData.length > 0) {
          const ids = waitlistData.map((e) => e.id)
          const { data, error } = await supabase
            .from('waitlist')
            .select('*')
            .in('id', ids)
            .order('position', { ascending: true })

          if (!error && data) {
            return data
          }
        }
        
        return []
      }

      // Fallback to Supabase
      const { data, error } = await supabase
        .from('waitlist')
        .select('*')
        .eq('date', date)
        .eq('time', time)
        .gt('expires_at', new Date().toISOString()) // Only non-expired
        .order('position', { ascending: true })

      if (error) {
        console.error('Error getting waitlist from Supabase:', error)
        return []
      }

      return data || []
    } catch (error) {
      console.error('Error in getWaitlistForSlot:', error)
      return []
    }
  }

  /**
   * Get first person on waitlist for a slot
   */
  async getFirstOnWaitlist(date: string, time: string): Promise<WaitlistEntry | null> {
    try {
      const waitlist = await this.getWaitlistForSlot(date, time)
      return waitlist.length > 0 ? waitlist[0] : null
    } catch (error) {
      console.error('Error in getFirstOnWaitlist:', error)
      return null
    }
  }

  /**
   * Remove entry from waitlist
   * 
   * Flow:
   * 1. Get entry to know date/time
   * 2. Delete from Supabase
   * 3. Update SlotManager hashmap
   * 4. Recalculate positions for remaining entries
   * 
   * @param waitlistId - ID of waitlist entry to remove
   * @returns true if removed successfully, false otherwise
   */
  async removeFromWaitlist(waitlistId: string): Promise<boolean> {
    try {
      // Get entry to know date/time
      const { data: entry, error: fetchError } = await supabase
        .from('waitlist')
        .select('date, time')
        .eq('id', waitlistId)
        .single()

      if (fetchError || !entry) {
        console.error('Waitlist entry not found:', waitlistId)
        return false
      }

      // Delete from Supabase
      const { error } = await supabase
        .from('waitlist')
        .delete()
        .eq('id', waitlistId)

      if (error) {
        console.error('Error removing from waitlist in Supabase:', error)
        return false
      }

      // Update SlotManager hashmap
      if (this.slotManager) {
        this.slotManager.removeFromWaitlist(entry.date, entry.time, waitlistId)
      }

      // Recalculate positions for remaining entries
      await this.recalculatePositions(entry.date, entry.time)

      return true
    } catch (error) {
      console.error('Error in removeFromWaitlist:', error)
      return false
    }
  }

  /**
   * Recalculate positions for waitlist entries after removal
   */
  private async recalculatePositions(date: string, time: string): Promise<void> {
    try {
      const waitlist = await this.getWaitlistForSlot(date, time)
      
      // Update positions in Supabase
      for (let i = 0; i < waitlist.length; i++) {
        const newPosition = i + 1
        if (waitlist[i].position !== newPosition) {
          await supabase
            .from('waitlist')
            .update({ position: newPosition })
            .eq('id', waitlist[i].id)
        }
      }

      // Refresh SlotManager if available
      if (this.slotManager) {
        const waitlistData = this.slotManager.getWaitlistForSlot(date, time)
        waitlistData.forEach((entry, index) => {
          entry.position = index + 1
        })
      }
    } catch (error) {
      console.error('Error recalculating positions:', error)
    }
  }

  /**
   * Process waitlist when a slot becomes available (cancellation)
   * 
   * Gets the first person on waitlist, removes them from waitlist, and sends
   * waitlist notification email if a booking was created.
   * 
   * Note: This method does NOT create the booking itself. The caller should
   * create the booking using BookingService.createBooking() and pass the
   * created booking to this method for email notification.
   * 
   * @param date - Date in YYYY-MM-DD format
   * @param time - Time in HH:mm format
   * @param booking - Optional: Created booking from waitlist (if provided, sends email)
   * @returns First waitlist entry or null if waitlist is empty
   */
  async processWaitlistOnCancellation(
    date: string,
    time: string,
    booking?: Booking | null
  ): Promise<WaitlistEntry | null> {
    try {
      const firstEntry = await this.getFirstOnWaitlist(date, time)

      if (!firstEntry) {
        return null
      }

      // Remove from waitlist
      await this.removeFromWaitlist(firstEntry.id)

      // If booking was created, send waitlist notification email
      if (booking) {
        try {
          // Query Supabase to get complete booking record (source of truth)
          const { data: completeBooking, error: queryError } = await supabase
            .from('bookings')
            .select('*')
            .eq('id', booking.id)
            .single()

          if (!queryError && completeBooking) {
            // Send waitlist notification email (non-blocking)
            const emailTemplate = generateWaitlistNotificationEmail(completeBooking)
            await sendEmailWithRetry(
              completeBooking,
              emailTemplate.subject,
              emailTemplate.htmlBody
            )

            // Create calendar event (non-blocking)
            try {
              const calendarEventId = await createCalendarEventWithRetry(completeBooking)
              if (calendarEventId) {
                // Update Supabase with calendar_event_id
                await supabase
                  .from('bookings')
                  .update({ calendar_event_id: calendarEventId })
                  .eq('id', completeBooking.id)
              }
            } catch (calendarError) {
              console.error('Error creating calendar event for waitlist booking:', calendarError)
              // Don't fail the waitlist processing if calendar fails
            }
          }
        } catch (emailError) {
          console.error('Error sending waitlist notification email:', emailError)
          // Don't fail the waitlist processing if email fails
        }
      }

      return firstEntry
    } catch (error) {
      console.error('Error in processWaitlistOnCancellation:', error)
      return null
    }
  }

  /**
   * Expire old waitlist entries
   * 
   * Removes waitlist entries older than 24 hours from both Supabase and SlotManager.
   * 
   * @returns Number of expired entries removed
   */
  async expireOldWaitlistEntries(): Promise<number> {
    try {
      const now = new Date().toISOString()

      // Delete expired entries from Supabase
      const { data: deleted, error } = await supabase
        .from('waitlist')
        .delete()
        .lt('expires_at', now)
        .select()

      if (error) {
        console.error('Error expiring waitlist entries:', error)
        return 0
      }

      const expiredCount = deleted?.length || 0

      // Update SlotManager hashmap
      if (this.slotManager && deleted) {
        for (const entry of deleted) {
          this.slotManager.removeFromWaitlist(entry.date, entry.time, entry.id)
        }
      }

      return expiredCount
    } catch (error) {
      console.error('Error in expireOldWaitlistEntries:', error)
      return 0
    }
  }

  /**
   * Get user's position in waitlist
   */
  async getUserWaitlistPosition(
    date: string,
    time: string,
    userEmail: string
  ): Promise<number | null> {
    try {
      const waitlist = await this.getWaitlistForSlot(date, time)
      const entry = waitlist.find((e) => e.user_email === userEmail)

      return entry ? entry.position : null
    } catch (error) {
      console.error('Error in getUserWaitlistPosition:', error)
      return null
    }
  }
}
