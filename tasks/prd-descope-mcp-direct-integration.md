# Product Requirements Document: VoiceBooker - Descope MCP to Direct Integration

## 1. Introduction/Overview

This PRD describes the descoping of the MCP (Model Context Protocol) server approach for email and calendar integration in favor of direct API integration. Instead of using domain-wide delegation and MCP servers, the system will use:

1. **Direct Google Calendar API** with service account accessing a single shared calendar
2. **Nodemailer with Gmail SMTP** using app password authentication

**Problem Statement:** The current Phase 2 implementation uses MCP servers with domain-wide delegation, which requires complex organizational setup and may not be suitable for all deployment scenarios. A simpler approach using direct API access and SMTP will be more straightforward to configure and maintain.

**Solution:** Replace MCP server integrations with:
- Direct Google Calendar API calls using service account credentials to manage events in a single shared calendar
- Nodemailer library with Gmail SMTP (using app password) to send emails from a dedicated Gmail account

---

## 2. Goals

1. **Simplify email integration** by using Nodemailer with Gmail SMTP instead of Gmail MCP server
2. **Simplify calendar integration** by using direct Google Calendar API with service account access to a shared calendar
3. **Remove dependency on domain-wide delegation** - no organizational setup required
4. **Maintain all existing functionality** - booking, rescheduling, cancellation emails and calendar events
5. **Keep error handling approach** - non-blocking operations with user-friendly error messages
6. **Use service account credentials** for calendar operations and Gmail app password for email operations

---

## 3. User Stories

### Email Confirmation
- **US-1:** As a user, I want to receive an email confirmation when I book an appointment so that I have a record with my booking code.
- **US-2:** As a user, I want to receive an email when I reschedule my appointment so that my records are updated.
- **US-3:** As a user, I want to receive a cancellation confirmation email so that I have proof of cancellation.
- **US-4:** As a user on a waitlist, I want to receive an email notification when a slot becomes available so that I know I can book.

### Calendar Management
- **US-5:** As a system administrator, I want all appointment events in a single shared calendar so that I can manage them centrally.
- **US-6:** As a system administrator, I want calendar events to be automatically created when bookings are confirmed.
- **US-7:** As a system administrator, I want calendar events to be updated when appointments are rescheduled.
- **US-8:** As a system administrator, I want calendar events to be removed when appointments are cancelled.

### Reliability
- **US-9:** As a user, I want my booking to be saved even if email/calendar operations fail so that I don't lose my appointment.
- **US-10:** As a user, I want to be notified in the chat if email/calendar operations fail so that I know what happened.

---

## 4. Functional Requirements

### 4.1 Email Integration (Nodemailer + Gmail SMTP)

| ID | Requirement |
|----|-------------|
| FR-1 | The system must use Nodemailer library for sending emails via SMTP |
| FR-2 | The system must use Gmail SMTP server (smtp.gmail.com) with port 587 (TLS) or 465 (SSL) |
| FR-3 | The system must authenticate using a Gmail account email and app password (not regular password) |
| FR-4 | The system must send emails from a single configured Gmail account (service account email or dedicated account) |
| FR-5 | The system must send HTML-formatted emails with basic formatting (no complex styling) |
| FR-6 | The system must include booking code, topic, date/time in all confirmation emails |
| FR-7 | The system must send booking confirmation emails immediately after successful booking creation |
| FR-8 | The system must send reschedule confirmation emails immediately after successful rescheduling |
| FR-9 | The system must send cancellation confirmation emails immediately after successful cancellation |
| FR-10 | The system must send waitlist notification emails when a slot becomes available and user is auto-booked |
| FR-11 | The system must retry failed email operations once before showing error to user |
| FR-12 | The system must store email delivery status in Supabase (`email_sent`, `email_sent_at` fields) |
| FR-13 | The system must display error messages in chat if email sending fails after retry |
| FR-14 | The system must use environment variables for Gmail SMTP configuration (email, app password) |

### 4.2 Calendar Integration (Direct Google Calendar API)

