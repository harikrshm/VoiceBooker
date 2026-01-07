# Issue Analysis: Slot Checking & Conversation Reset

## Problem 1: Slot Checking Not Working
**Symptom**: When a user asks for a booked slot, it's booking it again instead of detecting it's unavailable.

### Root Cause Analysis

**Hypothesis 1.1**: `createBooking()` doesn't check availability before creating
- **Location**: `src/services/bookingService.ts:158-207`
- **Evidence**: The `createBooking()` method only checks booking code uniqueness, not slot availability
- **Impact**: HIGH - This allows double-booking even if availability was checked earlier

**Hypothesis 1.2**: Availability check happens too early, slot gets booked between check and creation
- **Location**: `src/components/Chat/ChatContainer.tsx:246-284`
- **Evidence**: Availability is checked in `BOOKING_ASK_DATETIME` state, but booking is created later in `BOOKING_ASK_EMAIL` state
- **Impact**: MEDIUM - Race condition if multiple users book simultaneously

**Hypothesis 1.3**: SlotManager hashmap not properly synchronized after previous bookings
- **Location**: `src/services/slotManager.ts:173-184`
- **Evidence**: `isSlotAvailable()` returns `true` if slot not in hashmap (line 179), which could be wrong if hashmap wasn't loaded for that date range
- **Impact**: MEDIUM - Could allow booking slots outside loaded range

**Hypothesis 1.4**: Database constraint not preventing double-booking
- **Location**: `supabase/migrations/001_create_bookings_table.sql`
- **Evidence**: No unique constraint on `(date, time, status='active')` combination
- **Impact**: HIGH - Database allows duplicate active bookings for same slot

### Solutions

**Solution 1.1: Add availability check in `createBooking()` (RECOMMENDED)**
- **Approach**: Add `isSlotAvailable()` check at the start of `createBooking()` method
- **Pros**: 
  - Prevents double-booking at the service layer
  - Works even if UI check is bypassed
  - Catches race conditions
- **Cons**: 
  - Adds one extra check (but it's O(1) with SlotManager)
- **Implementation**: 
  ```typescript
  async createBooking(...) {
    // Check availability first
    const available = await this.isSlotAvailable(date, time)
    if (!available) {
      return null // or throw error
    }
    // ... rest of method
  }
  ```

**Solution 1.2: Add database unique constraint**
- **Approach**: Add partial unique index on `(date, time)` where `status='active'`
- **Pros**: 
  - Database-level protection against double-booking
  - Works even if application logic fails
- **Cons**: 
  - Requires database migration
  - Error handling needed for constraint violations
- **Implementation**: 
  ```sql
  CREATE UNIQUE INDEX idx_bookings_active_slot 
  ON bookings(date, time) 
  WHERE status = 'active';
  ```

**Solution 1.3: Re-check availability just before booking creation**
- **Approach**: Add availability check in `BOOKING_ASK_EMAIL` state before calling `createBooking()`
- **Pros**: 
  - Catches race conditions between confirmation and booking
- **Cons**: 
  - Duplicate check (already checked earlier)
  - Doesn't solve root cause if `createBooking()` itself doesn't check
- **Implementation**: Add check in ChatContainer before calling `createBooking()`

**Solution 1.4: Fix SlotManager to return false for unknown slots**
- **Approach**: Change `isSlotAvailable()` to return `false` if slot not in hashmap (safer default)
- **Pros**: 
  - Prevents booking slots outside loaded range
- **Cons**: 
  - Might block legitimate bookings if date range calculation is wrong
  - Requires ensuring date range covers all possible booking dates

### Recommended Solution
**Combine Solution 1.1 + Solution 1.2**: Add availability check in `createBooking()` AND add database constraint. This provides defense in depth.

---

## Problem 2: End of Conversation Reset
**Symptom**: When user ends conversation and comes back, the agent sends the same thanks message instead of starting fresh.

### Root Cause Analysis

**Hypothesis 2.1**: Context not fully reset when conversation restarts
- **Location**: `src/components/Chat/ChatContainer.tsx:600-614`
- **Evidence**: When state is `END`, it clears SlotManager and checks intent, but doesn't reset all context fields (topic, dateTime, bookingCode, etc.)
- **Impact**: HIGH - Old context data might confuse the LLM

**Hypothesis 2.2**: No greeting shown when conversation restarts
- **Location**: `src/components/Chat/ChatContainer.tsx:609-610`
- **Evidence**: When restarting, it sets state to `ASK_INTENT` but doesn't call `handleInitialGreeting()` or show a greeting
- **Impact**: MEDIUM - User doesn't get clear signal that new conversation started

**Hypothesis 2.3**: LLM sees previous conversation context
- **Location**: `src/services/groqService.ts` (function calling)
- **Evidence**: GroqService might be maintaining some context from previous conversation
- **Impact**: LOW - Function calling should be stateless, but worth checking

**Hypothesis 2.4**: State transition logic doesn't handle "new conversation" intent
- **Location**: `src/components/Chat/ChatContainer.tsx:605-614`
- **Evidence**: When in `END` state, it classifies intent, but if user says "book" it goes to `ASK_INTENT` and then immediately processes the same input again
- **Impact**: MEDIUM - Might cause duplicate processing

### Solutions

**Solution 2.1: Fully reset context when restarting (RECOMMENDED)**
- **Approach**: Create a `resetConversation()` function that clears all context fields and shows greeting
- **Pros**: 
  - Clean slate for new conversation
  - User gets clear greeting
  - Prevents context pollution
- **Cons**: 
  - None significant
- **Implementation**: 
  ```typescript
  const resetConversation = () => {
    setContext({ currentState: DialogState.GREETING })
    clearSlotManager()
    handleInitialGreeting()
  }
  ```

**Solution 2.2: Detect "new conversation" keywords**
- **Approach**: Check if user input contains keywords like "book", "reschedule", "cancel" at start of conversation
- **Pros**: 
  - Can detect when user wants to start fresh
- **Cons**: 
  - Might miss other ways user starts conversation
  - Adds complexity

**Solution 2.3: Add "Start Over" button in UI**
- **Approach**: Add a button that explicitly resets conversation
- **Pros**: 
  - Clear user action
  - No ambiguity
- **Cons**: 
  - Requires UI change
  - User might not use it

**Solution 2.4: Auto-reset after inactivity**
- **Approach**: Reset conversation after X minutes of inactivity
- **Pros**: 
  - Prevents stale conversations
- **Cons**: 
  - Might reset while user is thinking
  - Adds timer complexity

### Recommended Solution
**Solution 2.1**: Fully reset context when user indicates they want to start a new conversation. This includes:
1. Reset all context fields to initial state
2. Clear SlotManager
3. Show greeting message
4. Set state to `ASK_INTENT`

---

## Implementation Plan

### Priority 1: Fix Slot Checking (Critical)
1. Add availability check in `createBooking()` method
2. Add database unique constraint on `(date, time)` where `status='active'`
3. Add error handling for constraint violations

### Priority 2: Fix Conversation Reset (High)
1. Create `resetConversation()` function
2. Call it when user indicates new intent after `END` state
3. Ensure all context fields are cleared
4. Show greeting when restarting

### Testing Checklist
- [ ] Test: Book already-booked slot → Should fail with clear error
- [ ] Test: Two users book same slot simultaneously → Only one should succeed
- [ ] Test: End conversation, then start new booking → Should show greeting and work normally
- [ ] Test: End conversation, then say "book" → Should start fresh booking flow
- [ ] Test: Database constraint prevents duplicate active bookings

