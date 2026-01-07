import { NextRequest, NextResponse } from 'next/server'
import { GroqService } from '@/services/groqService'
import { BookingService } from '@/services/bookingService'
import { SlotManager } from '@/services/slotManager'
import { calculateDateRange } from '@/utils/dateRangeCalculator'

/**
 * API Route: Create Booking
 * 
 * Handles booking creation with email and calendar integration.
 * This is a server-side route to avoid bundling googleapis in the client.
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { bookingCode, topic, date, time, userEmail } = body

    if (!bookingCode || !topic || !date || !time || !userEmail) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Initialize services (server-side only)
    const groqService = new GroqService()
    const slotManager = new SlotManager()
    
    // Calculate date range and initialize slot manager
    // Use the booking date to determine the range (±7 days around it)
    const dateRange = calculateDateRange(date)
    await slotManager.initialize(dateRange)
    
    const bookingService = new BookingService(groqService, slotManager)

    // Create booking (includes email and calendar operations)
    const result = await bookingService.createBooking(
      bookingCode,
      topic,
      date,
      time,
      userEmail
    )

    return NextResponse.json(result)
  } catch (error) {
    console.error('Error in create booking API:', error)
    return NextResponse.json(
      { 
        error: 'Failed to create booking',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

