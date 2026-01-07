/**
 * Unit tests for Calendar Service
 */

import {
  createCalendarEvent,
  updateCalendarEvent,
  deleteCalendarEvent,
  createCalendarEventWithRetry,
  updateCalendarEventWithRetry,
  deleteCalendarEventWithRetry,
} from './calendarService'
import { Booking } from '../lib/supabase'

// Mock googleapis
const mockInsert = jest.fn()
const mockDelete = jest.fn()
const mockCalendar = {
  events: {
    insert: mockInsert,
    delete: mockDelete,
  },
}

const mockJWT = jest.fn().mockImplementation(() => ({
  // Mock JWT auth object
}))

jest.mock('googleapis', () => ({
  google: {
    auth: {
      JWT: mockJWT,
    },
    calendar: jest.fn(() => mockCalendar),
  },
}))

// Mock googleServiceAccount
jest.mock('../lib/googleServiceAccount', () => ({
  getGoogleCalendarClient: jest.fn(() => Promise.resolve(mockCalendar)),
  loadServiceAccountCredentials: jest.fn(() => ({
    client_email: 'test@test-project.iam.gserviceaccount.com',
    private_key: '-----BEGIN PRIVATE KEY-----\nMOCK_KEY\n-----END PRIVATE KEY-----\n',
  })),
}))

// Mock dateTimeConverter
jest.mock('../utils/dateTimeConverter', () => ({
  convertToGoogleCalendarFormat: jest.fn((date: string, time: string) => {
    return `${date}T${time}:00+05:30`
  }),
}))

