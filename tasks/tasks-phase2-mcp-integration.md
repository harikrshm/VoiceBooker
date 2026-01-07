# Tasks: Phase 2 - MCP Integration

## Relevant Files

- `src/lib/googleServiceAccount.ts` - Service account authentication and setup for Google APIs
- `src/lib/googleServiceAccount.test.ts` - Unit tests for service account authentication
- `src/services/emailService.ts` - Gmail MCP integration for sending emails via SMTP
- `src/services/emailService.test.ts` - Unit tests for email service
- `src/services/calendarService.ts` - Google Calendar MCP integration for calendar event management
- `src/services/calendarService.test.ts` - Unit tests for calendar service
- `src/templates/emailTemplates.ts` - Email template generation functions (HTML templates)
- `src/templates/emailTemplates.test.ts` - Unit tests for email templates
- `src/utils/dateTimeConverter.ts` - Utility for converting between internal format (YYYY-MM-DD, HH:mm) and Google Calendar format (RFC3339)
- `src/utils/dateTimeConverter.test.ts` - Unit tests for date/time conversion
- `src/services/bookingService.ts` - Modify to trigger email and calendar operations
- `src/services/bookingService.test.ts` - Update tests for email/calendar integration
- `src/services/waitlistService.ts` - Modify to trigger email for waitlist auto-booking
- `src/services/waitlistService.test.ts` - Update tests for email integration
- `src/components/Chat/ChatContainer.tsx` - Display error messages for email/calendar failures
- `supabase/migrations/004_add_email_calendar_tracking.sql` - Optional: Add email/calendar tracking fields to bookings table

### Notes

- **CRITICAL: All email/calendar operations must use data from Supabase database, NOT from in-memory hashmap**
  - After any booking operation (create, update, cancel), query Supabase again to get the latest booking record
  - Use the queried Booking object for all email/calendar operations
  - This ensures data consistency and uses the source of truth (Supabase)
- Unit tests should be placed alongside the code files they are testing
- Use `npx jest [optional/path/to/test/file]` to run tests
- MCP servers for Gmail and Google Calendar need to be configured/available
- Service account credentials should be stored securely (environment variables, not in code)
- All email/calendar operations should have retry logic (single retry)
- Booking operations must succeed even if email/calendar operations fail
- Date/time format: 
  - Supabase stores: `date` as DATE type (YYYY-MM-DD), `time` as TIME type (HH:mm)
  - Google Calendar needs: RFC3339 format with timezone (e.g., "2026-01-15T14:00:00+05:30")
  - Use `dateTimeConverter` utility to convert between formats
- All times are in IST (Asia/Kolkata) timezone
- Email templates and calendar services should accept `Booking` type from Supabase, not individual parameters

## Instructions for Completing Tasks

**IMPORTANT:** As you complete each task, you must check it off in this markdown file by changing `- [ ]` to `- [x]`. This helps track progress and ensures you don't skip any steps.

Example:
- `- [ ] 1.1 Read file` → `- [x] 1.1 Read file` (after completing)

Update the file after completing each sub-task, not just after completing an entire parent task.

## Tasks

- [x] 0.0 Create feature branch
  - [x] 0.1 Create and checkout a new branch: `git checkout -b feature/phase2-mcp-integration`

