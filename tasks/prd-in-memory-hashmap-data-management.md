# Product Requirements Document: In-Memory Hashmap Data Management

## 1. Introduction/Overview

The current VoiceBooker system performs direct Supabase queries for every slot availability check, booking lookup, and waitlist operation. This creates latency issues and unnecessary database load. This PRD introduces an in-memory hashmap layer that caches booking and waitlist data, dramatically improving response times while maintaining data consistency with Supabase.

**Problem Statement:** Every conversation requires multiple Supabase queries for slot availability checks, which causes:
- Slow response times (network latency for each query)
- High database load (repeated queries for the same data)
- Poor user experience (delays in conversation flow)

**Solution:** Implement a three-tier architecture:
1. **LLM Layer** - Generates responses and function calls
2. **In-Memory Hashmap Layer** - Caches booking/waitlist data for fast lookups
3. **Persistent Database (Supabase)** - Source of truth, updated after operations

The flow: User conversation starts → Query Supabase for relevant data → Build hashmap in memory → Execute user functions with hashmap lookups → Update Supabase database → Refresh hashmap.

---

## 2. Goals

1. **Reduce response latency** - Slot availability checks should be <10ms (vs current 100-500ms)
2. **Minimize database queries** - Query Supabase once per conversation start, not per availability check
3. **Maintain data consistency** - Hashmap stays in sync with Supabase through refresh after mutations
4. **Improve user experience** - Faster conversation flow with instant slot availability responses
5. **Support concurrent conversations** - Each conversation has its own hashmap instance

---

## 3. User Stories

- **US-1:** As a user, when I ask about slot availability, the system should respond instantly without noticeable delay.
- **US-2:** As a user, when I book an appointment, the system should immediately reflect that slot as unavailable for subsequent checks in the same conversation.
- **US-3:** As a user, when I reschedule, the system should instantly show the new slot as taken and the old slot as available.
- **US-4:** As a system, I should query Supabase only once at conversation start, then use in-memory data for all lookups.
- **US-5:** As a system, I should refresh the hashmap after every booking/reschedule/cancel to keep it in sync with Supabase.

---

## 4. Functional Requirements

### 4.1 Architecture Overview

| ID | Requirement |
|----|-------------|
| FR-1 | The system must implement a three-tier architecture: LLM → In-Memory Hashmap → Supabase |
| FR-2 | Each conversation session must have its own hashmap instance |
| FR-3 | Hashmap must be discarded when conversation ends |
| FR-4 | Hashmap key format must be `"YYYY-MM-DD HH:mm"` (e.g., "2026-01-15 14:00") |
| FR-5 | Hashmap value must contain booking data (booking_code, topic, user_email, status) and waitlist data (user_email, topic, position) |

### 4.2 Hashmap Initialization

| ID | Requirement |
|----|-------------|
| FR-6 | When user selects a functionality (BOOK, RESCHEDULE, CANCEL), the system must query Supabase for relevant data |
| FR-7 | For BOOK functionality: Query bookings and waitlist for date range based on user's preferred date (if provided) or next 30 days |
| FR-8 | For RESCHEDULE functionality: Query bookings and waitlist for date range covering original booking date and potential new dates |
| FR-9 | For CANCEL functionality: Query bookings table to find the booking by code |
| FR-10 | After Supabase query, the system must build hashmap with all retrieved bookings and waitlist entries |
| FR-11 | If Supabase query fails, the system must use stale hashmap data if available, otherwise show error to user |

### 4.3 Hashmap Data Structure

| ID | Requirement |
|----|-------------|
| FR-12 | Hashmap must use `Map<string, SlotData>` where key is "YYYY-MM-DD HH:mm" |
| FR-13 | SlotData must contain: `{ booking: BookingData | null, waitlist: WaitlistEntry[] }` |
| FR-14 | BookingData must include: `booking_code, topic, user_email, status` |
| FR-15 | WaitlistEntry must include: `user_email, topic, position, id` |
| FR-16 | Hashmap must support multiple waitlist entries per slot (array) |
| FR-17 | Hashmap must support null booking (slot is available) |

### 4.4 Hashmap Operations

| ID | Requirement |
|----|-------------|
| FR-18 | `isSlotAvailable(date, time)` must check hashmap first, return false if booking exists with status='active' |
| FR-19 | `findAlternateSlots(date, time, count)` must search hashmap for nearest available slots |
| FR-20 | `getBookingByCode(code)` must search hashmap first, fallback to Supabase if not found |
| FR-21 | `getWaitlistForSlot(date, time)` must return waitlist entries from hashmap |
| FR-22 | All hashmap lookups must be O(1) time complexity |

### 4.5 Hashmap Updates and Sync

