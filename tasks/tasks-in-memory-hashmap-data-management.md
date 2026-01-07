# Tasks: In-Memory Hashmap Data Management

## Relevant Files

- `src/services/slotManager.ts` - New SlotManager service for hashmap management
- `src/services/slotManager.test.ts` - Unit tests for SlotManager
- `src/services/bookingService.ts` - Modify to use SlotManager instead of direct Supabase queries
- `src/services/bookingService.test.ts` - Update tests for new SlotManager integration
- `src/services/waitlistService.ts` - Modify to use SlotManager instead of direct Supabase queries
- `src/services/waitlistService.test.ts` - Update tests for new SlotManager integration
- `src/utils/slotFinder.ts` - Modify to use SlotManager for availability checks
- `src/utils/slotFinder.test.ts` - Update tests for SlotManager integration
- `src/components/Chat/ChatContainer.tsx` - Add SlotManager initialization and lifecycle management
- `src/lib/supabase.ts` - May need new query methods for date range queries
- `src/types/booking.ts` - May need new types for SlotData structure

### Notes

- Unit tests should be placed alongside the code files they are testing
- Use `npx jest [optional/path/to/test/file]` to run tests
- The SlotManager will be a new service that manages the in-memory hashmap
- All existing Supabase queries in BookingService and WaitlistService need to be replaced with SlotManager calls

## Instructions for Completing Tasks

**IMPORTANT:** As you complete each task, you must check it off in this markdown file by changing `- [ ]` to `- [x]`. This helps track progress and ensures you don't skip any steps.

Example:
- `- [ ] 1.1 Read file` → `- [x] 1.1 Read file` (after completing)

Update the file after completing each sub-task, not just after completing an entire parent task.

## Tasks

- [x] 0.0 Create feature branch
  - [x] 0.1 Create and checkout a new branch: `git checkout -b feature/in-memory-hashmap-management`

- [x] 1.0 Define Types and Interfaces for SlotManager
  - [x] 1.1 Create `src/types/slotManager.ts` with SlotData interface
  - [x] 1.2 Define BookingData interface (booking_code, topic, user_email, status)
  - [x] 1.3 Define WaitlistEntry interface (id, user_email, topic, position)
  - [x] 1.4 Define DateRange type for query parameters
  - [x] 1.5 Export all types for use in other files

- [x] 2.0 Create SlotManager Service
  - [x] 2.1 Create `src/services/slotManager.ts` with SlotManager class
  - [x] 2.2 Implement private `slotMap: Map<string, SlotData>` property
  - [x] 2.3 Implement `initialize(dateRange)` method to query Supabase and build hashmap
  - [x] 2.4 Implement `isSlotAvailable(date, time)` method using hashmap lookup
  - [x] 2.5 Implement `findAlternateSlots(date, time, count)` method using hashmap search
  - [x] 2.6 Implement `addBooking(date, time, bookingData)` method to update hashmap
  - [x] 2.7 Implement `removeBooking(date, time)` method to update hashmap
  - [x] 2.8 Implement `addToWaitlist(date, time, entry)` method to update hashmap
  - [x] 2.9 Implement `removeFromWaitlist(date, time, entryId)` method to update hashmap
  - [x] 2.10 Implement `getBookingByCode(code)` method to search hashmap
  - [x] 2.11 Implement `getWaitlistForSlot(date, time)` method to return waitlist array
  - [x] 2.12 Implement `clear()` method to reset hashmap
  - [x] 2.13 Add error handling for all methods
  - [ ] 2.14 Add unit tests for all SlotManager methods

- [x] 3.0 Update Supabase Query Methods
  - [x] 3.1 Add `getBookingsByDateRange(startDate, endDate)` method to supabase.ts
  - [x] 3.2 Add `getWaitlistByDateRange(startDate, endDate)` method to supabase.ts
  - [x] 3.3 Ensure queries filter for status='active' bookings only
  - [ ] 3.4 Add unit tests for new query methods
  - [ ] 3.5 Verify query performance with date range indexes