describe('calendarService', () => {
  const mockBooking: Booking = {
    id: 'test-id',
    booking_code: 'KY-1234',
    topic: 'KYC/Onboarding',
    date: '2026-01-15',
    time: '14:00',
    user_email: 'user@example.com',
    status: 'active',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  }

  const mockBookingWithCalendarId: Booking = {
    ...mockBooking,
    calendar_event_id: 'calendar-event-id-123',
  }

  beforeEach(() => {
    jest.clearAllMocks()
    // Setup default environment variable
    process.env.GOOGLE_CALENDAR_ID = 'test-calendar-id@group.calendar.google.com'
  })

  afterEach(() => {
    delete process.env.GOOGLE_CALENDAR_ID
  })

  describe('createCalendarEvent', () => {
    it('should create calendar event successfully', async () => {
      mockInsert.mockResolvedValue({ data: { id: 'new-event-id' } })

      const result = await createCalendarEvent(mockBooking)

      expect(result).toBe('new-event-id')
      expect(mockInsert).toHaveBeenCalledTimes(1)
      expect(mockInsert).toHaveBeenCalledWith({
        calendarId: 'test-calendar-id@group.calendar.google.com',
        requestBody: expect.objectContaining({
          summary: 'KYC/Onboarding',
          description: expect.stringContaining('Booking Code: KY-1234'),
          start: expect.objectContaining({
            dateTime: expect.stringContaining('2026-01-15T14:00:00'),
            timeZone: 'Asia/Kolkata',
          }),
          end: expect.objectContaining({
            dateTime: expect.stringContaining('2026-01-15T14:30:00'),
            timeZone: 'Asia/Kolkata',
          }),
        }),
      })
    })

    it('should return null if booking missing user_email', async () => {
      const bookingWithoutEmail = { ...mockBooking, user_email: '' }

      const result = await createCalendarEvent(bookingWithoutEmail)

      expect(result).toBeNull()
      expect(mockInsert).not.toHaveBeenCalled()
    })

    it('should return null on Calendar API error', async () => {
      mockInsert.mockRejectedValue(new Error('Calendar API error'))

      const result = await createCalendarEvent(mockBooking)

      expect(result).toBeNull()
      expect(mockInsert).toHaveBeenCalledTimes(1)
    })

    it('should return null if event ID not returned', async () => {
      mockInsert.mockResolvedValue({ data: {} })

      const result = await createCalendarEvent(mockBooking)

      expect(result).toBeNull()
    })
  })

  describe('updateCalendarEvent', () => {
    it('should update calendar event by deleting old and creating new', async () => {
      mockDelete.mockResolvedValue({})
      mockInsert.mockResolvedValue({ data: { id: 'new-event-id' } })

      const newBooking = { ...mockBooking, date: '2026-01-16', time: '15:00' }

      const result = await updateCalendarEvent(mockBookingWithCalendarId, newBooking)

      expect(result).toBe('new-event-id')
      expect(mockDelete).toHaveBeenCalledTimes(1)
      expect(mockInsert).toHaveBeenCalledTimes(1)
    })

    it('should create new event even if old event deletion fails', async () => {
      mockDelete.mockRejectedValue(new Error('Delete failed'))
      mockInsert.mockResolvedValue({ data: { id: 'new-event-id' } })

      const newBooking = { ...mockBooking, date: '2026-01-16', time: '15:00' }

      const result = await updateCalendarEvent(mockBookingWithCalendarId, newBooking)

      expect(result).toBe('new-event-id')
      expect(mockInsert).toHaveBeenCalledTimes(1)
    })

    it('should return null if old booking missing user_email', async () => {
      const oldBookingWithoutEmail = { ...mockBookingWithCalendarId, user_email: '' }
      const newBooking = { ...mockBooking, date: '2026-01-16' }

      const result = await updateCalendarEvent(oldBookingWithoutEmail, newBooking)

      expect(result).toBeNull()
    })
  })

  describe('deleteCalendarEvent', () => {
    it('should delete calendar event successfully', async () => {
      mockDelete.mockResolvedValue({})

      const result = await deleteCalendarEvent(mockBookingWithCalendarId)

      expect(result).toBe(true)
      expect(mockDelete).toHaveBeenCalledTimes(1)
      expect(mockDelete).toHaveBeenCalledWith({
        calendarId: 'test-calendar-id@group.calendar.google.com',
        eventId: 'calendar-event-id-123',
      })
    })

    it('should return true if booking has no calendar_event_id', async () => {
      const result = await deleteCalendarEvent(mockBooking)

      expect(result).toBe(true)
      expect(mockDelete).not.toHaveBeenCalled()
    })

    it('should return true if event not found (404 error)', async () => {
      const error: any = new Error('Not found')
      error.response = { status: 404 }
      mockDelete.mockRejectedValue(error)

      const result = await deleteCalendarEvent(mockBookingWithCalendarId)

      expect(result).toBe(true) // 404 is acceptable
    })

    it('should return false on other Calendar API errors', async () => {
      mockDelete.mockRejectedValue(new Error('Calendar API error'))

      const result = await deleteCalendarEvent(mockBookingWithCalendarId)

      expect(result).toBe(false)
    })

    it('should return false if booking missing user_email', async () => {
      const bookingWithoutEmail = { ...mockBookingWithCalendarId, user_email: '' }

      const result = await deleteCalendarEvent(bookingWithoutEmail)

      expect(result).toBe(false)
      expect(mockDelete).not.toHaveBeenCalled()
    })
  })

  describe('createCalendarEventWithRetry', () => {
    it('should succeed on first attempt', async () => {
      mockInsert.mockResolvedValue({ data: { id: 'event-id' } })

      const result = await createCalendarEventWithRetry(mockBooking)

      expect(result).toBe('event-id')
      expect(mockInsert).toHaveBeenCalledTimes(1)
    })

    it('should retry once on failure and succeed', async () => {
      mockInsert
        .mockRejectedValueOnce(new Error('First attempt failed'))
        .mockResolvedValueOnce({ data: { id: 'event-id' } })

      const result = await createCalendarEventWithRetry(mockBooking)

      expect(result).toBe('event-id')
      expect(mockInsert).toHaveBeenCalledTimes(2)
    })

    it('should return null if both attempts fail', async () => {
      mockInsert.mockRejectedValue(new Error('Calendar API error'))

      const result = await createCalendarEventWithRetry(mockBooking)

      expect(result).toBeNull()
      expect(mockInsert).toHaveBeenCalledTimes(2)
    })
  })

  describe('updateCalendarEventWithRetry', () => {
    it('should succeed on first attempt', async () => {
      mockDelete.mockResolvedValue({})
      mockInsert.mockResolvedValue({ data: { id: 'new-event-id' } })

      const newBooking = { ...mockBooking, date: '2026-01-16' }
      const result = await updateCalendarEventWithRetry(mockBookingWithCalendarId, newBooking)

      expect(result).toBe('new-event-id')
    })

    it('should retry once on failure and succeed', async () => {
      mockDelete.mockResolvedValue({})
      mockInsert
        .mockRejectedValueOnce(new Error('First attempt failed'))
        .mockResolvedValueOnce({ data: { id: 'new-event-id' } })

      const newBooking = { ...mockBooking, date: '2026-01-16' }
      const result = await updateCalendarEventWithRetry(mockBookingWithCalendarId, newBooking)

      expect(result).toBe('new-event-id')
      expect(mockInsert).toHaveBeenCalledTimes(2)
    })
  })

  describe('deleteCalendarEventWithRetry', () => {
    it('should succeed on first attempt', async () => {
      mockDelete.mockResolvedValue({})

      const result = await deleteCalendarEventWithRetry(mockBookingWithCalendarId)

      expect(result).toBe(true)
      expect(mockDelete).toHaveBeenCalledTimes(1)
    })

    it('should retry once on failure and succeed', async () => {
      mockDelete
        .mockRejectedValueOnce(new Error('First attempt failed'))
        .mockResolvedValueOnce({})

      const result = await deleteCalendarEventWithRetry(mockBookingWithCalendarId)

      expect(result).toBe(true)
      expect(mockDelete).toHaveBeenCalledTimes(2)
    })

    it('should return false if both attempts fail', async () => {
      const error: any = new Error('Calendar API error')
      error.response = { status: 500 }
      mockDelete.mockRejectedValue(error)

      const result = await deleteCalendarEventWithRetry(mockBookingWithCalendarId)

      expect(result).toBe(false)
      expect(mockDelete).toHaveBeenCalledTimes(2)
    })
  })
})

