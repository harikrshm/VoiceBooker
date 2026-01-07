# Product Requirements Document: VoiceBooker - Phase 2 MCP Integration

## 1. Introduction/Overview

Phase 2 of VoiceBooker adds automated confirmation workflows through MCP (Model Context Protocol) integrations with Gmail and Google Calendar. This phase enables the system to send confirmation emails and manage calendar events automatically when users book, reschedule, or cancel appointments.

**Problem Statement:** Users need automated email confirmations and calendar blocking to ensure they have records of their appointments and don't double-book themselves. Currently, Phase 1 only stores booking data in Supabase but doesn't trigger any external notifications or calendar management.

**Solution:** Integrate Gmail MCP server for sending emails via SMTP and Google Calendar MCP for creating/deleting calendar events. Use a single Google API service account with domain-wide delegation to manage emails and calendars for all users.

---

## 2. Goals

1. **Automate email confirmations** for booking, rescheduling, and cancellation actions
2. **Automate calendar event management** to block user calendars for appointments
3. **Send waitlist notifications** when slots become available
4. **Ensure reliable delivery** with retry logic and error handling
5. **Maintain booking integrity** even when email/calendar operations fail
6. **Use service account architecture** for scalable, centralized management

---

## 3. User Stories

### Email Confirmation
- **US-1:** As a user, I want to receive an email confirmation when I book an appointment so that I have a record with my booking code.
- **US-2:** As a user, I want to receive an email when I reschedule my appointment so that my records are updated.
- **US-3:** As a user, I want to receive a cancellation confirmation email so that I have proof of cancellation.
- **US-4:** As a user on a waitlist, I want to receive an email notification when a slot becomes available so that I know I can book.

### Calendar Management
- **US-5:** As a user, I want my calendar to be automatically blocked when I book an appointment so that I don't double-book myself.
- **US-6:** As a user, I want my calendar event to be updated when I reschedule so that my calendar stays accurate.
- **US-7:** As a user, I want my calendar event to be removed when I cancel so that my calendar is freed up.

### Reliability
- **US-8:** As a user, I want my booking to be saved even if email/calendar operations fail so that I don't lose my appointment.
- **US-9:** As a user, I want to be notified in the chat if email/calendar operations fail so that I know what happened.

---

## 4. Functional Requirements

### 4.1 Gmail MCP Integration

| ID | Requirement |
|----|-------------|
| FR-1 | The system must integrate with Gmail MCP server for sending emails via SMTP |
| FR-2 | The system must use a single Google API service account with domain-wide delegation |
| FR-3 | The system must send emails using the service account to impersonate/delegate to user email addresses |
| FR-4 | The system must send HTML-formatted emails with basic formatting (no complex styling) |
| FR-5 | The system must include booking code, topic, date/time in all confirmation emails |
| FR-6 | The system must send booking confirmation emails immediately after successful booking creation |
| FR-7 | The system must send reschedule confirmation emails immediately after successful rescheduling |
| FR-8 | The system must send cancellation confirmation emails immediately after successful cancellation |
| FR-9 | The system must send waitlist notification emails when a slot becomes available and user is auto-booked |
| FR-10 | The system must retry failed email operations once before showing error to user |
| FR-11 | The system must store email delivery status in Supabase (optional: add `email_sent` boolean field) |
| FR-12 | The system must display error messages in chat if email sending fails after retry |

### 4.2 Google Calendar MCP Integration

| ID | Requirement |
|----|-------------|
| FR-13 | The system must integrate with Google Calendar MCP server for calendar event management |
| FR-14 | The system must use the same service account for calendar operations as email operations |
| FR-15 | The system must create calendar events in the user's Google Calendar when booking is confirmed |
| FR-16 | Calendar events must include: title (topic name), date/time, duration (30 minutes), description (booking code) |
| FR-17 | The system must store calendar event ID in Supabase `bookings` table (`calendar_event_id` field) |
| FR-18 | The system must update calendar events when appointments are rescheduled (delete old, create new) |
| FR-19 | The system must delete calendar events when appointments are cancelled |
| FR-20 | The system must retry failed calendar operations once before showing error to user |
| FR-21 | The system must display error messages in chat if calendar operations fail after retry |
| FR-22 | The system must handle cases where calendar event creation fails but booking succeeds (graceful degradation) |

### 4.3 Email Templates

| ID | Requirement |
|----|-------------|
| FR-23 | Booking confirmation email must include: booking code, topic, date, time, duration (30 min) |
| FR-24 | Reschedule confirmation email must include: booking code, original details, new details (what changed) |
| FR-25 | Cancellation confirmation email must include: booking code, topic, date, time that was cancelled |
| FR-26 | Waitlist notification email must include: booking code, topic, date, time, message that slot became available |
| FR-27 | All emails must use simple HTML formatting (headings, paragraphs, bold text for booking code) |
| FR-28 | All emails must include a clear subject line indicating the action (e.g., "Appointment Confirmed - KY-1234") |
| FR-29 | All emails must be sent from a consistent "from" address (service account email or configured sender) |