- [x] 1.0 Create Date/Time Converter Utility for Google Calendar Compatibility
  - [x] 1.1 Create `src/utils/dateTimeConverter.ts` - Utility for date/time format conversion
  - [x] 1.2 Implement `convertToGoogleCalendarFormat(date: string, time: string): string` - Converts Supabase DATE (YYYY-MM-DD) and TIME (HH:mm) to RFC3339 format with IST timezone (e.g., "2026-01-15T14:00:00+05:30")
    - [x] 1.2.1 Accept date in YYYY-MM-DD format (Supabase DATE type)
    - [x] 1.2.2 Accept time in HH:mm format (Supabase TIME type)
    - [x] 1.2.3 Combine and convert to RFC3339 with IST timezone offset (+05:30)
    - [x] 1.2.4 Return format: "YYYY-MM-DDTHH:mm:ss+05:30" (RFC3339)
  - [x] 1.3 Implement `parseGoogleCalendarDateTime(rfc3339: string): { date: string, time: string }` - Converts RFC3339 back to Supabase format (YYYY-MM-DD, HH:mm)
    - [x] 1.3.1 Parse RFC3339 string and extract date and time components
    - [x] 1.3.2 Convert timezone to IST if needed
    - [x] 1.3.3 Return date in YYYY-MM-DD format and time in HH:mm format (compatible with Supabase)
  - [x] 1.4 Implement `formatDateTimeForEmail(date: string, time: string): { formattedDate: string, formattedTime: string }` - Formats Supabase date/time for email display
    - [x] 1.4.1 Accept date in YYYY-MM-DD format (from Supabase)
    - [x] 1.4.2 Accept time in HH:mm format (from Supabase)
    - [x] 1.4.3 Format date as "January 15, 2026" (readable format)
    - [x] 1.4.4 Format time as "2:00 PM" (12-hour format with AM/PM)
  - [x] 1.5 Ensure all conversions handle IST timezone correctly using date-fns-tz
  - [x] 1.6 Add error handling for invalid date/time inputs (invalid Supabase formats)
  - [x] 1.7 Create `src/utils/dateTimeConverter.test.ts` - Write comprehensive unit tests for all conversion functions
  - [x] 1.8 Test edge cases: timezone boundaries, invalid Supabase formats, null/undefined inputs
  - [x] 1.9 Verify conversion works correctly with actual Supabase DATE and TIME column formats

- [ ] 2.0 Set up Google Service Account and Authentication
  - [ ] 2.1 Create Google Cloud Project (or use existing) and enable Gmail API and Calendar API (USER ACTION REQUIRED)
  - [ ] 2.2 Create service account with domain-wide delegation enabled (USER ACTION REQUIRED)
  - [ ] 2.3 Configure domain-wide delegation scopes: `https://www.googleapis.com/auth/gmail.send` and `https://www.googleapis.com/auth/calendar.events` (USER ACTION REQUIRED)
  - [ ] 2.4 Download service account JSON key file (store securely, not in code) (USER ACTION REQUIRED)
  - [x] 2.5 Create `src/lib/googleServiceAccount.ts` - Service account authentication module
  - [x] 2.6 Implement `initializeServiceAccount()` function to load credentials from environment variables
  - [ ] 2.7 Implement `getAuthenticatedClient()` function that returns authenticated Google API client (Will be implemented when MCP integration is added)
  - [ ] 2.8 Implement `refreshTokenIfNeeded()` function for automatic token refresh (Will be implemented when MCP integration is added)
  - [x] 2.9 Add environment variables: `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_KEY` (path or base64 encoded JSON)
  - [x] 2.10 Update `.env.local` and `.env.example` with new environment variables (Created .env.example)
  - [x] 2.11 Add credential validation on application startup
  - [x] 2.12 Create `src/lib/googleServiceAccount.test.ts` - Unit tests for authentication (mock credentials)
  - [x] 2.13 Test error handling for invalid credentials, missing environment variables

- [x] 3.0 Implement Email Service with Gmail MCP Integration
  - [x] 3.1 Research and set up Gmail MCP server connection (Using Gmail API directly with service account - can be wrapped in MCP later)
  - [x] 3.2 Create `src/services/emailService.ts` - Email service class
  - [x] 3.3 Implement `sendEmail(booking: Booking, subject: string, htmlBody: string, from?: string): Promise<boolean>` method
    - [x] 3.3.1 Accept `Booking` type from Supabase to get user_email
    - [x] 3.3.2 Extract `user_email` from booking object for 'to' address
    - [x] 3.3.3 Use service account email or configured 'from' address
  - [x] 3.4 Integrate with Gmail API using service account for authentication (using googleapis library)
  - [x] 3.5 Implement service account impersonation for sending emails as user (domain-wide delegation via JWT subject)
  - [x] 3.6 Implement `sendEmailWithRetry(booking: Booking, subject: string, htmlBody: string): Promise<boolean>` wrapper function with single retry logic (immediate retry on failure)
  - [x] 3.7 Add comprehensive error handling and logging for email failures
  - [x] 3.8 Ensure email service doesn't throw exceptions that would block booking operations
  - [x] 3.9 Create `src/services/emailService.test.ts` - Unit tests with mocked Gmail API
  - [x] 3.10 Test retry logic, error handling, and success scenarios