| ID | Requirement |
|----|-------------|
| FR-15 | The system must use direct Google Calendar API (googleapis library) with service account authentication |
| FR-16 | The system must access a single shared calendar (service account has access to this calendar) |
| FR-17 | The system must create calendar events in the shared calendar when booking is confirmed |
| FR-18 | Calendar events must include: title (topic name), date/time (IST timezone), duration (30 minutes), description (booking code, user email) |
| FR-19 | The system must store calendar event ID in Supabase `bookings` table (`calendar_event_id` field) |
| FR-20 | The system must update calendar events when appointments are rescheduled (delete old event, create new event) |
| FR-21 | The system must delete calendar events when appointments are cancelled |
| FR-22 | The system must retry failed calendar operations once before showing error to user |
| FR-23 | The system must display error messages in chat if calendar operations fail after retry |
| FR-24 | The system must handle cases where calendar event creation fails but booking succeeds (graceful degradation) |
| FR-25 | The system must use environment variables for calendar configuration (calendar ID, service account credentials) |
| FR-26 | Calendar events must be visible only to the service account (private calendar, not shared with users) |

### 4.3 Email Templates

| ID | Requirement |
|----|-------------|
| FR-27 | Booking confirmation email must include: booking code, topic, date, time, duration (30 min) |
| FR-28 | Reschedule confirmation email must include: booking code, original details, new details (what changed) |
| FR-29 | Cancellation confirmation email must include: booking code, topic, date, time that was cancelled |
| FR-30 | Waitlist notification email must include: booking code, topic, date, time, message that slot became available |
| FR-31 | All emails must use simple HTML formatting (headings, paragraphs, bold text for booking code) |
| FR-32 | All emails must include a clear subject line indicating the action (e.g., "Appointment Confirmed - KY-1234") |
| FR-33 | All emails must be sent from the configured Gmail account (from address) |

### 4.4 Service Account and Configuration

| ID | Requirement |
|----|-------------|
| FR-34 | The system must use Google Service Account JSON key file for calendar API authentication |
| FR-35 | The system must use Gmail app password (not regular password) for SMTP authentication |
| FR-36 | The system must load service account credentials from environment variable or file path |
| FR-37 | The system must load Gmail SMTP credentials (email, app password) from environment variables |
| FR-38 | The system must load calendar ID from environment variable |
| FR-39 | The system must validate all required environment variables at startup |
| FR-40 | The system must provide clear error messages if credentials are missing or invalid |

### 4.5 Error Handling and Reliability

| ID | Requirement |
|----|-------------|
| FR-41 | If email sending fails, the system must retry once automatically |
| FR-42 | If calendar event creation fails, the system must retry once automatically |
| FR-43 | After retry failure, the system must display error message in chat but booking operation must still succeed |
| FR-44 | The system must log all email/calendar operation failures for debugging |
| FR-45 | The system must not block booking completion if email/calendar operations fail |
| FR-46 | The system must handle SMTP authentication errors gracefully |
| FR-47 | The system must handle Google Calendar API authentication errors gracefully |

### 4.6 Data Source (Critical Requirement)

| ID | Requirement |
|----|-------------|
| FR-48 | **All email and calendar operations must use data from Supabase database only** (not from in-memory hashmap) |
| FR-49 | After successful Supabase insert/update, the system must query Supabase again to get complete booking record |
| FR-50 | Email templates must use booking data queried from Supabase (ensures source of truth) |
| FR-51 | Calendar events must use booking data queried from Supabase (ensures source of truth) |

---

## 5. Non-Goals (Out of Scope)

1. **Domain-wide delegation** - No organizational Google Workspace setup required
2. **MCP servers** - No MCP server integration for Gmail or Calendar
3. **User calendar access** - Events are not added to individual user calendars, only to shared calendar
4. **Calendar sharing with users** - The shared calendar is private to the service account
5. **Multiple Gmail accounts** - Only one Gmail account with app password is used for all emails
6. **Email templates customization** - Templates are fixed, no user customization
7. **Calendar event customization** - Events follow fixed format, no user customization
8. **Email/calendar operation queuing** - Operations are synchronous with retry, no background queue

---

## 6. Design Considerations

### 6.1 Email Service Architecture

- **Library:** Nodemailer (npm package: `nodemailer`)
- **SMTP Configuration:**
  - Host: `smtp.gmail.com`
  - Port: 587 (TLS) or 465 (SSL)
  - Secure: true (TLS/SSL)
  - Auth: Gmail email and app password
- **From Address:** Configured Gmail account email
- **To Address:** User email from booking record (Supabase)

### 6.2 Calendar Service Architecture

- **Library:** googleapis (already in use)
- **Authentication:** Service account JSON key file
- **Calendar:** Single shared calendar (calendar ID from environment variable)
- **Event Format:**
  - Title: Booking topic (e.g., "KYC/Onboarding")
  - Description: Booking code and user email
  - Start/End: Date/time in RFC3339 format (IST timezone)
  - Duration: 30 minutes

