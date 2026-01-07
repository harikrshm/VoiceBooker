/**
 * Unit tests for Email Templates
 */

import {
  generateBookingConfirmationEmail,
  generateRescheduleConfirmationEmail,
  generateCancellationConfirmationEmail,
  generateWaitlistNotificationEmail,
} from './emailTemplates'
import { Booking } from '../lib/supabase'

// Mock dateTimeConverter
jest.mock('../utils/dateTimeConverter', () => ({
  formatDateTimeForEmail: jest.fn((date: string, time: string) => {
    // Mock implementation
    const monthNames = [
      'January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'
    ]
    const [year, month, day] = date.split('-').map(Number)
    const [hours, minutes] = time.split(':').map(Number)
    const hour12 = hours % 12 || 12
    const ampm = hours >= 12 ? 'PM' : 'AM'
    
    return {
      formattedDate: `${monthNames[month - 1]} ${day}, ${year}`,
      formattedTime: `${hour12}:${minutes.toString().padStart(2, '0')} ${ampm}`,
    }
  }),
}))

describe('emailTemplates', () => {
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

  describe('generateBookingConfirmationEmail', () => {
    it('should generate booking confirmation email with correct subject', () => {
      const result = generateBookingConfirmationEmail(mockBooking)
      
      expect(result.subject).toBe('Appointment Confirmed - KY-1234')
    })

    it('should generate HTML body with booking details', () => {
      const result = generateBookingConfirmationEmail(mockBooking)
      
      expect(result.htmlBody).toContain('Appointment Confirmed')
      expect(result.htmlBody).toContain('KY-1234')
      expect(result.htmlBody).toContain('KYC/Onboarding')
      expect(result.htmlBody).toContain('30 minutes')
    })

    it('should include booking code in the email', () => {
      const result = generateBookingConfirmationEmail(mockBooking)
      
      expect(result.htmlBody).toContain(mockBooking.booking_code)
    })
  })

  describe('generateRescheduleConfirmationEmail', () => {
    const oldBooking: Booking = {
      ...mockBooking,
      date: '2026-01-14',
      time: '10:00',
    }

    const newBooking: Booking = {
      ...mockBooking,
      date: '2026-01-16',
      time: '15:00',
    }

    it('should generate reschedule confirmation email with correct subject', () => {
      const result = generateRescheduleConfirmationEmail(newBooking, oldBooking)
      
      expect(result.subject).toBe('Appointment Rescheduled - KY-1234')
    })

    it('should include both old and new appointment details', () => {
      const result = generateRescheduleConfirmationEmail(newBooking, oldBooking)
      
      expect(result.htmlBody).toContain('Appointment Rescheduled')
      expect(result.htmlBody).toContain('Previous Appointment')
      expect(result.htmlBody).toContain('New Appointment')
      expect(result.htmlBody).toContain('KY-1234')
    })

    it('should include booking code in the email', () => {
      const result = generateRescheduleConfirmationEmail(newBooking, oldBooking)
      
      expect(result.htmlBody).toContain(newBooking.booking_code)
    })
  })

  describe('generateCancellationConfirmationEmail', () => {
    const cancelledBooking: Booking = {
      ...mockBooking,
      status: 'cancelled',
    }

    it('should generate cancellation confirmation email with correct subject', () => {
      const result = generateCancellationConfirmationEmail(cancelledBooking)
      
      expect(result.subject).toBe('Appointment Cancelled - KY-1234')
    })

    it('should include cancelled appointment details', () => {
      const result = generateCancellationConfirmationEmail(cancelledBooking)
      
      expect(result.htmlBody).toContain('Appointment Cancelled')
      expect(result.htmlBody).toContain('KY-1234')
      expect(result.htmlBody).toContain('KYC/Onboarding')
    })

    it('should include booking code in the email', () => {
      const result = generateCancellationConfirmationEmail(cancelledBooking)
      
      expect(result.htmlBody).toContain(cancelledBooking.booking_code)
    })
  })

  describe('generateWaitlistNotificationEmail', () => {
    it('should generate waitlist notification email with correct subject', () => {
      const result = generateWaitlistNotificationEmail(mockBooking)
      
      expect(result.subject).toBe('Slot Available - Your Waitlist Request')
    })

    it('should include waitlist booking details', () => {
      const result = generateWaitlistNotificationEmail(mockBooking)
      
      expect(result.htmlBody).toContain('Slot Available')
      expect(result.htmlBody).toContain('waitlist')
      expect(result.htmlBody).toContain('KY-1234')
      expect(result.htmlBody).toContain('KYC/Onboarding')
      expect(result.htmlBody).toContain('30 minutes')
    })

    it('should include booking code in the email', () => {
      const result = generateWaitlistNotificationEmail(mockBooking)
      
      expect(result.htmlBody).toContain(mockBooking.booking_code)
    })
  })

  describe('HTML structure validation', () => {
    it('should generate valid HTML for all templates', () => {
      const templates = [
        generateBookingConfirmationEmail(mockBooking),
        generateRescheduleConfirmationEmail(
          { ...mockBooking, date: '2026-01-16' },
          mockBooking
        ),
        generateCancellationConfirmationEmail(mockBooking),
        generateWaitlistNotificationEmail(mockBooking),
      ]

      templates.forEach((template) => {
        expect(template.htmlBody).toContain('<!DOCTYPE html>')
        expect(template.htmlBody).toContain('<html>')
        expect(template.htmlBody).toContain('</html>')
        expect(template.htmlBody).toContain('<body')
        expect(template.htmlBody).toContain('</body>')
      })
    })

    it('should include all required booking fields in templates', () => {
      const bookingConfirmation = generateBookingConfirmationEmail(mockBooking)
      
      expect(bookingConfirmation.htmlBody).toContain(mockBooking.booking_code)
      expect(bookingConfirmation.htmlBody).toContain(mockBooking.topic)
    })
  })
})