### 4.4 Error Handling and Reliability

| ID | Requirement |
|----|-------------|
| FR-30 | If email sending fails, the system must retry once automatically |
| FR-31 | If calendar event creation fails, the system must retry once automatically |
| FR-32 | After retry failure, the system must display error message in chat but booking operation must still succeed |
| FR-33 | The system must log all email/calendar operation failures for debugging |
| FR-34 | The system must not block booking completion if email/calendar operations fail |
| FR-35 | The system must handle service account authentication errors gracefully |

### 4.5 Service Account Configuration

| ID | Requirement |
|----|-------------|
| FR-36 | The system must support configuration of Google service account credentials via environment variables |
| FR-37 | The system must support domain-wide delegation setup for service account |
| FR-38 | The system must validate service account credentials on application startup |
| FR-39 | The system must handle service account token refresh automatically |
| FR-40 | The system must support impersonation of user email addresses for sending emails |

---

## 5. Non-Goals (Out of Scope)

1. **Email template customization** - No user-configurable email templates in Phase 2
2. **Calendar reminder settings** - No custom reminder notifications (uses Google Calendar defaults)
3. **Multiple calendar support** - Only primary Google Calendar, no secondary calendars
4. **Email read receipts** - No tracking of email delivery/read status beyond basic send confirmation
5. **Calendar event editing** - Users cannot edit calendar events directly; must reschedule through agent
6. **OAuth for individual users** - No per-user Google account connections; uses service account only
7. **Email attachments** - No PDF confirmations or attachments in Phase 2
8. **Calendar event attendees** - No adding advisor or other attendees to calendar events
9. **Email scheduling** - All emails sent immediately, no scheduled/delayed sending
10. **Multiple email providers** - Gmail only, no Outlook/other email providers
11. **Calendar sync from external sources** - No importing existing calendar events

---

## 6. Design Considerations

### 6.1 Email Template Structure

**Booking Confirmation Email:**
```
Subject: Appointment Confirmed - [BOOKING_CODE]

Dear [USER],

Your appointment has been confirmed!

Booking Code: [BOOKING_CODE]
Topic: [TOPIC]
Date: [DATE]
Time: [TIME]
Duration: 30 minutes

Please keep this booking code for your records.

Thank you for using VoiceBooker.
```

**Reschedule Confirmation Email:**
```
Subject: Appointment Rescheduled - [BOOKING_CODE]

Dear [USER],

Your appointment has been rescheduled.

Booking Code: [BOOKING_CODE]

Previous Details:
- Topic: [OLD_TOPIC]
- Date: [OLD_DATE]
- Time: [OLD_TIME]

New Details:
- Topic: [NEW_TOPIC]
- Date: [NEW_DATE]
- Time: [NEW_TIME]

Thank you for using VoiceBooker.
```

**Cancellation Confirmation Email:**
```
Subject: Appointment Cancelled - [BOOKING_CODE]

Dear [USER],

Your appointment has been cancelled.

Booking Code: [BOOKING_CODE]
Topic: [TOPIC]
Date: [DATE]
Time: [TIME]

If you need to book a new appointment, please contact us again.

Thank you for using VoiceBooker.
```

**Waitlist Notification Email:**
```
Subject: Slot Available - Your Waitlist Request

Dear [USER],

A slot has become available for your waitlist request!

We have automatically booked the following appointment for you:

Booking Code: [BOOKING_CODE]
Topic: [TOPIC]
Date: [DATE]
Time: [TIME]
Duration: 30 minutes

Please keep this booking code for your records.

Thank you for using VoiceBooker.
```

### 6.2 Calendar Event Structure

- **Title:** `[Topic] - VoiceBooker Appointment`
- **Date/Time:** Booking date and time in IST
- **Duration:** 30 minutes
- **Description:** `Booking Code: [BOOKING_CODE]\n\nTopic: [TOPIC]\n\nBooked via VoiceBooker`
- **Location:** (Optional) "Virtual/Phone Consultation" or left empty

### 6.3 Error Messages

**Email Failure:**
- Chat message: "Your appointment has been confirmed, but I encountered an issue sending the confirmation email. Your booking code is [CODE]. Please save this code for your records."

**Calendar Failure:**
- Chat message: "Your appointment has been confirmed, but I encountered an issue adding it to your calendar. Please manually add this appointment to your calendar: [DATE] at [TIME]."

**Both Failures:**
- Chat message: "Your appointment has been confirmed with booking code [CODE], but I encountered issues with email and calendar. Please save your booking code: [CODE]."

---

## 7. Technical Considerations

### 7.1 MCP Server Integration

**Gmail MCP Server:**
- Use Gmail MCP server for SMTP email sending
- Configure SMTP settings via service account credentials
- Support for HTML email content
- Handle SMTP authentication via service account

