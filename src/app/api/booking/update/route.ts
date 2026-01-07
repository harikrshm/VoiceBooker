import { NextRequest, NextResponse } from 'next/server'
import { GroqService } from '@/services/groqService'
import { BookingService } from '@/services/bookingService'
import { SlotManager } from '@/services/slotManager'
import { calculateDateRange } from '@/utils/dateRangeCalculator'

/**
 * API Route: Update Booking (Reschedule)
 * 
 * Handles booking updates with email and calendar integration.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { bookingCode, updates } = body

    if (!bookingCode || !updates) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Initialize services (server-side only)
    const groqService = new GroqService()
    const slotManager = new SlotManager()
    
    // Calculate date range and initialize slot manager
    // Use the new date from updates if provided, otherwise use default range
    const preferredDate = updates.date || undefined
    const dateRange = calculateDateRange(preferredDate)
    await slotManager.initialize(dateRange)
    
    const bookingService = new BookingService(groqService, slotManager)

    // Update booking (includes email and calendar operations)
    const result = await bookingService.updateBooking(bookingCode, updates)

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error in update booking API:', error)
    return NextResponse.json(
      { 
        error: 'Failed to update booking',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

