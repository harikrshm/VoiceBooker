# Tasks: Descope MCP to Direct Integration

## Relevant Files

- `src/services/emailService.ts` - Email service implementation (needs to be rewritten to use Nodemailer)
- `src/services/emailService.test.ts` - Unit tests for email service
- `src/services/calendarService.ts` - Calendar service implementation (needs to be updated for direct calendar access)
- `src/services/calendarService.test.ts` - Unit tests for calendar service
- `src/lib/googleServiceAccount.ts` - Google service account utilities (needs simplification, remove delegation)
- `src/lib/googleServiceAccount.test.ts` - Unit tests for Google service account utilities
- `package.json` - Add nodemailer and @types/nodemailer dependencies
- `.env.example` - Update with new environment variables
- `src/app/api/booking/create/route.ts` - API route (may need minor updates)
- `src/app/api/booking/update/route.ts` - API route (may need minor updates)
- `src/app/api/booking/cancel/route.ts` - API route (may need minor updates)

### Notes

- Unit tests should typically be placed alongside the code files they are testing (e.g., `emailService.ts` and `emailService.test.ts` in the same directory).
- Use `npx jest [optional/path/to/test/file]` to run tests. Running without a path executes all tests found by the Jest configuration.

## Instructions for Completing Tasks

**IMPORTANT:** As you complete each task, you must check it off in this markdown file by changing `- [ ]` to `- [x]`. This helps track progress and ensures you don't skip any steps.

Example:
- `- [ ] 1.1 Read file` → `- [x] 1.1 Read file` (after completing)

Update the file after completing each sub-task, not just after completing an entire parent task.

## Tasks

- [x] 0.0 Create feature branch
  - [x] 0.1 Create and checkout a new branch for this feature (e.g., `git checkout -b feature/descope-mcp-direct-integration`)
- [x] 1.0 Install Dependencies and Update Configuration
  - [x] 1.1 Install nodemailer package: `npm install nodemailer`
  - [x] 1.2 Install @types/nodemailer for TypeScript: `npm install --save-dev @types/nodemailer`
  - [x] 1.3 Verify googleapis package is still installed (should already be present)
  - [x] 1.4 Update next.config.js if needed (webpack config should already handle server-only modules)
- [x] 2.0 Rewrite Email Service with Nodemailer
  - [x] 2.1 Read current emailService.ts to understand existing interface and usage
  - [x] 2.2 Create new emailService.ts implementation using Nodemailer
    - [x] 2.2.1 Import nodemailer and create transporter with Gmail SMTP configuration
    - [x] 2.2.2 Load Gmail credentials from environment variables (GMAIL_USER, GMAIL_APP_PASSWORD)
    - [x] 2.2.3 Implement sendEmail() function that accepts Booking, subject, and htmlBody
    - [x] 2.2.4 Use Gmail SMTP (smtp.gmail.com, port 587 with TLS)
    - [x] 2.2.5 Send email to booking.user_email from configured Gmail account
    - [x] 2.2.6 Return boolean indicating success/failure
  - [x] 2.3 Implement sendEmailWithRetry() wrapper with single retry logic
  - [x] 2.4 Remove all Gmail API and domain-wide delegation code
  - [x] 2.5 Ensure all booking data comes from Supabase (query Supabase before sending) - Already handled in BookingService
  - [x] 2.6 Add error handling and logging
  - [x] 2.7 Update emailService.test.ts to mock Nodemailer instead of Gmail API
- [x] 3.0 Update Calendar Service for Direct Calendar Access
  - [x] 3.1 Read current calendarService.ts to understand existing interface and usage
  - [x] 3.2 Update calendarService.ts for direct calendar access
    - [x] 3.2.1 Remove domain-wide delegation logic (getGoogleClient with userEmail)
    - [x] 3.2.2 Load calendar ID from environment variable (GOOGLE_CALENDAR_ID)
    - [x] 3.2.3 Update createCalendarEvent() to use service account directly (no user impersonation)
    - [x] 3.2.4 Create events in the shared calendar (using calendar ID from env)
    - [x] 3.2.5 Update updateCalendarEvent() to delete old event and create new one in shared calendar
    - [x] 3.2.6 Update deleteCalendarEvent() to delete from shared calendar
    - [x] 3.2.7 Ensure all booking data comes from Supabase (query Supabase before operations) - Already handled in BookingService
  - [x] 3.3 Keep retry wrapper functions (createCalendarEventWithRetry, etc.)
  - [x] 3.4 Update calendarService.test.ts to mock Google Calendar API with direct access
- [x] 4.0 Simplify Google Service Account Utilities
  - [x] 4.1 Read current googleServiceAccount.ts to understand what to keep/remove
  - [x] 4.2 Remove domain-wide delegation functions (getGoogleClient with userEmail parameter)
  - [x] 4.3 Keep service account credential loading functions
  - [x] 4.4 Add function to get Google Calendar client (for calendar service, no user impersonation)
  - [x] 4.5 Remove GOOGLE_DOMAIN environment variable usage
  - [x] 4.6 Update googleServiceAccount.test.ts to reflect simplified implementation
- [x] 5.0 Update Environment Variables and Documentation
  - [x] 5.1 Update .env.example with new variables:
    - [x] 5.1.1 Add GMAIL_USER (Gmail account email)
    - [x] 5.1.2 Add GMAIL_APP_PASSWORD (Gmail app password)
    - [x] 5.1.3 Add GOOGLE_CALENDAR_ID (shared calendar ID)
    - [x] 5.1.4 Remove GOOGLE_DOMAIN (no longer needed)
    - [x] 5.1.5 Keep GOOGLE_SERVICE_ACCOUNT_EMAIL
    - [x] 5.1.6 Keep GOOGLE_SERVICE_ACCOUNT_KEY
  - [x] 5.2 Update TESTING_GUIDE.md with new setup instructions
  - [x] 5.3 Create setup guide for Gmail app password and calendar sharing
  - [x] 5.4 Update README.md if it contains setup instructions
- [x] 6.0 Update Tests and Validation
  - [x] 6.1 Update emailService.test.ts to test Nodemailer integration
    - [x] 6.1.1 Mock nodemailer.createTransport
    - [x] 6.1.2 Test successful email sending
    - [x] 6.1.3 Test SMTP authentication errors
    - [x] 6.1.4 Test retry logic
  - [x] 6.2 Update calendarService.test.ts to test direct calendar access
    - [x] 6.2.1 Mock Google Calendar API with service account (no user impersonation)
    - [x] 6.2.2 Test event creation in shared calendar
    - [x] 6.2.3 Test event update (delete old, create new)
    - [x] 6.2.4 Test event deletion
    - [x] 6.2.5 Test retry logic
  - [x] 6.3 Update googleServiceAccount.test.ts for simplified implementation
  - [x] 6.4 Run all tests: `npm test`
  - [x] 6.5 Verify API routes still work correctly (no changes needed, but verify)
- [ ] 7.0 Testing and Validation
  - [ ] 7.1 Test booking flow: verify email sent via Nodemailer and calendar event created in shared calendar
  - [ ] 7.2 Test reschedule flow: verify email sent and calendar event updated
  - [ ] 7.3 Test cancellation flow: verify email sent and calendar event deleted
  - [ ] 7.4 Test error handling: verify booking succeeds even if email/calendar fail
  - [ ] 7.5 Test error messages: verify user-friendly messages appear in chat
  - [ ] 7.6 Verify calendar events appear in the shared calendar (not user calendars)
  - [ ] 7.7 Verify emails are sent from configured Gmail account
  - [ ] 7.8 Test with invalid credentials to verify error handling

