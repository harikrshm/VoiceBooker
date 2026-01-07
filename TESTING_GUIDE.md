# Testing Guide: Email and Calendar Functionality

## Prerequisites

Before testing, ensure you have the following environment variables set in `.env.local`:

### Required Environment Variables

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key

# Groq API
GROQ_API_KEY=your_groq_api_key

# Google Service Account (for Calendar API)
GOOGLE_SERVICE_ACCOUNT_EMAIL=mcp-service@voicebooker.iam.gserviceaccount.com
GOOGLE_SERVICE_ACCOUNT_KEY=keys/your-service-account-key.json
# OR base64 encoded JSON string:
# GOOGLE_SERVICE_ACCOUNT_KEY=eyJ0eXBlIjoic2VydmljZV9hY2NvdW50Ii...

# Google Calendar (Shared Calendar ID)
# Get this from Google Calendar settings after creating/sharing a calendar with service account
GOOGLE_CALENDAR_ID=your-calendar-id@group.calendar.google.com

# Gmail SMTP (for sending emails via Nodemailer)
GMAIL_USER=your-gmail-account@gmail.com
GMAIL_APP_PASSWORD=your-16-character-app-password
# Note: Use Gmail App Password, not regular password. Enable 2-Step Verification first.
```

### Service Account Setup

1. **Service Account JSON Key**: Place your Google Service Account JSON key file in the `keys/` directory or provide the path in `GOOGLE_SERVICE_ACCOUNT_KEY`
2. **Calendar Sharing**: Create a Google Calendar and share it with your service account email, granting "Make changes to events" permission
3. **Calendar ID**: Get the calendar ID from Google Calendar settings (usually in format: `calendar-id@group.calendar.google.com`)

### Gmail App Password Setup

1. **Enable 2-Step Verification**: Go to your Google Account settings and enable 2-Step Verification
2. **Generate App Password**: 
   - Go to Google Account → Security → 2-Step Verification → App passwords
   - Select "Mail" and "Other (Custom name)" → Enter "VoiceBooker"
   - Copy the 16-character app password
3. **Set Environment Variables**: Add `GMAIL_USER` (your Gmail address) and `GMAIL_APP_PASSWORD` (the 16-character password) to `.env.local`

## Email Configuration

### Sender Email Address
- **From**: The email address configured in `GMAIL_USER` environment variable
- This is the Gmail account that will send all booking confirmation emails
- Example: If `GMAIL_USER=bookings@example.com`, all emails will be sent from `bookings@example.com`

### Recipient Email Address
- **To**: The email address provided by the user during booking (`booking.user_email`)
- This is extracted from the Supabase booking record
- Example: If a user provides `user@example.com` during booking, the confirmation email will be sent to `user@example.com`

## Calendar Configuration

### Calendar Events Location
- **Calendar**: Events are created in the shared calendar specified by `GOOGLE_CALENDAR_ID`
- **Visibility**: Events are visible only to the service account (private calendar, not shared with users)
- **Event Details**: Each event includes:
  - Title: Booking topic (e.g., "KYC/Onboarding")
  - Description: Booking code and user email
  - Date/Time: Appointment date and time in IST timezone
  - Duration: 30 minutes

## Testing Checklist

### 1. Booking Flow (Email + Calendar)

**Steps:**
1. Open the application in your browser (usually `http://localhost:3000`)
2. Start a conversation
3. Select "Book an appointment"
4. Choose a topic (e.g., "KYC/Onboarding")
5. Provide a date and time (e.g., "tomorrow at 2 PM")
6. Confirm the details
7. Provide your email address

**Expected Results:**
- ✅ Booking is created successfully
- ✅ Success message: "Wonderful! Your appointment is confirmed. Your booking code is [CODE]. I've sent a confirmation email and added it to your calendar."
- ✅ Email is sent **from** `GMAIL_USER` **to** the user's provided email address
- ✅ Calendar event is created in the shared calendar (specified by `GOOGLE_CALENDAR_ID`)
- ✅ Email contains booking code, topic, date, and time
- ✅ Calendar event title matches the booking topic

**What to Verify:**
- Check your email inbox (the address you provided during booking)
- Check the shared Google Calendar for the new event
- Verify the email "From" address matches `GMAIL_USER`
- Verify the email "To" address matches the email you provided

### 2. Reschedule Flow (Email + Calendar)

**Steps:**
1. Start a conversation
2. Select "Reschedule an appointment"
3. Provide your booking code
4. Provide new date and time
5. Confirm the changes

**Expected Results:**
- ✅ Booking is updated successfully
- ✅ Success message indicates rescheduling confirmation
- ✅ Email is sent **from** `GMAIL_USER` **to** the user's email (from booking record)
- ✅ Old calendar event is deleted from shared calendar
- ✅ New calendar event is created with updated date/time
- ✅ Email contains both old and new appointment details

**What to Verify:**
- Check email for reschedule confirmation
- Check shared calendar: old event removed, new event created
- Verify email addresses (from/to) are correct

### 3. Cancellation Flow (Email + Calendar)

**Steps:**
1. Start a conversation
2. Select "Cancel an appointment"
3. Provide your booking code
4. Confirm cancellation