| ID | Requirement |
|----|-------------|
| FR-23 | After `createBooking()`, the system must: 1) Update Supabase, 2) Add entry to hashmap, 3) Verify sync |
| FR-24 | After `updateBooking()` (reschedule), the system must: 1) Update Supabase, 2) Remove old slot from hashmap, 3) Add new slot to hashmap, 4) Verify sync |
| FR-25 | After `cancelBooking()`, the system must: 1) Update Supabase, 2) Remove booking from hashmap (set to null), 3) Process waitlist if any, 4) Verify sync |
| FR-26 | After `addToWaitlist()`, the system must: 1) Insert into Supabase, 2) Add to hashmap waitlist array, 3) Verify sync |
| FR-27 | After `processWaitlistOnCancellation()`, the system must: 1) Update Supabase, 2) Remove first waitlist entry from hashmap, 3) Add booking to hashmap, 4) Verify sync |
| FR-28 | All hashmap updates must happen synchronously before returning response to user |

### 4.6 Date Range Queries

| ID | Requirement |
|----|-------------|
| FR-29 | For BOOK: If user provides preferred date, query bookings/waitlist for that date ±7 days |
| FR-30 | For BOOK: If user hasn't provided date yet, query bookings/waitlist for next 30 days from today |
| FR-31 | For RESCHEDULE: Query bookings/waitlist for original booking date ±7 days and potential new date range |
| FR-32 | Date range queries must use Supabase date range filters (>= start_date AND <= end_date) |
| FR-33 | Queries must filter for `status='active'` bookings only |

### 4.7 Error Handling

| ID | Requirement |
|----|-------------|
| FR-34 | If Supabase query fails during hashmap initialization, use stale data if available, otherwise show error |
| FR-35 | If Supabase update fails after hashmap modification, rollback hashmap change and show error |
| FR-36 | If hashmap lookup fails (key not found), fallback to direct Supabase query |
| FR-37 | All errors must be logged for monitoring |

### 4.8 Service Integration

| ID | Requirement |
|----|-------------|
| FR-38 | `SlotManager` service must be created to manage hashmap lifecycle |
| FR-39 | `BookingService` must use SlotManager for availability checks instead of direct Supabase queries |
| FR-40 | `WaitlistService` must use SlotManager for waitlist operations |
| FR-41 | `ChatContainer` must initialize SlotManager when conversation starts |
| FR-42 | `ChatContainer` must discard SlotManager when conversation ends |

---

## 5. Non-Goals (Out of Scope)

1. **Persistent hashmap across server restarts** - Hashmap is per-conversation, in-memory only
2. **Real-time sync with Supabase** - No webhooks or subscriptions, only refresh after mutations
3. **Multi-server hashmap sharing** - Each server instance has its own hashmaps
4. **Hashmap persistence to disk** - Purely in-memory
5. **Historical data caching** - Only cache active bookings and current waitlist entries
6. **Analytics on hashmap usage** - No metrics collection for this phase

---

## 6. Design Considerations

### 6.1 Hashmap Structure

```typescript
interface SlotData {
  booking: {
    booking_code: string
    topic: string
    user_email: string
    status: 'active' | 'cancelled'
  } | null
  waitlist: Array<{
    id: string
    user_email: string
    topic: string
    position: number
  }>
}

// Hashmap: Map<string, SlotData>
// Key: "YYYY-MM-DD HH:mm" (e.g., "2026-01-15 14:00")
// Value: SlotData
```

### 6.2 Service Architecture

```
ChatContainer
  └─> SlotManager (per conversation)
        ├─> initialize(dateRange) → Query Supabase → Build hashmap
        ├─> isSlotAvailable(date, time) → Hashmap lookup
        ├─> findAlternateSlots(date, time, count) → Hashmap search
        ├─> addBooking(slotData) → Update hashmap
        ├─> removeBooking(date, time) → Update hashmap
        ├─> addToWaitlist(date, time, entry) → Update hashmap
        └─> removeFromWaitlist(date, time, entryId) → Update hashmap

BookingService
  └─> Uses SlotManager for lookups
  └─> Updates Supabase, then calls SlotManager.updateBooking()

WaitlistService
  └─> Uses SlotManager for lookups
  └─> Updates Supabase, then calls SlotManager.updateWaitlist()
```

### 6.3 Flow Diagrams

**New Booking Flow:**
```
User: "Book appointment"
  → ChatContainer detects BOOK intent
  → SlotManager.initialize(dateRange: next 30 days)
    → Query Supabase: SELECT * FROM bookings WHERE date >= today AND date <= today+30 AND status='active'
    → Query Supabase: SELECT * FROM waitlist WHERE date >= today AND date <= today+30
    → Build hashmap: Map<"YYYY-MM-DD HH:mm", SlotData>
  → User provides topic and date/time
  → SlotManager.isSlotAvailable(date, time) → Hashmap lookup (O(1))
  → If available: SlotManager.addBooking() → Update hashmap → Update Supabase
  → If unavailable: SlotManager.findAlternateSlots() → Hashmap search
```