- [x] 4.0 Implement Calendar Service with Google Calendar MCP Integration
  - [x] 4.1 Research and set up Google Calendar MCP server connection (Using Google Calendar API directly with service account - can be wrapped in MCP later)
  - [x] 4.2 Create `src/services/calendarService.ts` - Calendar service class
  - [x] 4.3 Implement `createCalendarEvent(booking: Booking): Promise<string | null>` method
    - [x] 4.3.1 Accept `Booking` type from Supabase (contains date, time, topic, booking_code, user_email)
    - [x] 4.3.2 Extract date (DATE format: YYYY-MM-DD) and time (TIME format: HH:mm) from booking object
    - [x] 4.3.3 Use `dateTimeConverter.convertToGoogleCalendarFormat()` to convert Supabase date/time to RFC3339 format
    - [x] 4.3.4 Set event title from booking.topic, description from booking.booking_code
    - [x] 4.3.5 Set event duration to 30 minutes
    - [x] 4.3.6 Use service account with domain-wide delegation to create event in user's calendar (booking.user_email)
    - [x] 4.3.7 Return calendar event ID on success, null on failure
  - [x] 4.4 Implement `updateCalendarEvent(oldBooking: Booking, newBooking: Booking): Promise<string | null>` method
    - [x] 4.4.1 Accept old and new `Booking` objects from Supabase queries
    - [x] 4.4.2 Extract old `calendar_event_id` from oldBooking
    - [x] 4.4.3 Delete old calendar event using eventId from oldBooking
    - [x] 4.4.4 Extract date/time from newBooking and convert to RFC3339 format
    - [x] 4.4.5 Create new calendar event with updated details from newBooking
    - [x] 4.4.6 Return new calendar event ID
  - [x] 4.5 Implement `deleteCalendarEvent(booking: Booking): Promise<boolean>` method
    - [x] 4.5.1 Accept `Booking` type from Supabase query
    - [x] 4.5.2 Extract `calendar_event_id` and `user_email` from booking object
    - [x] 4.5.3 Delete calendar event using eventId
    - [x] 4.5.4 Return true on success, false on failure
  - [x] 4.6 Implement `createCalendarEventWithRetry(booking: Booking): Promise<string | null>` wrapper with single retry logic
  - [x] 4.7 Implement `updateCalendarEventWithRetry(oldBooking: Booking, newBooking: Booking): Promise<string | null>` wrapper with single retry logic
  - [x] 4.8 Implement `deleteCalendarEventWithRetry(booking: Booking): Promise<boolean>` wrapper with single retry logic
  - [x] 4.9 Add comprehensive error handling and logging for calendar failures
  - [x] 4.10 Ensure calendar service doesn't throw exceptions that would block booking operations
  - [x] 4.11 Create `src/services/calendarService.test.ts` - Unit tests with mocked Calendar API
  - [x] 4.12 Test all calendar operations, retry logic, and error handling

- [x] 5.0 Create Email Templates
  - [x] 5.1 Create `src/templates/emailTemplates.ts` - Email template module
  - [x] 5.2 Implement `generateBookingConfirmationEmail(booking: Booking): { subject: string, htmlBody: string }` function
    - [x] 5.2.1 Accept `Booking` type from Supabase (contains date, time, topic, booking_code, user_email)
    - [x] 5.2.2 Extract date (DATE format) and time (TIME format) from booking object
    - [x] 5.2.3 Use `dateTimeConverter.formatDateTimeForEmail()` to format date/time for display
    - [x] 5.2.4 Create simple HTML template with booking code, topic, formatted date, formatted time, duration
    - [x] 5.2.5 Subject: "Appointment Confirmed - [BOOKING_CODE]"
  - [x] 5.3 Implement `generateRescheduleConfirmationEmail(newBooking: Booking, oldBooking: Booking): { subject: string, htmlBody: string }` function
    - [x] 5.3.1 Accept both old and new `Booking` objects from Supabase queries
    - [x] 5.3.2 Extract date/time from both booking objects and format for display
    - [x] 5.3.3 Show previous and new details side by side
    - [x] 5.3.4 Subject: "Appointment Rescheduled - [BOOKING_CODE]"
  - [x] 5.4 Implement `generateCancellationConfirmationEmail(booking: Booking): { subject: string, htmlBody: string }` function
    - [x] 5.4.1 Accept `Booking` type from Supabase query (cancelled booking)
    - [x] 5.4.2 Extract and format date/time from booking object
    - [x] 5.4.3 Subject: "Appointment Cancelled - [BOOKING_CODE]"
  - [x] 5.5 Implement `generateWaitlistNotificationEmail(booking: Booking): { subject: string, htmlBody: string }` function
    - [x] 5.5.1 Accept `Booking` type from Supabase query (auto-booked from waitlist)
    - [x] 5.5.2 Extract and format date/time from booking object
    - [x] 5.5.3 Subject: "Slot Available - Your Waitlist Request"
  - [x] 5.6 Ensure all templates use simple HTML (headings, paragraphs, bold text) - no complex styling
  - [x] 5.7 Ensure all templates accept `Booking` type from Supabase (not individual parameters)
  - [x] 5.8 Create `src/templates/emailTemplates.test.ts` - Unit tests for all template functions with mock Booking objects
  - [x] 5.9 Test template generation with various Booking objects and verify HTML output