**Google Calendar MCP Server:**
- Use Google Calendar MCP server for calendar operations
- Support for creating, updating, and deleting calendar events
- Handle calendar API authentication via service account
- Support domain-wide delegation for user calendar access

### 7.2 Service Account Setup

**Required Configuration:**
- Google Cloud Project with Gmail API and Calendar API enabled
- Service account with domain-wide delegation enabled
- Service account JSON key file (stored securely, not in code)
- Domain-wide delegation scopes:
  - `https://www.googleapis.com/auth/gmail.send`
  - `https://www.googleapis.com/auth/calendar.events`

**Environment Variables:**
- `GOOGLE_SERVICE_ACCOUNT_EMAIL` - Service account email address
- `GOOGLE_SERVICE_ACCOUNT_KEY` - Path to service account JSON key file (or base64 encoded)
- `GOOGLE_DOMAIN` - Domain for domain-wide delegation (optional, if needed)

### 7.3 Integration Points

**Booking Service Integration:**
- Modify `BookingService.createBooking()` to trigger email and calendar after Supabase insert
- Modify `BookingService.updateBooking()` to trigger email and calendar update after Supabase update
- Modify `BookingService.cancelBooking()` to trigger email and calendar deletion after Supabase update

**Waitlist Service Integration:**
- Modify `WaitlistService.processWaitlistOnCancellation()` to send email when auto-booking from waitlist

**Error Handling:**
- Wrap email/calendar operations in try-catch blocks
- Implement retry logic (single retry with exponential backoff or immediate retry)
- Log errors but don't throw exceptions that would block booking operations

### 7.4 Database Schema Updates

**Optional Enhancements:**
- Add `email_sent` (BOOLEAN) field to `bookings` table to track email delivery
- Add `calendar_event_id` (VARCHAR) field already exists in schema
- Add `email_sent_at` (TIMESTAMPTZ) for tracking when email was sent
- Add `calendar_created_at` (TIMESTAMPTZ) for tracking when calendar event was created

### 7.5 Implementation Files

**New Files:**
- `src/services/emailService.ts` - Gmail MCP integration for sending emails
- `src/services/calendarService.ts` - Google Calendar MCP integration for calendar events
- `src/templates/emailTemplates.ts` - Email template generation functions
- `src/lib/googleServiceAccount.ts` - Service account authentication and setup

**Modified Files:**
- `src/services/bookingService.ts` - Add email/calendar triggers
- `src/services/waitlistService.ts` - Add email trigger for waitlist auto-booking
- `src/components/Chat/ChatContainer.tsx` - Display error messages for email/calendar failures

### 7.6 Dependencies

**Required Packages:**
- MCP SDK/client libraries for Gmail and Google Calendar
- Google API client libraries (if MCP servers use them)
- HTML email template rendering (if needed)

**Configuration:**
- MCP server endpoints/configuration
- Service account credentials management
- Environment variable setup

---

## 8. Success Metrics

| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| Email Delivery Rate | >95% successful delivery on first attempt | Track `email_sent` status in database |
| Email Delivery Rate (with retry) | >99% successful delivery after retry | Track retry success rate |
| Calendar Event Creation Rate | >95% successful creation on first attempt | Track `calendar_event_id` presence in database |
| Calendar Event Creation Rate (with retry) | >99% successful creation after retry | Track retry success rate |
| Booking Completion Rate | >95% bookings complete even if email/calendar fails | Track booking success vs email/calendar success |
| Error Message Display Rate | 100% of failures show error message in chat | Manual testing and logging |
| Service Account Uptime | >99.9% authentication success | Monitor authentication errors |

---

## 9. Open Questions

1. **MCP Server Availability:** Are Gmail and Google Calendar MCP servers already available, or do they need to be set up/configured?
2. **Service Account Domain:** What domain will be used for domain-wide delegation? Is this a company/organization domain?
3. **Email "From" Address:** Should emails appear to come from the service account email, or can we configure a "from" address like "noreply@voicebooker.com"?
4. **Calendar Event Visibility:** Should calendar events be created as "busy" blocks or with specific visibility settings?
5. **Retry Timing:** Should retry happen immediately or after a short delay (e.g., 2-5 seconds)?
6. **Logging:** Should email/calendar operation logs be stored in a separate table or just in application logs?
7. **Testing:** How should we test email/calendar operations in development? Use test service account or mock MCP servers?

---

## Document Info

- **Version:** 1.0
- **Created:** January 15, 2026
- **Feature Name:** VoiceBooker - Phase 2 MCP Integration
- **Phase:** 2 of 4 (Conversation Engine → **MCP Integration** → Voice Integration → Deployment)
- **Dependencies:** Phase 1 (Conversation Engine) must be completed
- **Related Documents:** `prd-voice-booking-agent.md` (main PRD), `tasks-phase1-conversation-engine.md` (Phase 1 tasks)

