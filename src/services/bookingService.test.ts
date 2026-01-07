import { BookingService } from './bookingService'
import { GroqService } from './groqService'
import { SlotManager } from './slotManager'
import { supabase } from '../lib/supabase'

// Mock dependencies
jest.mock('../lib/supabase')
jest.mock('./groqService')
jest.mock('./emailService')
jest.mock('./calendarService')
jest.mock('../templates/emailTemplates')
jest.mock('./slotManager')

// Import mocked services
import { sendEmailWithRetry } from './emailService'
import { createCalendarEventWithRetry, updateCalendarEventWithRetry, deleteCalendarEventWithRetry } from './calendarService'
import { generateBookingConfirmationEmail, generateRescheduleConfirmationEmail, generateCancellationConfirmationEmail } from '../templates/emailTemplates'

const mockSendEmailWithRetry = sendEmailWithRetry as jest.MockedFunction<typeof sendEmailWithRetry>
const mockCreateCalendarEventWithRetry = createCalendarEventWithRetry as jest.MockedFunction<typeof createCalendarEventWithRetry>
const mockUpdateCalendarEventWithRetry = updateCalendarEventWithRetry as jest.MockedFunction<typeof updateCalendarEventWithRetry>
const mockDeleteCalendarEventWithRetry = deleteCalendarEventWithRetry as jest.MockedFunction<typeof deleteCalendarEventWithRetry>
const mockGenerateBookingConfirmationEmail = generateBookingConfirmationEmail as jest.MockedFunction<typeof generateBookingConfirmationEmail>
const mockGenerateRescheduleConfirmationEmail = generateRescheduleConfirmationEmail as jest.MockedFunction<typeof generateRescheduleConfirmationEmail>
const mockGenerateCancellationConfirmationEmail = generateCancellationConfirmationEmail as jest.MockedFunction<typeof generateCancellationConfirmationEmail>