**Expected Results:**
- ✅ Booking is cancelled successfully
- ✅ Success message indicates cancellation confirmation
- ✅ Email is sent **from** `GMAIL_USER` **to** the user's email (from booking record)
- ✅ Calendar event is deleted from shared calendar
- ✅ Email contains cancellation details (booking code, topic, date, time)

**What to Verify:**
- Check email for cancellation confirmation
- Check shared calendar: event should be removed
- Verify email addresses (from/to) are correct

### 4. Error Handling

**Test Scenarios:**

#### 4.1 Email Failure (Invalid Gmail Credentials)
- Set invalid `GMAIL_APP_PASSWORD` in `.env.local`
- Attempt to create a booking
- **Expected**: Booking succeeds, but email fails with error message in chat

#### 4.2 Calendar Failure (Invalid Calendar ID)
- Set invalid `GOOGLE_CALENDAR_ID` in `.env.local`
- Attempt to create a booking
- **Expected**: Booking succeeds, but calendar event creation fails with error message in chat

#### 4.3 Both Email and Calendar Fail
- Set invalid credentials for both
- Attempt to create a booking
- **Expected**: Booking succeeds, but both operations fail with error messages in chat

**What to Verify:**
- Booking operations complete successfully even when email/calendar fail
- Error messages are user-friendly and displayed in chat
- No exceptions are thrown that would crash the application

### 5. Waitlist Notification

**Steps:**
1. Book a slot that's already taken (or manually create a waitlist entry)
2. Cancel the existing booking for that slot
3. Waitlist entry should be auto-booked

**Expected Results:**
- ✅ Waitlist entry is automatically converted to a booking
- ✅ Email is sent **from** `GMAIL_USER` **to** the waitlist user's email
- ✅ Calendar event is created in shared calendar
- ✅ Email contains notification that slot became available

**What to Verify:**
- Check waitlist user's email for notification
- Check shared calendar for new event
- Verify email addresses (from/to) are correct

## Troubleshooting

### Email Not Sending

**Symptoms:**
- Booking succeeds but no email received
- Error message in chat about email failure

**Possible Causes:**
1. **Invalid Gmail App Password**: 
   - Verify 2-Step Verification is enabled
   - Regenerate app password and update `GMAIL_APP_PASSWORD`
2. **Gmail Account Security**:
   - Check if "Less secure app access" is enabled (not needed with app password)
   - Verify the Gmail account is not locked
3. **SMTP Configuration**:
   - Verify `GMAIL_USER` is correct
   - Check that app password is 16 characters (no spaces)

**Debug Steps:**
- Check server logs for SMTP errors
- Verify environment variables are loaded correctly
- Test SMTP connection manually using a simple Node.js script

### Calendar Events Not Creating

**Symptoms:**
- Booking succeeds but no calendar event
- Error message in chat about calendar failure

**Possible Causes:**
1. **Invalid Calendar ID**:
   - Verify `GOOGLE_CALENDAR_ID` is correct
   - Calendar ID format: `calendar-id@group.calendar.google.com`
2. **Service Account Permissions**:
   - Verify service account has "Make changes to events" permission on the calendar
   - Re-share the calendar with service account email
3. **Service Account Credentials**:
   - Verify `GOOGLE_SERVICE_ACCOUNT_KEY` path is correct
   - Check that JSON key file is valid

**Debug Steps:**
- Check server logs for Calendar API errors
- Verify service account can access the calendar using Google Calendar API directly
- Test calendar access with a simple Node.js script

### Both Email and Calendar Fail

**Symptoms:**
- Booking succeeds but both email and calendar operations fail
- Multiple error messages in chat

**Possible Causes:**
- Environment variables not loaded correctly
- Network connectivity issues
- Google API quota exceeded

**Debug Steps:**
- Verify all environment variables in `.env.local`
- Check network connectivity
- Review Google Cloud Console for API quotas

## Quick Test Commands

### Verify Environment Variables
```bash
# Check if all required variables are set
node -e "require('dotenv').config({ path: '.env.local' }); console.log('GMAIL_USER:', process.env.GMAIL_USER ? 'Set' : 'Missing'); console.log('GMAIL_APP_PASSWORD:', process.env.GMAIL_APP_PASSWORD ? 'Set' : 'Missing'); console.log('GOOGLE_CALENDAR_ID:', process.env.GOOGLE_CALENDAR_ID ? 'Set' : 'Missing');"
```

### Test Email Service Directly
```bash
# Run email service unit tests
npm test -- --testPathPatterns="emailService"
```

### Test Calendar Service Directly
```bash
# Run calendar service unit tests
npm test -- --testPathPatterns="calendarService"
```

## Success Criteria

All tests pass when:
- ✅ Booking, reschedule, and cancellation flows work correctly
- ✅ Emails are sent from `GMAIL_USER` to user's email address
- ✅ Calendar events are created/updated/deleted in shared calendar
- ✅ Error handling works gracefully (booking succeeds even if email/calendar fail)
- ✅ Error messages are user-friendly and informative
- ✅ All unit tests pass