### 6.3 Environment Variables

Required environment variables:
- `GOOGLE_SERVICE_ACCOUNT_EMAIL` - Service account email
- `GOOGLE_SERVICE_ACCOUNT_KEY` - Path to JSON key file or base64 encoded JSON
- `GOOGLE_CALENDAR_ID` - ID of the shared calendar
- `GMAIL_USER` - Gmail account email for sending emails
- `GMAIL_APP_PASSWORD` - Gmail app password (not regular password)

---

## 7. Technical Considerations

### 7.1 Dependencies

- **Nodemailer:** Add `nodemailer` package to dependencies
- **Google APIs:** Continue using `googleapis` package (already installed)
- **Type Definitions:** Add `@types/nodemailer` for TypeScript support

### 7.2 Service Account Setup

1. Create Google Service Account in Google Cloud Console
2. Download JSON key file
3. Create a Google Calendar and share it with service account email (or create calendar as service account)
4. Grant service account "Make changes to events" permission on the calendar
5. Note the calendar ID (found in calendar settings)

### 7.3 Gmail App Password Setup

1. Create or use existing Gmail account
2. Enable 2-Step Verification on the Gmail account
3. Generate App Password in Google Account settings
4. Use app password (16 characters) for SMTP authentication

### 7.4 Migration from Current Implementation

- Replace `emailService.ts` implementation (remove Gmail API, use Nodemailer)
- Update `calendarService.ts` implementation (remove domain-wide delegation, use direct calendar access)
- Update `googleServiceAccount.ts` (remove domain-wide delegation logic, keep service account loading)
- Update API routes to use new services
- Update environment variables documentation

### 7.5 API Routes

Current API routes (`/api/booking/create`, `/api/booking/update`, `/api/booking/cancel`) will continue to work but will use the new email and calendar services internally.

---

## 8. Success Metrics

1. **Email Delivery Rate:** >95% of booking confirmations successfully sent
2. **Calendar Event Creation Rate:** >95% of bookings have calendar events created
3. **Error Rate:** <5% of operations require retry
4. **Configuration Simplicity:** Setup time reduced from organizational setup to simple credential configuration
5. **Reliability:** All booking operations complete successfully even if email/calendar fail

---

## 9. Open Questions

1. **Calendar Naming:** What should the shared calendar be named? (e.g., "VoiceBooker Appointments")
2. **Email From Name:** What display name should appear in the "From" field? (e.g., "VoiceBooker" or service account email)
3. **Calendar Event Visibility:** Should calendar events include user email in description for tracking, or keep minimal info?
4. **Error Notification:** Should failed email/calendar operations trigger any admin notifications, or just user-facing messages?

---

## 10. Implementation Notes

### Key Changes from Current Implementation

1. **Email Service:**
   - Remove: Gmail API with domain-wide delegation
   - Add: Nodemailer with Gmail SMTP
   - Change: Authentication method (app password instead of service account)

2. **Calendar Service:**
   - Remove: Domain-wide delegation and user calendar access
   - Change: Direct access to single shared calendar
   - Keep: Service account authentication (but simplified)

3. **Configuration:**
   - Remove: `GOOGLE_DOMAIN` environment variable
   - Add: `GOOGLE_CALENDAR_ID`, `GMAIL_USER`, `GMAIL_APP_PASSWORD` environment variables
   - Keep: `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_KEY`

4. **Code Structure:**
   - Update `emailService.ts` to use Nodemailer
   - Update `calendarService.ts` to use direct calendar access
   - Simplify `googleServiceAccount.ts` (remove delegation logic)
   - Keep API routes structure (no changes needed)

---

## 11. Testing Requirements

1. **Unit Tests:** Test email service with mocked Nodemailer
2. **Unit Tests:** Test calendar service with mocked Google Calendar API
3. **Integration Tests:** Test end-to-end booking flow with email and calendar
4. **Error Handling Tests:** Test retry logic and error messages
5. **Configuration Tests:** Test missing/invalid credentials handling

---

## 12. Documentation Requirements

1. **Setup Guide:** Instructions for creating service account, calendar, and Gmail app password
2. **Environment Variables:** Complete list of required variables with examples
3. **Troubleshooting Guide:** Common issues and solutions
4. **Migration Guide:** Steps to migrate from current MCP-based implementation