describe('BookingService', () => {
  let bookingService: BookingService
  let mockGroqService: jest.Mocked<GroqService>
  let mockSlotManager: jest.Mocked<SlotManager>
  const mockSupabase = supabase as jest.Mocked<typeof supabase>

  beforeEach(() => {
    jest.clearAllMocks()
    mockGroqService = {
      generateBookingCode: jest.fn(),
    } as any
    mockSlotManager = {
      isSlotAvailable: jest.fn().mockResolvedValue(true),
      getBookingByCode: jest.fn(),
      addBooking: jest.fn(),
      removeBooking: jest.fn(),
    } as any
    bookingService = new BookingService(mockGroqService, mockSlotManager)
    
    // Setup default mocks for email/calendar services
    mockSendEmailWithRetry.mockResolvedValue(true)
    mockCreateCalendarEventWithRetry.mockResolvedValue('calendar-event-id-123')
    mockUpdateCalendarEventWithRetry.mockResolvedValue('calendar-event-id-456')
    mockDeleteCalendarEventWithRetry.mockResolvedValue(true)
    mockGenerateBookingConfirmationEmail.mockReturnValue({
      subject: 'Test Subject',
      htmlBody: '<html>Test Body</html>',
    })
    mockGenerateRescheduleConfirmationEmail.mockReturnValue({
      subject: 'Test Subject',
      htmlBody: '<html>Test Body</html>',
    })
    mockGenerateCancellationConfirmationEmail.mockReturnValue({
      subject: 'Test Subject',
      htmlBody: '<html>Test Body</html>',
    })
  })

  describe('isBookingCodeUnique', () => {
    it('should return true when booking code is unique', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockLimit = jest.fn().mockResolvedValue({
        data: [],
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        limit: mockLimit,
      })

      const result = await bookingService.isBookingCodeUnique('KY-1234')
      expect(result).toBe(true)
    })

    it('should return false when booking code exists', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockLimit = jest.fn().mockResolvedValue({
        data: [{ id: '123' }],
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        limit: mockLimit,
      })

      const result = await bookingService.isBookingCodeUnique('KY-1234')
      expect(result).toBe(false)
    })
  })

  describe('generateUniqueBookingCode', () => {
    it('should generate unique booking code', async () => {
      mockGroqService.generateBookingCode.mockResolvedValue('KY-1234')

      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockLimit = jest.fn().mockResolvedValue({
        data: [],
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        limit: mockLimit,
      })

      const result = await bookingService.generateUniqueBookingCode(
        'KYC/Onboarding'
      )
      expect(result).toMatch(/^KY-\d{4}$/)
    })

    it('should retry if code is not unique', async () => {
      mockGroqService.generateBookingCode
        .mockResolvedValueOnce('KY-1234')
        .mockResolvedValueOnce('KY-5678')

      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockLimit = jest
        .fn()
        .mockResolvedValueOnce({
          data: [{ id: '123' }], // First code exists
          error: null,
        })
        .mockResolvedValueOnce({
          data: [], // Second code is unique
          error: null,
        })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        limit: mockLimit,
      })

      const result = await bookingService.generateUniqueBookingCode(
        'KYC/Onboarding'
      )
      expect(result).toBe('KY-5678')
    })
  })

  describe('createBooking', () => {
    it('should create booking successfully with email and calendar', async () => {
      const mockBooking = {
        id: '123',
        booking_code: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
        user_email: 'user@example.com',
        status: 'active' as const,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      }

      // Mock isBookingCodeUnique check
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockLimit = jest.fn().mockResolvedValue({
        data: [],
        error: null,
      })

      // Mock insert
      const mockInsert = jest.fn().mockReturnThis()
      const mockSingle = jest.fn()
        .mockResolvedValueOnce({
          data: mockBooking,
          error: null,
        })
        .mockResolvedValueOnce({
          data: mockBooking,
          error: null,
        })

      // Mock update calendar_event_id
      const mockUpdate = jest.fn().mockReturnThis()
      const mockUpdateResolved = jest.fn().mockResolvedValue({
        data: { ...mockBooking, calendar_event_id: 'calendar-event-id-123' },
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        insert: mockInsert,
        update: mockUpdate,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        eq: jest.fn().mockReturnValue({
          limit: mockLimit,
          single: mockSingle,
        }),
      })
      mockInsert.mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: mockSingle,
        }),
      })
      mockUpdate.mockReturnValue({
        eq: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: mockUpdateResolved,
          }),
        }),
      })

      const result = await bookingService.createBooking(
        'KY-1234',
        'KYC/Onboarding',
        '2024-01-15',
        '14:00',
        'user@example.com'
      )

      expect(result.booking).toBeTruthy()
      expect(result.booking?.booking_code).toBe('KY-1234')
      expect(result.emailSent).toBe(true)
      expect(result.calendarCreated).toBe(true)
      expect(result.calendarEventId).toBe('calendar-event-id-123')
      expect(mockSendEmailWithRetry).toHaveBeenCalledTimes(1)
      expect(mockCreateCalendarEventWithRetry).toHaveBeenCalledTimes(1)
    })

    it('should create booking even if email fails', async () => {
      mockSendEmailWithRetry.mockResolvedValue(false)
      
      const mockBooking = {
        id: '123',
        booking_code: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
        user_email: 'user@example.com',
        status: 'active' as const,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      }

      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockLimit = jest.fn().mockResolvedValue({
        data: [],
        error: null,
      })

      const mockInsert = jest.fn().mockReturnThis()
      const mockSingle = jest.fn()
        .mockResolvedValueOnce({
          data: mockBooking,
          error: null,
        })
        .mockResolvedValueOnce({
          data: mockBooking,
          error: null,
        })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        insert: mockInsert,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        limit: mockLimit,
        single: mockSingle,
      })
      mockInsert.mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: mockSingle,
        }),
      })

      const result = await bookingService.createBooking(
        'KY-1234',
        'KYC/Onboarding',
        '2024-01-15',
        '14:00',
        'user@example.com'
      )

      expect(result.booking).toBeTruthy()
      expect(result.emailSent).toBe(false)
      expect(result.calendarCreated).toBe(true)
      expect(result.errors).toContain('Failed to send confirmation email')
    })

    it('should create booking even if calendar fails', async () => {
      mockCreateCalendarEventWithRetry.mockResolvedValue(null)
      
      const mockBooking = {
        id: '123',
        booking_code: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
        user_email: 'user@example.com',
        status: 'active' as const,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      }

      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockLimit = jest.fn().mockResolvedValue({
        data: [],
        error: null,
      })

      const mockInsert = jest.fn().mockReturnThis()
      const mockSingle = jest.fn()
        .mockResolvedValueOnce({
          data: mockBooking,
          error: null,
        })
        .mockResolvedValueOnce({
          data: mockBooking,
          error: null,
        })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        insert: mockInsert,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        limit: mockLimit,
        single: mockSingle,
      })
      mockInsert.mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: mockSingle,
        }),
      })

      const result = await bookingService.createBooking(
        'KY-1234',
        'KYC/Onboarding',
        '2024-01-15',
        '14:00',
        'user@example.com'
      )

      expect(result.booking).toBeTruthy()
      expect(result.emailSent).toBe(true)
      expect(result.calendarCreated).toBe(false)
      expect(result.errors).toContain('Failed to create calendar event')
    })

    it('should generate new code if provided code is not unique', async () => {
      mockGroqService.generateBookingCode.mockResolvedValue('KY-9999')

      const mockBooking = {
        id: '123',
        booking_code: 'KY-9999',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
        user_email: 'user@example.com',
        status: 'active' as const,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      }

      const mockSelect2 = jest.fn().mockReturnThis()
      const mockEq2 = jest.fn().mockReturnThis()
      const mockLimit2 = jest
        .fn()
        .mockResolvedValueOnce({
          data: [{ id: '123' }], // First check: code exists
          error: null,
        })
        .mockResolvedValueOnce({
          data: [], // Second check: new code is unique
          error: null,
        })

      const mockInsert2 = jest.fn().mockReturnThis()
      const mockSingle2 = jest.fn()
        .mockResolvedValueOnce({
          data: mockBooking,
          error: null,
        })
        .mockResolvedValueOnce({
          data: mockBooking,
          error: null,
        })

      mockSupabase.from.mockReturnValue({
        select: mockSelect2,
        insert: mockInsert2,
      } as any)
      mockSelect2.mockReturnValue({
        eq: mockEq2,
      })
      mockEq2.mockReturnValue({
        limit: mockLimit2,
      })
      mockInsert2.mockReturnValue({
        select: jest.fn().mockReturnValue({
          single: mockSingle2,
        }),
      })

      const result = await bookingService.createBooking(
        'KY-1234',
        'KYC/Onboarding',
        '2024-01-15',
        '14:00',
        'user@example.com'
      )

      expect(result.booking?.booking_code).toBe('KY-9999')
    })
  })

  describe('getBookingByCode', () => {
    it('should retrieve booking by code', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockSingle = jest.fn().mockResolvedValue({
        data: {
          id: '123',
          booking_code: 'KY-1234',
          topic: 'KYC/Onboarding',
          date: '2024-01-15',
          time: '14:00',
          user_email: 'user@example.com',
          status: 'active',
        },
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        eq: mockEq,
        single: mockSingle,
      })

      const result = await bookingService.getBookingByCode('KY-1234')
      expect(result).toBeTruthy()
      expect(result?.booking_code).toBe('KY-1234')
    })

    it('should return null if booking not found', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockSingle = jest.fn().mockResolvedValue({
        data: null,
        error: { code: 'PGRST116', message: 'No rows returned' },
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        eq: mockEq,
        single: mockSingle,
      })

      const result = await bookingService.getBookingByCode('KY-9999')
      expect(result).toBeNull()
    })
  })

  describe('updateBooking', () => {
    it('should update booking topic with email', async () => {
      const oldBooking = {
        id: '123',
        booking_code: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
        user_email: 'user@example.com',
        status: 'active' as const,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      }

      const newBooking = {
        ...oldBooking,
        topic: 'SIP/Mandates',
      }

      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockSingle = jest.fn()
        .mockResolvedValueOnce({ data: oldBooking, error: null })
        .mockResolvedValueOnce({ data: newBooking, error: null })
        .mockResolvedValueOnce({ data: newBooking, error: null })

      const mockUpdate = jest.fn().mockReturnThis()

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        update: mockUpdate,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        single: mockSingle,
      })
      mockUpdate.mockReturnValue({
        eq: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: mockSingle,
          }),
        }),
      })

      const result = await bookingService.updateBooking('KY-1234', {
        topic: 'SIP/Mandates',
      })

      expect(result.booking).toBeTruthy()
      expect(result.booking?.topic).toBe('SIP/Mandates')
      expect(result.emailSent).toBe(true)
      expect(mockSendEmailWithRetry).toHaveBeenCalledTimes(1)
    })

    it('should update booking date and time with email and calendar', async () => {
      const oldBooking = {
        id: '123',
        booking_code: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
        user_email: 'user@example.com',
        calendar_event_id: 'old-event-id',
        status: 'active' as const,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      }

      const newBooking = {
        ...oldBooking,
        date: '2024-01-20',
        time: '15:00',
      }

      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockSingle = jest.fn()
        .mockResolvedValueOnce({ data: oldBooking, error: null })
        .mockResolvedValueOnce({ data: newBooking, error: null })
        .mockResolvedValueOnce({ data: newBooking, error: null })

      const mockUpdate = jest.fn().mockReturnThis()
      const mockUpdateResolved = jest.fn().mockResolvedValue({
        data: { ...newBooking, calendar_event_id: 'new-event-id' },
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        update: mockUpdate,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        single: mockSingle,
      })
      mockUpdate.mockReturnValue({
        eq: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: mockSingle,
          }),
          update: jest.fn().mockReturnValue({
            eq: jest.fn().mockReturnValue({
              select: jest.fn().mockReturnValue({
                single: mockUpdateResolved,
              }),
            }),
          }),
        }),
      })

      const result = await bookingService.updateBooking('KY-1234', {
        date: '2024-01-20',
        time: '15:00',
      })

      expect(result.booking).toBeTruthy()
      expect(result.booking?.date).toBe('2024-01-20')
      expect(result.booking?.time).toBe('15:00')
      expect(result.emailSent).toBe(true)
      expect(result.calendarCreated).toBe(true)
      expect(mockUpdateCalendarEventWithRetry).toHaveBeenCalledTimes(1)
    })
  })

  describe('cancelBooking', () => {
    it('should cancel booking successfully with email and calendar deletion', async () => {
      const existingBooking = {
        id: '123',
        booking_code: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
        user_email: 'user@example.com',
        calendar_event_id: 'calendar-event-id-123',
        status: 'active' as const,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      }

      const cancelledBooking = {
        ...existingBooking,
        status: 'cancelled' as const,
      }

      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockSingle = jest.fn()
        .mockResolvedValueOnce({ data: existingBooking, error: null })
        .mockResolvedValueOnce({ data: cancelledBooking, error: null })

      const mockUpdate = jest.fn().mockReturnThis()

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        update: mockUpdate,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        single: mockSingle,
      })
      mockUpdate.mockReturnValue({
        eq: jest.fn().mockResolvedValue({
          data: null,
          error: null,
        }),
      })

      const result = await bookingService.cancelBooking('KY-1234')
      
      expect(result.booking).toBeTruthy()
      expect(result.booking?.status).toBe('cancelled')
      expect(result.emailSent).toBe(true)
      expect(mockDeleteCalendarEventWithRetry).toHaveBeenCalledTimes(1)
    })

    it('should cancel booking even if email fails', async () => {
      mockSendEmailWithRetry.mockResolvedValue(false)
      
      const existingBooking = {
        id: '123',
        booking_code: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
        user_email: 'user@example.com',
        status: 'active' as const,
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      }

      const cancelledBooking = {
        ...existingBooking,
        status: 'cancelled' as const,
      }

      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockSingle = jest.fn()
        .mockResolvedValueOnce({ data: existingBooking, error: null })
        .mockResolvedValueOnce({ data: cancelledBooking, error: null })

      const mockUpdate = jest.fn().mockReturnThis()

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        update: mockUpdate,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        single: mockSingle,
      })
      mockUpdate.mockReturnValue({
        eq: jest.fn().mockResolvedValue({
          data: null,
          error: null,
        }),
      })

      const result = await bookingService.cancelBooking('KY-1234')
      
      expect(result.booking).toBeTruthy()
      expect(result.emailSent).toBe(false)
      expect(result.errors).toContain('Failed to send cancellation confirmation email')
    })

    it('should return error result on database error', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockSingle = jest.fn().mockResolvedValue({
        data: null,
        error: { code: 'PGRST116', message: 'Not found' },
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        single: mockSingle,
      })

      const result = await bookingService.cancelBooking('KY-1234')
      
      expect(result.booking).toBeNull()
      expect(result.errors).toContain('Booking not found')
    })
  })
})

