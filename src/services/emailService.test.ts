/**
 * Unit tests for Email Service (Nodemailer)
 */

import { sendEmail, sendEmailWithRetry } from './emailService'
import { Booking } from '../lib/supabase'

// Mock nodemailer
const mockSendMail = jest.fn()
const mockCreateTransport = jest.fn()

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({
    sendMail: mockSendMail,
  })),
}))

describe('emailService', () => {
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

  beforeEach(() => {
    jest.clearAllMocks()
    // Setup default environment variables
    process.env.GMAIL_USER = 'test@gmail.com'
    process.env.GMAIL_APP_PASSWORD = 'test-app-password'
  })

  afterEach(() => {
    delete process.env.GMAIL_USER
    delete process.env.GMAIL_APP_PASSWORD
  })

  describe('sendEmail', () => {
    it('should send email successfully via Nodemailer', async () => {
      mockSendMail.mockResolvedValue({ messageId: 'test-message-id' })

      const result = await sendEmail(
        mockBooking,
        'Test Subject',
        '<html><body>Test Body</body></html>'
      )

      expect(result).toBe(true)
      const nodemailer = require('nodemailer')
      expect(nodemailer.createTransport).toHaveBeenCalledWith({
        host: 'smtp.gmail.com',
        port: 587,
        secure: false,
        auth: {
          user: 'test@gmail.com',
          pass: 'test-app-password',
        },
      })
      expect(mockSendMail).toHaveBeenCalledWith({
        from: 'test@gmail.com',
        to: 'user@example.com',
        subject: 'Test Subject',
        html: '<html><body>Test Body</body></html>',
      })
    })

    it('should return false if booking missing user_email', async () => {
      const bookingWithoutEmail = { ...mockBooking, user_email: '' }

      const result = await sendEmail(
        bookingWithoutEmail,
        'Test Subject',
        '<html><body>Test Body</body></html>'
      )

      expect(result).toBe(false)
      expect(mockSendMail).not.toHaveBeenCalled()
    })

    it('should return false on SMTP error', async () => {
      mockSendMail.mockRejectedValue(new Error('SMTP error'))

      const result = await sendEmail(
        mockBooking,
        'Test Subject',
        '<html><body>Test Body</body></html>'
      )

      expect(result).toBe(false)
      expect(mockSendMail).toHaveBeenCalledTimes(1)
    })

    it('should use custom from address if provided', async () => {
      mockSendMail.mockResolvedValue({ messageId: 'test-message-id' })

      const result = await sendEmail(
        mockBooking,
        'Test Subject',
        '<html><body>Test Body</body></html>',
        'custom@gmail.com'
      )

      expect(result).toBe(true)
      expect(mockSendMail).toHaveBeenCalledWith(
        expect.objectContaining({
          from: 'custom@gmail.com',
        })
      )
    })

    it('should return false if GMAIL_USER is missing', async () => {
      delete process.env.GMAIL_USER

      const result = await sendEmail(
        mockBooking,
        'Test Subject',
        '<html><body>Test Body</body></html>'
      )

      expect(result).toBe(false)
    })

    it('should return false if GMAIL_APP_PASSWORD is missing', async () => {
      delete process.env.GMAIL_APP_PASSWORD

      const result = await sendEmail(
        mockBooking,
        'Test Subject',
        '<html><body>Test Body</body></html>'
      )

      expect(result).toBe(false)
    })
  })

  describe('sendEmailWithRetry', () => {
    it('should succeed on first attempt', async () => {
      mockSendMail.mockResolvedValue({ messageId: 'test-message-id' })

      const result = await sendEmailWithRetry(
        mockBooking,
        'Test Subject',
        '<html><body>Test Body</body></html>'
      )

      expect(result).toBe(true)
      expect(mockSendMail).toHaveBeenCalledTimes(1)
    })

    it('should retry once on failure and succeed', async () => {
      mockSendMail
        .mockRejectedValueOnce(new Error('First attempt failed'))
        .mockResolvedValueOnce({ messageId: 'test-message-id' })

      const result = await sendEmailWithRetry(
        mockBooking,
        'Test Subject',
        '<html><body>Test Body</body></html>'
      )

      expect(result).toBe(true)
      expect(mockSendMail).toHaveBeenCalledTimes(2)
    })

    it('should return false if both attempts fail', async () => {
      mockSendMail.mockRejectedValue(new Error('SMTP error'))

      const result = await sendEmailWithRetry(
        mockBooking,
        'Test Subject',
        '<html><body>Test Body</body></html>'
      )

      expect(result).toBe(false)
      expect(mockSendMail).toHaveBeenCalledTimes(2)
    })
  })
})
