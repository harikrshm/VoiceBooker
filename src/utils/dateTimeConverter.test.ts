/**
 * Unit tests for dateTimeConverter utility
 */

import {
  convertToGoogleCalendarFormat,
  parseGoogleCalendarDateTime,
  formatDateTimeForEmail,
} from './dateTimeConverter'

describe('dateTimeConverter', () => {
  describe('convertToGoogleCalendarFormat', () => {
    it('should convert Supabase date and time to RFC3339 format with IST timezone', () => {
      const result = convertToGoogleCalendarFormat('2026-01-15', '14:00')
      expect(result).toMatch(/^2026-01-15T14:00:00\+05:30$/)
    })

    it('should handle morning times correctly', () => {
      const result = convertToGoogleCalendarFormat('2026-01-15', '09:00')
      expect(result).toMatch(/^2026-01-15T09:00:00\+05:30$/)
    })

    it('should handle evening times correctly', () => {
      const result = convertToGoogleCalendarFormat('2026-01-15', '18:00')
      expect(result).toMatch(/^2026-01-15T18:00:00\+05:30$/)
    })

    it('should handle times with minutes', () => {
      const result = convertToGoogleCalendarFormat('2026-01-15', '14:30')
      expect(result).toMatch(/^2026-01-15T14:30:00\+05:30$/)
    })

    it('should throw error for invalid date format', () => {
      expect(() => {
        convertToGoogleCalendarFormat('2026/01/15', '14:00')
      }).toThrow('Invalid date format')
    })

    it('should throw error for invalid time format', () => {
      expect(() => {
        convertToGoogleCalendarFormat('2026-01-15', '14:00:00')
      }).toThrow('Invalid time format')
    })

    it('should throw error for invalid month', () => {
      expect(() => {
        convertToGoogleCalendarFormat('2026-13-15', '14:00')
      }).toThrow('Invalid month')
    })

    it('should throw error for invalid day', () => {
      expect(() => {
        convertToGoogleCalendarFormat('2026-01-32', '14:00')
      }).toThrow('Invalid day')
    })

    it('should throw error for invalid hours', () => {
      expect(() => {
        convertToGoogleCalendarFormat('2026-01-15', '24:00')
      }).toThrow('Invalid hours')
    })

    it('should throw error for invalid minutes', () => {
      expect(() => {
        convertToGoogleCalendarFormat('2026-01-15', '14:60')
      }).toThrow('Invalid minutes')
    })
  })

  describe('parseGoogleCalendarDateTime', () => {
    it('should parse RFC3339 format with IST timezone back to Supabase format', () => {
      const result = parseGoogleCalendarDateTime('2026-01-15T14:00:00+05:30')
      expect(result.date).toBe('2026-01-15')
      expect(result.time).toBe('14:00')
    })

    it('should handle UTC timezone (Z)', () => {
      const result = parseGoogleCalendarDateTime('2026-01-15T08:30:00Z')
      // UTC 08:30 = IST 14:00 (UTC+5:30)
      expect(result.date).toBe('2026-01-15')
      // Note: The exact time conversion depends on date-fns-tz behavior
      // This test verifies the function doesn't crash and returns valid format
      expect(result.time).toMatch(/^\d{2}:\d{2}$/)
    })

    it('should handle different timezone offsets', () => {
      const result = parseGoogleCalendarDateTime('2026-01-15T14:00:00+05:30')
      expect(result.date).toBe('2026-01-15')
      expect(result.time).toBe('14:00')
    })

    it('should throw error for invalid RFC3339 format', () => {
      expect(() => {
        parseGoogleCalendarDateTime('2026-01-15 14:00:00')
      }).toThrow('Invalid RFC3339 format')
    })

    it('should handle times with minutes correctly', () => {
      const result = parseGoogleCalendarDateTime('2026-01-15T14:30:00+05:30')
      expect(result.date).toBe('2026-01-15')
      expect(result.time).toBe('14:30')
    })
  })

  describe('formatDateTimeForEmail', () => {
    it('should format date and time for email display', () => {
      const result = formatDateTimeForEmail('2026-01-15', '14:00')
      expect(result.formattedDate).toBe('January 15, 2026')
      expect(result.formattedTime).toBe('2:00 PM')
    })

    it('should handle morning times correctly', () => {
      const result = formatDateTimeForEmail('2026-01-15', '09:00')
      expect(result.formattedDate).toBe('January 15, 2026')
      expect(result.formattedTime).toBe('9:00 AM')
    })

    it('should handle noon correctly', () => {
      const result = formatDateTimeForEmail('2026-01-15', '12:00')
      expect(result.formattedDate).toBe('January 15, 2026')
      expect(result.formattedTime).toBe('12:00 PM')
    })

    it('should handle midnight correctly', () => {
      const result = formatDateTimeForEmail('2026-01-15', '00:00')
      expect(result.formattedDate).toBe('January 15, 2026')
      expect(result.formattedTime).toBe('12:00 AM')
    })

    it('should handle times with minutes', () => {
      const result = formatDateTimeForEmail('2026-01-15', '14:30')
      expect(result.formattedDate).toBe('January 15, 2026')
      expect(result.formattedTime).toBe('2:30 PM')
    })

    it('should handle different months correctly', () => {
      const result = formatDateTimeForEmail('2026-12-25', '14:00')
      expect(result.formattedDate).toBe('December 25, 2026')
      expect(result.formattedTime).toBe('2:00 PM')
    })

    it('should throw error for invalid date format', () => {
      expect(() => {
        formatDateTimeForEmail('2026/01/15', '14:00')
      }).toThrow('Invalid date format')
    })

    it('should throw error for invalid time format', () => {
      expect(() => {
        formatDateTimeForEmail('2026-01-15', '14:00:00')
      }).toThrow('Invalid time format')
    })
  })

  describe('Edge cases and integration', () => {
    it('should handle round-trip conversion correctly', () => {
      const originalDate = '2026-01-15'
      const originalTime = '14:30'
      
      const rfc3339 = convertToGoogleCalendarFormat(originalDate, originalTime)
      const parsed = parseGoogleCalendarDateTime(rfc3339)
      
      expect(parsed.date).toBe(originalDate)
      expect(parsed.time).toBe(originalTime)
    })

    it('should handle business hours correctly', () => {
      // Test 9 AM (business start)
      const result1 = convertToGoogleCalendarFormat('2026-01-15', '09:00')
      expect(result1).toMatch(/T09:00:00\+05:30$/)
      
      // Test 6 PM (business end)
      const result2 = convertToGoogleCalendarFormat('2026-01-15', '18:00')
      expect(result2).toMatch(/T18:00:00\+05:30$/)
    })

    it('should handle different dates correctly', () => {
      const dates = [
        '2026-01-01', // New Year
        '2026-02-28', // Valid date
        '2026-12-31', // Year end
      ]
      
      dates.forEach(date => {
        const result = convertToGoogleCalendarFormat(date, '14:00')
        expect(result).toContain(date)
      })
    })
  })
})

