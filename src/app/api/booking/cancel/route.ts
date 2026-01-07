import { NextRequest, NextResponse } from 'next/server'
import { GroqService } from '@/services/groqService'
import { BookingService } from '@/services/bookingService'
import { WaitlistService } from '@/services/waitlistService'
import { SlotManager } from '@/services/slotManager'
import { calculateDateRange } from '@/utils/dateRangeCalculator'

/**
 * API Route: Cancel Booking
 * 
 * Handles booking cancellation with email and calendar integration.
 * Also processes waitlist if someone is waiting for the cancelled slot.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { bookingCode, originalBooking } = body

    if (!bookingCode) {
      return NextResponse.json(
        { error: 'Missing booking code' },
        { status: 400 }
      )
    }

    // Initialize services (server-side only)
    const groqService = new GroqService()
    const slotManager = new SlotManager()
    
    // Calculate date range and initialize slot manager
    // Use the original booking date if available, otherwise use default range
    const preferredDate = originalBooking?.date || undefined
    const dateRange = calculateDateRange(preferredDate)
    await slotManager.initialize(dateRange)
    
    const bookingService = new BookingService(groqService, slotManager)
    const waitlistService = new WaitlistService(slotManager)

    // Cancel booking (includes email and calendar operations)
    const result = await bookingService.cancelBooking(bookingCode)

    // Process waitlist if slot was cancelled and someone is waiting
    if (result.booking && originalBooking) {
      const waitlistEntry = await waitlistService.processWaitlistOnCancellation(
        originalBooking.date,
        originalBooking.time
      )
      
      // If someone was on waitlist, create booking for them
      if (waitlistEntry) {
        const waitlistBookingCode = groqService.generateBookingCode(waitlistEntry.topic)
        const waitlistBookingResult = await bookingService.createBooking(
          waitlistBookingCode,
          waitlistEntry.topic,
          waitlistEntry.date,
          waitlistEntry.time,
          waitlistEntry.user_email
        )
        
        // Send waitlist notification email (processWaitlistOnCancellation will handle this if booking is passed)
        if (waitlistBookingResult.booking) {
          await waitlistService.processWaitlistOnCancellation(
            waitlistEntry.date,
            waitlistEntry.time,
            waitlistBookingResult.booking
          )
        }
      }
    }

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error in cancel booking API:', error)
    return NextResponse.json(
      { 
        error: 'Failed to cancel booking',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

