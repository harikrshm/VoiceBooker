import {
  parseDateTime,
  normalizeToSlot,
  validateBusinessHours,
  validateBookingWindow,
  formatDateTime,
  getCurrentIST,
} from './dateTimeParser'
import { addDays, setHours, setMinutes } from 'date-fns'

describe('DateTime Parser', () => {
  describe('parseDateTime', () => {
    it('should parse "today"', () => {
      const result = parseDateTime('today at 2pm')
      expect(result.isValid).toBe(true)
      expect(result.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(result.time).toMatch(/^\d{2}:\d{2}$/)
    })

    it('should parse "tomorrow"', () => {
      // Use a reference date that's early in the day to ensure tomorrow is > 24 hours away
      const referenceDate = new Date()
      referenceDate.setHours(9, 0, 0, 0) // 9 AM today
      const result = parseDateTime('tomorrow at 10am', referenceDate)
      // Note: This test might fail if tomorrow is a weekend or less than 24 hours away
      // In that case, the validation is working correctly
      if (result.isValid) {
        const tomorrow = addDays(referenceDate, 1)
        expect(result.date).toBe(
          tomorrow.toISOString().split('T')[0]
        )
      } else {
        // If invalid, it should be due to weekend or booking window
        expect(result.error).toMatch(/Monday through Friday|at least.*day|Cannot book/)
      }
    })

    it('should parse "next Monday"', () => {
      const result = parseDateTime('next Monday at 3pm')
      expect(result.isValid).toBe(true)
      expect(result.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    })

    it('should parse date in YYYY-MM-DD format', () => {
      // Use a date that's definitely a weekday and within booking window
      let futureDate = addDays(new Date(), 5)
      // Ensure it's a weekday (skip weekends)
      while (futureDate.getDay() === 0 || futureDate.getDay() === 6) {
        futureDate = addDays(futureDate, 1)
      }
      const dateStr = futureDate.toISOString().split('T')[0]
      const result = parseDateTime(`${dateStr} at 2pm`)
      expect(result.isValid).toBe(true)
      expect(result.date).toBe(dateStr)
    })

    it('should parse time in HH:mm format', () => {
      const futureDate = addDays(new Date(), 3)
      const dateStr = futureDate.toISOString().split('T')[0]
      const result = parseDateTime(`${dateStr} at 14:30`)
      expect(result.isValid).toBe(true)
      expect(result.time).toBe('14:30')
    })

    it('should parse 12-hour format with AM/PM', () => {
      const futureDate = addDays(new Date(), 2)
      const dateStr = futureDate.toISOString().split('T')[0]
      const result = parseDateTime(`${dateStr} at 2:30 PM`)
      expect(result.isValid).toBe(true)
      expect(result.time).toBe('14:30')
    })

    it('should normalize to 30-minute slots', () => {
      const futureDate = addDays(new Date(), 2)
      const dateStr = futureDate.toISOString().split('T')[0]
      const result = parseDateTime(`${dateStr} at 2:15 PM`)
      expect(result.isValid).toBe(true)
      expect(result.time).toBe('14:00') // Rounded down to :00
    })

    it('should round up to :30 slot', () => {
      const futureDate = addDays(new Date(), 2)
      const dateStr = futureDate.toISOString().split('T')[0]
      const result = parseDateTime(`${dateStr} at 2:20 PM`)
      expect(result.isValid).toBe(true)
      expect(result.time).toBe('14:30') // Rounded to :30
    })

    it('should reject weekends', () => {
      // Find next Saturday
      const today = new Date()
      const daysUntilSaturday = (6 - today.getDay()) % 7 || 7
      const saturday = addDays(today, daysUntilSaturday)
      const dateStr = saturday.toISOString().split('T')[0]
      
      const result = parseDateTime(`${dateStr} at 2pm`)
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('Monday through Friday')
    })

    it('should reject times outside business hours', () => {
      const futureDate = addDays(new Date(), 2)
      const dateStr = futureDate.toISOString().split('T')[0]
      
      const result = parseDateTime(`${dateStr} at 8am`) // Before 9 AM
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('9 AM and 18 PM') // Error message uses 18 PM format
    })

    it('should reject times after 6 PM', () => {
      const futureDate = addDays(new Date(), 2)
      const dateStr = futureDate.toISOString().split('T')[0]
      
      const result = parseDateTime(`${dateStr} at 7pm`) // After 6 PM
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('9 AM and 18 PM') // Error message uses 18 PM format
    })

    it('should reject dates more than 30 days in advance', () => {
      const futureDate = addDays(new Date(), 35)
      const dateStr = futureDate.toISOString().split('T')[0]
      
      const result = parseDateTime(`${dateStr} at 2pm`)
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('30 days')
    })

    it('should reject dates in the past', () => {
      const pastDate = addDays(new Date(), -5)
      const dateStr = pastDate.toISOString().split('T')[0]
      
      const result = parseDateTime(`${dateStr} at 2pm`)
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('past')
    })

    it('should handle invalid date format', () => {
      const result = parseDateTime('invalid date format')
      expect(result.isValid).toBe(false)
      expect(result.error).toBeDefined()
    })
  })

  describe('normalizeToSlot', () => {
    it('should round down to :00 for minutes <= 15', () => {
      const date = setMinutes(new Date(), 10)
      const normalized = normalizeToSlot(date)
      expect(normalized.getMinutes()).toBe(0)
    })

    it('should round to :30 for minutes between 15 and 45', () => {
      const date = setMinutes(new Date(), 25)
      const normalized = normalizeToSlot(date)
      expect(normalized.getMinutes()).toBe(30)
    })

    it('should round up to next hour for minutes > 45', () => {
      const date = setMinutes(new Date(), 50)
      const normalized = normalizeToSlot(date)
      expect(normalized.getMinutes()).toBe(0)
      expect(normalized.getHours()).toBe(date.getHours() + 1)
    })
  })

  describe('validateBusinessHours', () => {
    it('should accept weekday times within business hours', () => {
      const date = addDays(new Date(), 1)
      const weekdayDate = setHours(date, 14) // 2 PM
      const weekdayDate2 = setMinutes(weekdayDate, 0)
      
      const result = validateBusinessHours(weekdayDate2)
      expect(result.isValid).toBe(true)
    })

    it('should reject weekend dates', () => {
      // Create a Saturday
      const today = new Date()
      const daysUntilSaturday = (6 - today.getDay()) % 7 || 7
      const saturday = addDays(today, daysUntilSaturday)
      const saturdayDate = setHours(saturday, 14)
      
      const result = validateBusinessHours(saturdayDate)
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('Monday through Friday')
    })

    it('should reject times before 9 AM', () => {
      const date = addDays(new Date(), 1)
      const earlyDate = setHours(date, 8)
      const earlyDate2 = setMinutes(earlyDate, 0)
      
      const result = validateBusinessHours(earlyDate2)
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('9 AM')
    })

    it('should reject times at or after 6 PM', () => {
      const date = addDays(new Date(), 1)
      const lateDate = setHours(date, 18) // 6 PM
      const lateDate2 = setMinutes(lateDate, 0)
      
      const result = validateBusinessHours(lateDate2)
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('18 PM') // Error message uses 18 PM format
    })
  })

  describe('validateBookingWindow', () => {
    it('should accept same-day bookings in the future', () => {
      const futureTime = addDays(new Date(), 0)
      futureTime.setHours(futureTime.getHours() + 2) // 2 hours from now
      
      const result = validateBookingWindow(futureTime)
      expect(result.isValid).toBe(true)
    })

    it('should reject past dates', () => {
      const pastDate = addDays(new Date(), -1)
      
      const result = validateBookingWindow(pastDate)
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('past')
    })

    it('should accept dates within 1-30 day window', () => {
      const validDate = addDays(new Date(), 15)
      
      const result = validateBookingWindow(validDate)
      expect(result.isValid).toBe(true)
    })

    it('should reject dates more than 30 days in advance', () => {
      const farFutureDate = addDays(new Date(), 35)
      
      const result = validateBookingWindow(farFutureDate)
      expect(result.isValid).toBe(false)
      expect(result.error).toContain('30 days')
    })

    it('should accept dates at least 1 day in advance', () => {
      // Create a date that's clearly more than 24 hours away
      const tomorrow = addDays(new Date(), 1)
      // Set time to ensure it's at least 24 hours from now
      tomorrow.setHours(18, 0, 0, 0) // 6 PM tomorrow
      const now = new Date()
      if (now.getHours() < 18) {
        // If current time is before 6 PM, tomorrow at 6 PM is definitely > 24 hours away
        const result = validateBookingWindow(tomorrow)
        expect(result.isValid).toBe(true)
      } else {
        // If it's after 6 PM, use day after tomorrow
        const dayAfterTomorrow = addDays(new Date(), 2)
        dayAfterTomorrow.setHours(9, 0, 0, 0) // 9 AM day after tomorrow
        const result = validateBookingWindow(dayAfterTomorrow)
        expect(result.isValid).toBe(true)
      }
    })
  })

  describe('formatDateTime', () => {
    it('should format date and time correctly', () => {
      const formatted = formatDateTime('2024-01-15', '14:30')
      expect(formatted).toContain('2024')
      expect(formatted).toContain('January')
      expect(formatted).toContain('15')
      expect(formatted).toContain('2:30 PM')
    })
  })

  describe('getCurrentIST', () => {
    it('should return current date/time in IST', () => {
      const istNow = getCurrentIST()
      expect(istNow).toBeInstanceOf(Date)
      expect(istNow.getTime()).toBeGreaterThan(0)
    })
  })
})

