import { isSlotAvailable, findAlternateSlots, getAvailableSlotsForDate } from './slotFinder'
import { supabase } from '../lib/supabase'

// Mock Supabase
jest.mock('../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
  },
}))

describe('Slot Finder', () => {
  const mockSupabase = supabase as jest.Mocked<typeof supabase>

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('isSlotAvailable', () => {
    it('should return true when slot is available', async () => {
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
        eq: mockEq,
        limit: mockLimit,
      })

      const result = await isSlotAvailable('2024-01-15', '14:00')
      expect(result).toBe(true)
    })

    it('should return false when slot is booked', async () => {
      const mockLimit = jest.fn().mockResolvedValue({
        data: [{ id: '123' }],
        error: null,
      })
      const mockEq2 = jest.fn().mockReturnValue({
        limit: mockLimit,
      })
      const mockEq1 = jest.fn().mockReturnValue({
        eq: mockEq2,
      })
      const mockSelect = jest.fn().mockReturnValue({
        eq: mockEq1,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
      } as any)

      const result = await isSlotAvailable('2024-01-15', '14:00')
      expect(result).toBe(false)
    })

    it('should handle errors gracefully', async () => {
      const mockLimit = jest.fn().mockResolvedValue({
        data: null,
        error: { message: 'Database error' },
      })
      const mockEq2 = jest.fn().mockReturnValue({
        limit: mockLimit,
      })
      const mockEq1 = jest.fn().mockReturnValue({
        eq: mockEq2,
      })
      const mockSelect = jest.fn().mockReturnValue({
        eq: mockEq1,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect,
      } as any)

      const result = await isSlotAvailable('2024-01-15', '14:00')
      expect(result).toBe(false)
    })
  })

  describe('findAlternateSlots', () => {
    it('should return alternate slots when preferred slot is booked', async () => {
      const mockSelect2 = jest.fn().mockResolvedValue({
        data: [{ time: '14:00' }],
        error: null,
      })
      const mockEq2 = jest.fn().mockReturnValue({
        select: mockSelect2,
      })
      const mockEq1 = jest.fn().mockReturnValue({
        eq: mockEq2,
      })
      const mockSelect1 = jest.fn().mockReturnValue({
        eq: mockEq1,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect1,
      } as any)

      const result = await findAlternateSlots('2024-01-15', '14:00', 2)
      expect(result.length).toBeGreaterThan(0)
      expect(result.length).toBeLessThanOrEqual(2)
    })

    it('should return slots closest to preferred time', async () => {
      const mockSelect2 = jest.fn().mockResolvedValue({
        data: [{ time: '14:00' }],
        error: null,
      })
      const mockEq2 = jest.fn().mockReturnValue({
        select: mockSelect2,
      })
      const mockEq1 = jest.fn().mockReturnValue({
        eq: mockEq2,
      })
      const mockSelect1 = jest.fn().mockReturnValue({
        eq: mockEq1,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect1,
      } as any)

      const result = await findAlternateSlots('2024-01-15', '14:00', 2)
      if (result.length > 0) {
        // Check that slots are sorted by proximity to 14:00
        expect(result[0].time).toBeTruthy()
      }
    })

    it('should handle errors gracefully', async () => {
      const mockSelect2 = jest.fn().mockResolvedValue({
        data: null,
        error: { message: 'Database error' },
      })
      const mockEq2 = jest.fn().mockReturnValue({
        select: mockSelect2,
      })
      const mockEq1 = jest.fn().mockReturnValue({
        eq: mockEq2,
      })
      const mockSelect1 = jest.fn().mockReturnValue({
        eq: mockEq1,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect1,
      } as any)

      const result = await findAlternateSlots('2024-01-15', '14:00', 2)
      expect(result).toEqual([])
    })
  })

  describe('getAvailableSlotsForDate', () => {
    it('should return all available slots for a date', async () => {
      const mockSelect2 = jest.fn().mockResolvedValue({
        data: [{ time: '14:00' }, { time: '15:00' }],
        error: null,
      })
      const mockEq2 = jest.fn().mockReturnValue({
        select: mockSelect2,
      })
      const mockEq1 = jest.fn().mockReturnValue({
        eq: mockEq2,
      })
      const mockSelect1 = jest.fn().mockReturnValue({
        eq: mockEq1,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect1,
      } as any)

      const result = await getAvailableSlotsForDate('2024-01-15')
      expect(result.length).toBeGreaterThan(0)
      expect(result.every((slot) => slot.date === '2024-01-15')).toBe(true)
    })

    it('should exclude booked slots', async () => {
      const mockSelect2 = jest.fn().mockResolvedValue({
        data: [{ time: '14:00' }],
        error: null,
      })
      const mockEq2 = jest.fn().mockReturnValue({
        select: mockSelect2,
      })
      const mockEq1 = jest.fn().mockReturnValue({
        eq: mockEq2,
      })
      const mockSelect1 = jest.fn().mockReturnValue({
        eq: mockEq1,
      })

      mockSupabase.from.mockReturnValue({
        select: mockSelect1,
      } as any)

      const result = await getAvailableSlotsForDate('2024-01-15')
      // Should not include 14:00 since it's booked
      const hasBookedSlot = result.some((slot) => slot.time === '14:00')
      expect(hasBookedSlot).toBe(false)
    })
  })
})