- [x] 4.0 Modify BookingService to Use SlotManager
  - [x] 4.1 Update BookingService constructor to accept SlotManager instance
  - [x] 4.2 Replace `isSlotAvailable()` Supabase query with SlotManager call
  - [x] 4.3 Update `createBooking()` to call SlotManager.addBooking() after Supabase insert
  - [x] 4.4 Update `updateBooking()` to call SlotManager.removeBooking() and addBooking() after Supabase update
  - [x] 4.5 Update `cancelBooking()` to call SlotManager.removeBooking() after Supabase update
  - [x] 4.6 Update `getBookingByCode()` to check SlotManager first, fallback to Supabase
  - [x] 4.7 Add error handling for hashmap sync failures
  - [ ] 4.8 Update all BookingService tests to use SlotManager mock

- [x] 5.0 Modify WaitlistService to Use SlotManager
  - [x] 5.1 Update WaitlistService constructor to accept SlotManager instance
  - [x] 5.2 Replace waitlist lookup queries with SlotManager calls
  - [x] 5.3 Update `addToWaitlist()` to call SlotManager.addToWaitlist() after Supabase insert
  - [x] 5.4 Update `processWaitlistOnCancellation()` to call SlotManager methods after Supabase updates
  - [x] 5.5 Update `expireOldWaitlistEntries()` to update SlotManager after Supabase delete
  - [x] 5.6 Add error handling for hashmap sync failures
  - [ ] 5.7 Update all WaitlistService tests to use SlotManager mock

- [x] 6.0 Modify slotFinder Utility to Use SlotManager
  - [x] 6.1 Update `isSlotAvailable()` function to accept SlotManager parameter
  - [x] 6.2 Replace Supabase query with SlotManager.isSlotAvailable() call
  - [x] 6.3 Update `findAlternateSlots()` function to accept SlotManager parameter
  - [x] 6.4 Replace Supabase query with SlotManager.findAlternateSlots() call
  - [ ] 6.5 Update all slotFinder tests to use SlotManager mock
  - [x] 6.6 Ensure backward compatibility with existing function signatures

- [x] 7.0 Update ChatContainer for SlotManager Lifecycle
  - [x] 7.1 Add SlotManager instance state to ChatContainer
  - [x] 7.2 Initialize SlotManager when user selects BOOK functionality
  - [x] 7.3 Initialize SlotManager when user selects RESCHEDULE functionality
  - [x] 7.4 Initialize SlotManager when user selects CANCEL functionality
  - [x] 7.5 Calculate date range based on user input (preferred date ±7 days or next 30 days)
  - [x] 7.6 Pass SlotManager instance to BookingService and WaitlistService
  - [x] 7.7 Clear SlotManager when conversation ends (DialogState.END)
  - [x] 7.8 Add error handling for SlotManager initialization failures
  - [ ] 7.9 Test complete booking flow with SlotManager
  - [ ] 7.10 Test complete reschedule flow with SlotManager
  - [ ] 7.11 Test complete cancellation flow with SlotManager

- [ ] 8.0 Testing and Validation
  - [ ] 8.1 Run all unit tests and fix any failures
  - [ ] 8.2 Manual test: Book appointment flow with hashmap initialization
  - [ ] 8.3 Manual test: Verify slot availability checks use hashmap (check network tab)
  - [ ] 8.4 Manual test: Verify hashmap updates after booking creation
  - [ ] 8.5 Manual test: Verify hashmap updates after reschedule
  - [ ] 8.6 Manual test: Verify hashmap updates after cancellation
  - [ ] 8.7 Performance test: Measure slot availability check time (should be <10ms)
  - [ ] 8.8 Performance test: Measure database queries per conversation (should be 1-2)
  - [ ] 8.9 Test error handling: Supabase query failure during initialization
  - [ ] 8.10 Test error handling: Supabase update failure after hashmap modification

- [x] 9.0 Cleanup and Documentation
  - [x] 9.1 Remove unused Supabase query methods (if any)
  - [x] 9.2 Update JSDoc comments for all modified methods
  - [x] 9.3 Add inline comments explaining hashmap key format
  - [x] 9.4 Update README or architecture docs with new three-tier architecture
  - [x] 9.5 Final code review and cleanup

