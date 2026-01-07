import { WaitlistService } from './waitlistService'
import { supabase, Booking } from '../lib/supabase'

// Mock Supabase
jest.mock('../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
  },
}))

// Mock email and calendar services
jest.mock('./emailService')
jest.mock('./calendarService')
jest.mock('../templates/emailTemplates')

// Import mocked services
import { sendEmailWithRetry } from './emailService'
import { createCalendarEventWithRetry } from './calendarService'
import { generateWaitlistNotificationEmail } from '../templates/emailTemplates'

const mockSendEmailWithRetry = sendEmailWithRetry as jest.MockedFunction<typeof sendEmailWithRetry>
const mockCreateCalendarEventWithRetry = createCalendarEventWithRetry as jest.MockedFunction<typeof createCalendarEventWithRetry>
const mockGenerateWaitlistNotificationEmail = generateWaitlistNotificationEmail as jest.MockedFunction<typeof generateWaitlistNotificationEmail>

describe('WaitlistService', () => {
  let waitlistService: WaitlistService
  const mockSupabase = supabase as jest.Mocked<typeof supabase>

  beforeEach(() => {
    jest.clearAllMocks()
    waitlistService = new WaitlistService()
    
    // Setup default mocks for email/calendar services
    mockSendEmailWithRetry.mockResolvedValue(true)
    mockCreateCalendarEventWithRetry.mockResolvedValue('calendar-event-id-123')
    mockGenerateWaitlistNotificationEmail.mockReturnValue({
      subject: 'Test Subject',
      htmlBody: '<html>Test Body</html>',
    })
  })

  describe('addToWaitlist', () => {
    it('should add user to waitlist with correct position', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockGt = jest.fn().mockReturnThis()
      const mockCount = jest.fn().mockResolvedValue({
        count: 2,
        error: null,
      })

      const mockInsert = jest.fn().mockReturnThis()
      const mockSingle = jest.fn().mockResolvedValue({
        data: {
          id: '123',
          date: '2024-01-15',
          time: '14:00',
          user_email: 'user@example.com',
          topic: 'KYC/Onboarding',
          position: 3,
          expires_at: new Date().toISOString(),
        },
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
        eq: mockEq,
        gt: mockGt,
        count: mockCount,
      })
      mockGt.mockReturnValue({
        count: mockCount,
      })
      mockInsert.mockReturnValue({
        select: mockSingle,
      })
      mockSingle.mockReturnValue({
        single: mockSingle,
      })

      const result = await waitlistService.addToWaitlist(
        '2024-01-15',
        '14:00',
        'user@example.com',
        'KYC/Onboarding'
      )

      expect(result).toBeTruthy()
      expect(result?.position).toBe(3)
    })

    it('should set position to 1 for first entry', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockGt = jest.fn().mockReturnThis()
      const mockCount = jest.fn().mockResolvedValue({
        count: 0,
        error: null,
      })

      const mockInsert = jest.fn().mockReturnThis()
      const mockSingle = jest.fn().mockResolvedValue({
        data: {
          id: '123',
          position: 1,
        },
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
        eq: mockEq,
        gt: mockGt,
        count: mockCount,
      })
      mockGt.mockReturnValue({
        count: mockCount,
      })
      mockInsert.mockReturnValue({
        select: mockSingle,
      })
      mockSingle.mockReturnValue({
        single: mockSingle,
      })

      const result = await waitlistService.addToWaitlist(
        '2024-01-15',
        '14:00',
        'user@example.com',
        'KYC/Onboarding'
      )

      expect(result?.position).toBe(1)
    })
  })

  describe('getWaitlistForSlot', () => {
    it('should return waitlist entries for a slot', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockGt = jest.fn().mockReturnThis()
      const mockOrder = jest.fn().mockResolvedValue({
        data: [
          {
            id: '1',
            position: 1,
            user_email: 'user1@example.com',
          },
          {
            id: '2',
            position: 2,
            user_email: 'user2@example.com',
          },
        ],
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
        gt: mockGt,
        order: mockOrder,
      })
      mockGt.mockReturnValue({
        order: mockOrder,
      })

      const result = await waitlistService.getWaitlistForSlot(
        '2024-01-15',
        '14:00'
      )

      expect(result.length).toBe(2)
      expect(result[0].position).toBe(1)
      expect(result[1].position).toBe(2)
    })

    it('should return empty array when no waitlist entries', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockGt = jest.fn().mockReturnThis()
      const mockOrder = jest.fn().mockResolvedValue({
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
        eq: mockEq,
        gt: mockGt,
        order: mockOrder,
      })
      mockGt.mockReturnValue({
        order: mockOrder,
      })

      const result = await waitlistService.getWaitlistForSlot(
        '2024-01-15',
        '14:00'
      )

      expect(result).toEqual([])
    })
  })

  describe('getFirstOnWaitlist', () => {
    it('should return first person on waitlist', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockGt = jest.fn().mockReturnThis()
      const mockOrder = jest.fn().mockResolvedValue({
        data: [
          {
            id: '1',
            position: 1,
            user_email: 'user1@example.com',
          },
        ],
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
        gt: mockGt,
        order: mockOrder,
      })
      mockGt.mockReturnValue({
        order: mockOrder,
      })

      const result = await waitlistService.getFirstOnWaitlist(
        '2024-01-15',
        '14:00'
      )

      expect(result).toBeTruthy()
      expect(result?.position).toBe(1)
    })

    it('should return null when waitlist is empty', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockGt = jest.fn().mockReturnThis()
      const mockOrder = jest.fn().mockResolvedValue({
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
        eq: mockEq,
        gt: mockGt,
        order: mockOrder,
      })
      mockGt.mockReturnValue({
        order: mockOrder,
      })

      const result = await waitlistService.getFirstOnWaitlist(
        '2024-01-15',
        '14:00'
      )

      expect(result).toBeNull()
    })
  })

  describe('processWaitlistOnCancellation', () => {
    it('should return first person and remove them from waitlist', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockGt = jest.fn().mockReturnThis()
      const mockOrder = jest.fn().mockResolvedValue({
        data: [
          {
            id: '1',
            position: 1,
            user_email: 'user1@example.com',
            date: '2024-01-15',
            time: '14:00',
            topic: 'KYC/Onboarding',
            created_at: '2024-01-01T00:00:00Z',
            expires_at: '2024-01-02T00:00:00Z',
          },
        ],
        error: null,
      })

      const mockDelete = jest.fn().mockReturnThis()
      const mockDeleteResolved = jest.fn().mockResolvedValue({
        data: null,
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        delete: mockDelete,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        eq: mockEq,
        gt: mockGt,
        order: mockOrder,
      })
      mockGt.mockReturnValue({
        order: mockOrder,
      })
      mockDelete.mockReturnValue({
        eq: mockDeleteResolved,
      })
      mockDeleteResolved.mockReturnValue({
        eq: mockDeleteResolved,
      })

      const result = await waitlistService.processWaitlistOnCancellation(
        '2024-01-15',
        '14:00'
      )

      expect(result).toBeTruthy()
      expect(result?.id).toBe('1')
    })

    it('should send email and create calendar event when booking is provided', async () => {
      const waitlistEntry = {
        id: '1',
        position: 1,
        user_email: 'user1@example.com',
        date: '2024-01-15',
        time: '14:00',
        topic: 'KYC/Onboarding',
        created_at: '2024-01-01T00:00:00Z',
        expires_at: '2024-01-02T00:00:00Z',
      }

      const booking: Booking = {
        id: 'booking-123',
        booking_code: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
        user_email: 'user1@example.com',
        status: 'active',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      }

      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockGt = jest.fn().mockReturnThis()
      const mockOrder = jest.fn().mockResolvedValue({
        data: [waitlistEntry],
        error: null,
      })

      const mockDelete = jest.fn().mockReturnThis()
      const mockDeleteResolved = jest.fn().mockResolvedValue({
        data: null,
        error: null,
      })

      const mockSingle = jest.fn().mockResolvedValue({
        data: booking,
        error: null,
      })

      const mockUpdate = jest.fn().mockReturnThis()
      const mockUpdateResolved = jest.fn().mockResolvedValue({
        data: { ...booking, calendar_event_id: 'calendar-event-id-123' },
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        delete: mockDelete,
        update: mockUpdate,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        eq: mockEq,
        gt: mockGt,
        order: mockOrder,
        single: mockSingle,
      })
      mockGt.mockReturnValue({
        order: mockOrder,
      })
      mockDelete.mockReturnValue({
        eq: mockDeleteResolved,
      })
      mockDeleteResolved.mockReturnValue({
        eq: mockDeleteResolved,
      })
      mockUpdate.mockReturnValue({
        eq: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            single: mockUpdateResolved,
          }),
        }),
      })

      const result = await waitlistService.processWaitlistOnCancellation(
        '2024-01-15',
        '14:00',
        booking
      )

      expect(result).toBeTruthy()
      expect(result?.id).toBe('1')
      expect(mockSendEmailWithRetry).toHaveBeenCalledTimes(1)
      expect(mockCreateCalendarEventWithRetry).toHaveBeenCalledTimes(1)
    })

    it('should handle email failure gracefully', async () => {
      mockSendEmailWithRetry.mockResolvedValue(false)
      
      const waitlistEntry = {
        id: '1',
        position: 1,
        user_email: 'user1@example.com',
        date: '2024-01-15',
        time: '14:00',
        topic: 'KYC/Onboarding',
        created_at: '2024-01-01T00:00:00Z',
        expires_at: '2024-01-02T00:00:00Z',
      }

      const booking: Booking = {
        id: 'booking-123',
        booking_code: 'KY-1234',
        topic: 'KYC/Onboarding',
        date: '2024-01-15',
        time: '14:00',
        user_email: 'user1@example.com',
        status: 'active',
        created_at: '2024-01-01T00:00:00Z',
        updated_at: '2024-01-01T00:00:00Z',
      }

      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockGt = jest.fn().mockReturnThis()
      const mockOrder = jest.fn().mockResolvedValue({
        data: [waitlistEntry],
        error: null,
      })

      const mockDelete = jest.fn().mockReturnThis()
      const mockDeleteResolved = jest.fn().mockResolvedValue({
        data: null,
        error: null,
      })

      const mockSingle = jest.fn().mockResolvedValue({
        data: booking,
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        delete: mockDelete,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        eq: mockEq,
        gt: mockGt,
        order: mockOrder,
        single: mockSingle,
      })
      mockGt.mockReturnValue({
        order: mockOrder,
      })
      mockDelete.mockReturnValue({
        eq: mockDeleteResolved,
      })
      mockDeleteResolved.mockReturnValue({
        eq: mockDeleteResolved,
      })

      const result = await waitlistService.processWaitlistOnCancellation(
        '2024-01-15',
        '14:00',
        booking
      )

      expect(result).toBeTruthy()
      // Waitlist processing should still succeed even if email fails
      expect(mockSendEmailWithRetry).toHaveBeenCalledTimes(1)
    })
  })

  describe('expireOldWaitlistEntries', () => {
    it('should delete expired entries', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockLt = jest.fn().mockReturnThis()
      const mockSelectResolved = jest.fn().mockResolvedValue({
        data: [{ id: '1' }, { id: '2' }],
        error: null,
      })

      const mockDelete = jest.fn().mockReturnThis()
      const mockDeleteResolved = jest.fn().mockResolvedValue({
        data: null,
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
        delete: mockDelete,
      } as any)
      mockSelect.mockReturnValue({
        lt: mockLt,
      })
      mockLt.mockReturnValue({
        select: mockSelectResolved,
      })
      mockDelete.mockReturnValue({
        lt: mockDeleteResolved,
      })

      const result = await waitlistService.expireOldWaitlistEntries()
      expect(result).toBe(2)
    })

    it('should return 0 when no expired entries', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockLt = jest.fn().mockReturnThis()
      const mockSelectResolved = jest.fn().mockResolvedValue({
        data: [],
        error: null,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
      } as any)
      mockSelect.mockReturnValue({
        lt: mockLt,
      })
      mockLt.mockReturnValue({
        select: mockSelectResolved,
      })

      const result = await waitlistService.expireOldWaitlistEntries()
      expect(result).toBe(0)
    })
  })

  describe('getUserWaitlistPosition', () => {
    it('should return user position in waitlist', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockGt = jest.fn().mockReturnThis()
      const mockSingle = jest.fn().mockResolvedValue({
        data: {
          position: 2,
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
        gt: mockGt,
        single: mockSingle,
      })
      mockGt.mockReturnValue({
        single: mockSingle,
      })

      const result = await waitlistService.getUserWaitlistPosition(
        '2024-01-15',
        '14:00',
        'user@example.com'
      )

      expect(result).toBe(2)
    })

    it('should return null if user not on waitlist', async () => {
      const mockSelect = jest.fn().mockReturnThis()
      const mockEq = jest.fn().mockReturnThis()
      const mockGt = jest.fn().mockReturnThis()
      const mockSingle = jest.fn().mockResolvedValue({
        data: null,
        error: { code: 'PGRST116' },
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
      } as any)
      mockSelect.mockReturnValue({
        eq: mockEq,
      })
      mockEq.mockReturnValue({
        eq: mockEq,
        gt: mockGt,
        single: mockSingle,
      })
      mockGt.mockReturnValue({
        single: mockSingle,
      })

      const result = await waitlistService.getUserWaitlistPosition(
        '2024-01-15',
        '14:00',
        'user@example.com'
      )

      expect(result).toBeNull()
    })
  })
})