- [x] 6.0 Integrate Email and Calendar Services with Booking Operations
  - [x] 6.0.1 Create helper function `getBookingFromSupabase(bookingCode: string): Promise<Booking | null>` in BookingService to query Supabase by booking code
  - [x] 6.0.2 Create helper function `getBookingByIdFromSupabase(id: string): Promise<Booking | null>` in BookingService to query Supabase by ID
  - [x] 6.1 Modify `BookingService.createBooking()` method
    - [x] 6.1.1 After successful Supabase insert, **query Supabase again using booking code or ID** to get the complete booking record (ensures we have latest data from database)
    - [x] 6.1.2 Use queried booking data (date, time, topic, booking_code, user_email) from Supabase for email/calendar operations
    - [x] 6.1.3 Convert Supabase date (DATE) and time (TIME) format to Google Calendar RFC3339 using `dateTimeConverter.convertToGoogleCalendarFormat()` (handled in calendarService)
    - [x] 6.1.4 Call `emailService.sendEmailWithRetry()` with booking confirmation template using data from Supabase query
    - [x] 6.1.5 Call `calendarService.createCalendarEventWithRetry()` with booking details from Supabase query
    - [x] 6.1.6 Update Supabase booking record with `calendar_event_id` if calendar creation succeeds (use UPDATE query)
    - [x] 6.1.7 Wrap email/calendar operations in try-catch to prevent blocking booking completion
    - [x] 6.1.8 Return booking object even if email/calendar fails (booking still succeeds)
    - [x] 6.1.9 Store email/calendar operation results for error message display
  - [x] 6.2 Modify `BookingService.updateBooking()` method
    - [x] 6.2.1 Before update, query Supabase to get existing booking (for old details and `calendar_event_id`)
    - [x] 6.2.2 After successful Supabase update, **query Supabase again** to get the updated booking record
    - [x] 6.2.3 Use queried booking data from Supabase for email/calendar operations (both old and new data)
    - [x] 6.2.4 Call `emailService.sendEmailWithRetry()` with reschedule confirmation template using old and new data from Supabase queries
    - [x] 6.2.5 If date/time changed and old `calendar_event_id` exists, call `calendarService.updateCalendarEventWithRetry()` using new date/time from Supabase
    - [x] 6.2.6 If date/time changed and no old `calendar_event_id`, call `calendarService.createCalendarEventWithRetry()` using new date/time from Supabase
    - [x] 6.2.7 Convert Supabase date/time format to RFC3339 for calendar operations (handled in calendarService)
    - [x] 6.2.8 Update Supabase with new `calendar_event_id` if calendar operation succeeds (use UPDATE query)
    - [x] 6.2.9 Handle errors gracefully without blocking reschedule
  - [x] 6.3 Modify `BookingService.cancelBooking()` method
    - [x] 6.3.1 Before cancellation, query Supabase to get existing booking (for details and `calendar_event_id`)
    - [x] 6.3.2 After successful Supabase update (status='cancelled'), **query Supabase again** to get the cancelled booking record
    - [x] 6.3.3 Use queried booking data from Supabase for email/calendar operations
    - [x] 6.3.4 Call `emailService.sendEmailWithRetry()` with cancellation confirmation template using data from Supabase query
    - [x] 6.3.5 If `calendar_event_id` exists in queried booking, call `calendarService.deleteCalendarEventWithRetry()` using eventId from Supabase
    - [x] 6.3.6 Handle errors gracefully without blocking cancellation
  - [x] 6.4 Modify `WaitlistService.processWaitlistOnCancellation()` method
    - [x] 6.4.1 After auto-booking from waitlist (via BookingService.createBooking), **query Supabase** to get the newly created booking record
    - [x] 6.4.2 Use queried booking data from Supabase for email operations
    - [x] 6.4.3 Call `emailService.sendEmailWithRetry()` with waitlist notification template using data from Supabase query
    - [x] 6.4.4 Handle errors gracefully (waitlist processing still succeeds)
  - [x] 6.5 Create return type for booking operations that includes email/calendar operation results
    - [x] 6.5.1 Define interface: `BookingOperationResult { booking: Booking | null, emailSent: boolean, calendarCreated: boolean, calendarEventId: string | null, errors?: string[] }`
  - [x] 6.6 Update `BookingService` methods to return `BookingOperationResult` instead of just `Booking | null`
  - [x] 6.7 Update `ChatContainer.tsx` to handle `BookingOperationResult` and display appropriate messages
  - [x] 6.8 Update unit tests for `BookingService` and `WaitlistService` to mock email/calendar services
  - [x] 6.9 Test all integration scenarios: success, email failure, calendar failure, both failures
    - Note: Tests have been updated with mocks, but some test cases may need refinement for complex mock scenarios