**Reschedule Flow:**
```
User: "Reschedule booking KY-1234"
  → ChatContainer detects RESCHEDULE intent
  → Query Supabase: SELECT * FROM bookings WHERE booking_code='KY-1234'
  → SlotManager.initialize(dateRange: originalDate ±7 days)
    → Query Supabase for bookings/waitlist in range
    → Build hashmap
  → User provides new date/time
  → SlotManager.isSlotAvailable(newDate, newTime) → Hashmap lookup
  → SlotManager.removeBooking(oldDate, oldTime) → Update hashmap
  → SlotManager.addBooking(newDate, newTime, bookingData) → Update hashmap
  → Update Supabase: UPDATE bookings SET date=..., time=... WHERE booking_code='KY-1234'
```

**Cancel Flow:**
```
User: "Cancel booking KY-1234"
  → ChatContainer detects CANCEL intent
  → Query Supabase: SELECT * FROM bookings WHERE booking_code='KY-1234'
  → SlotManager.initialize(dateRange: bookingDate ±7 days)
    → Query Supabase for bookings/waitlist in range
    → Build hashmap
  → User confirms cancellation
  → SlotManager.removeBooking(date, time) → Update hashmap (set booking to null)
  → SlotManager.processWaitlist(date, time) → Remove first waitlist entry, add booking
  → Update Supabase: UPDATE bookings SET status='cancelled' WHERE booking_code='KY-1234'
```

---

## 7. Technical Considerations

### 7.1 New Service: SlotManager

```typescript
class SlotManager {
  private slotMap: Map<string, SlotData>
  private dateRange: { start: string; end: string }
  
  async initialize(dateRange: { start: string; end: string }): Promise<void>
  isSlotAvailable(date: string, time: string): boolean
  findAlternateSlots(date: string, time: string, count: number): Array<{ date: string; time: string }>
  addBooking(date: string, time: string, booking: BookingData): void
  removeBooking(date: string, time: string): void
  addToWaitlist(date: string, time: string, entry: WaitlistEntry): void
  removeFromWaitlist(date: string, time: string, entryId: string): void
  getBookingByCode(code: string): BookingData | null
  getWaitlistForSlot(date: string, time: string): WaitlistEntry[]
  clear(): void
}
```

### 7.2 Modified Services

**BookingService Changes:**
- Remove direct Supabase queries for `isSlotAvailable()` and `findAlternateSlots()`
- Use `SlotManager` for all availability checks
- After Supabase mutations, call `SlotManager` update methods

**WaitlistService Changes:**
- Remove direct Supabase queries for waitlist lookups
- Use `SlotManager` for waitlist operations
- After Supabase mutations, call `SlotManager` update methods

**ChatContainer Changes:**
- Initialize `SlotManager` when user selects functionality (BOOK/RESCHEDULE/CANCEL)
- Pass `SlotManager` instance to `BookingService` and `WaitlistService`
- Clear `SlotManager` when conversation ends

### 7.3 Supabase Query Optimization

**Before (Current):**
```sql
-- Every availability check
SELECT * FROM bookings WHERE date='2026-01-15' AND time='14:00' AND status='active'
```

**After (New):**
```sql
-- Once per conversation start
SELECT * FROM bookings 
WHERE date >= '2026-01-08' AND date <= '2026-01-22' AND status='active'

SELECT * FROM waitlist 
WHERE date >= '2026-01-08' AND date <= '2026-01-22'
```

### 7.4 Performance Targets

| Operation | Current (Supabase) | Target (Hashmap) |
|-----------|-------------------|------------------|
| isSlotAvailable() | 100-500ms | <10ms |
| findAlternateSlots() | 200-800ms | <50ms |
| getBookingByCode() | 50-200ms | <5ms (if in hashmap) |
| Conversation start query | N/A | 200-500ms (one-time) |

---

## 8. Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| Average slot availability check time | <10ms | Performance monitoring |
| Database queries per conversation | 1-2 (initialization + mutations) | Query log analysis |
| Hashmap hit rate | >95% | Cache hit/miss tracking |
| User-perceived response time | <100ms | End-to-end latency |
| Data consistency errors | 0 | Error log analysis |

---

## 9. Open Questions

1. Should we implement hashmap size limits (e.g., max 1000 slots) to prevent memory issues?
2. Should we add hashmap validation (periodic checks against Supabase) for data integrity?
3. How should we handle timezone conversions in hashmap keys (IST vs UTC)?
4. Should we cache booking codes in a separate hashmap for faster lookups?

---

## Document Info

- **Version:** 1.0
- **Created:** January 6, 2026
- **Feature Name:** In-Memory Hashmap Data Management
- **Parent PRD:** VoiceBooker - Voice Booking Agent