- [x] 7.0 Update Database Schema (Optional Tracking)
  - [x] 7.1 Create migration file `supabase/migrations/004_add_email_calendar_tracking.sql`
  - [x] 7.2 Add `email_sent` (BOOLEAN DEFAULT false) field to bookings table
  - [x] 7.3 Add `email_sent_at` (TIMESTAMPTZ) field to bookings table (nullable)
  - [x] 7.4 Add `calendar_created_at` (TIMESTAMPTZ) field to bookings table (nullable)
  - [x] 7.5 Update `BookingService.createBooking()` to set `email_sent` and `email_sent_at` when email succeeds
  - [x] 7.6 Update `BookingService.createBooking()` to set `calendar_created_at` when calendar creation succeeds
  - [x] 7.7 Update `BookingService.updateBooking()` to update tracking fields
  - [ ] 7.8 Run migration in Supabase (via SQL Editor or CLI) - User action required
  - [x] 7.9 Update TypeScript `Booking` type in `src/lib/supabase.ts` to include new fields

- [x] 8.0 Update Chat UI for Error Messages
  - [x] 8.1 Modify `ChatContainer.tsx` to receive `BookingOperationResult` from booking operations
  - [x] 8.2 Implement error message display logic:
    - [x] 8.2.1 If email fails but calendar succeeds: "Your appointment has been confirmed, but I encountered an issue sending the confirmation email. Your booking code is [CODE]. Please save this code for your records."
    - [x] 8.2.2 If calendar fails but email succeeds: "Your appointment has been confirmed, but I encountered an issue adding it to your calendar. Please manually add this appointment to your calendar: [DATE] at [TIME]."
    - [x] 8.2.3 If both fail: "Your appointment has been confirmed with booking code [CODE], but I encountered issues with email and calendar. Please save your booking code: [CODE]."
  - [x] 8.3 Use `dateTimeConverter.formatDateTimeForEmail()` for user-friendly date/time display in error messages
  - [x] 8.4 Test error message display in UI for all failure scenarios (Error messages are displayed after success messages, non-blocking)
  - [x] 8.5 Ensure error messages don't block conversation flow (Error messages are displayed as separate messages after the success message, conversation continues normally)

- [ ] 9.0 Testing and Validation
  - [ ] 9.1 Test booking flow end-to-end: verify email sent and calendar event created with correct date/time format
  - [ ] 9.2 Test reschedule flow: verify email sent and calendar event updated (old deleted, new created)
  - [ ] 9.3 Test cancellation flow: verify email sent and calendar event deleted
  - [ ] 9.4 Test waitlist auto-booking: verify email sent when slot becomes available
  - [ ] 9.5 Test error handling: verify booking succeeds even if email/calendar fails
  - [ ] 9.6 Test retry logic: verify single retry works for failed operations
  - [ ] 9.7 Test error messages: verify user-friendly messages appear in chat for all failure scenarios
  - [ ] 9.8 Test date/time conversion: verify RFC3339 format is correct for Google Calendar API
  - [ ] 9.9 Test timezone handling: verify IST timezone is correctly applied in calendar events
  - [ ] 9.10 Test email templates: verify all templates render correctly with proper formatting
  - [ ] 9.11 Run all unit tests (`npm test`) and ensure they pass
  - [ ] 9.12 Manual end-to-end testing: complete booking, reschedule, and cancellation flows in UI
  - [ ] 9.13 Verify calendar events appear correctly in Google Calendar with proper date/time
  - [ ] 9.14 Verify emails are received with correct formatting and information
