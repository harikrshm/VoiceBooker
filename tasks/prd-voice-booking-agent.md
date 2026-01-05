# Product Requirements Document: VoiceBooker - Voice Booking Agent

## 1. Introduction/Overview

VoiceBooker is a real-time voice agent designed to help users book, reschedule, and cancel appointments with advisors. The system provides a natural conversational interface that guides users through the appointment management process, handling slot availability, waitlist management, and post-booking confirmations.

**Problem Statement:** Users need an efficient, conversational way to manage their advisor appointments without navigating complex web interfaces or waiting on hold for customer support.

**Solution:** A voice-enabled agent that understands natural language, manages appointment scheduling through conversation, and handles all confirmation workflows automatically.

---

## 2. Goals

1. **Enable seamless appointment booking** through natural conversation with real-time slot availability checking
2. **Provide appointment management** capabilities including rescheduling and cancellation
3. **Automate confirmation workflows** including email notifications and calendar integrations
4. **Ensure data integrity** with proper database management and booking code generation
5. **Maintain user safety** through guardrails preventing investment advice and PII exposure
6. **Deliver a phased rollout** starting with text-based testing before voice integration

---

## 3. User Stories

### Booking Flow
- **US-1:** As a user, I want to book a new appointment by specifying a topic and preferred date/time so that I can consult with an advisor.
- **US-2:** As a user, I want to see alternate time slots when my preferred slot is unavailable so that I can still book an appointment.
- **US-3:** As a user, I want to join a waitlist for my preferred slot if no alternates work for me so that I can be notified if it becomes available.
- **US-4:** As a user, I want to receive an email confirmation with my booking code so that I have a record of my appointment.
- **US-5:** As a user, I want my calendar to be automatically blocked with the appointment details so that I don't double-book myself.

### Rescheduling Flow
- **US-6:** As a user, I want to reschedule my appointment by providing my booking code so that I can change the date/time or topic.
- **US-7:** As a user, I want the system to confirm my existing booking details before making changes so that I know I'm modifying the correct appointment.
- **US-8:** As a user, I want to receive updated confirmation when I reschedule so that my records are current.

### Cancellation Flow
- **US-9:** As a user, I want to cancel my appointment by providing my booking code so that I can free up the slot.
- **US-10:** As a user, I want the system to confirm my booking details before cancellation so that I don't accidentally cancel the wrong appointment.
- **US-11:** As a user, I want to receive a cancellation confirmation email so that I have a record of the cancellation.
- **US-12:** As a user, I want my calendar invite to be automatically removed when I cancel so that my calendar stays accurate.

---

## 4. Functional Requirements

### 4.1 Core Conversation Engine

| ID | Requirement |
|----|-------------|
| FR-1 | The system must support three primary intents: Book Appointment, Reschedule Appointment, Cancel Appointment |
| FR-2 | The system must implement a finite-state or frame-based dialog manager to handle conversation flows |
| FR-3 | The system must classify user topic selection into one of five categories: KYC/Onboarding, SIP/Mandates, Statements/Tax Docs, Withdrawals & Timelines, Account Changes/Nominee |
| FR-4 | The system must parse date/time inputs and convert them to IST timezone |
| FR-5 | LLM output must be natural language suitable for text-to-speech conversion (no emojis, special characters, or complex formatting) |
| FR-6 | The system must use Groq LLM for conversation management |

### 4.2 Booking Functionality

| ID | Requirement |
|----|-------------|
| FR-7 | The system must collect two inputs for new bookings: topic selection and preferred date/time |
| FR-8 | The system must check Supabase database for slot availability before confirming booking |
| FR-9 | Appointment slots are 30 minutes in duration |
| FR-10 | Booking hours are 9 AM - 6 PM IST, Monday through Friday only |
| FR-11 | Users can book appointments 1-30 days in advance, including same-day bookings |
| FR-12 | When preferred slot is unavailable, the system must offer 2 alternate available time slots, prioritizing slots closest to the user's preferred time |
| FR-13 | If user declines alternates, the system must offer waitlist option for the preferred slot |
| FR-14 | Upon successful booking, the system must generate a booking code in format "XX-YYYY" where XX is a topic-based two-letter prefix (KY=KYC/Onboarding, SI=SIP/Mandates, ST=Statements/Tax Docs, WI=Withdrawals & Timelines, AC=Account Changes/Nominee) and YYYY is a 4-digit number |
| FR-15 | The system must assign any available advisor from the single advisor pool (no user selection of specific advisor) |

### 4.3 Rescheduling Functionality

| ID | Requirement |
|----|-------------|
| FR-16 | The system must accept booking code as input for rescheduling |
| FR-17 | The system must retrieve and display existing booking details for user confirmation |
| FR-18 | The system must support two types of reschedule: change topic only, or change date/time |
| FR-19 | Topic-only changes must update the backend without additional availability checks |
| FR-20 | Date/time changes must follow the same availability/waitlist flow as new bookings |
| FR-21 | Rescheduled bookings retain the original booking code |

### 4.4 Cancellation Functionality

| ID | Requirement |
|----|-------------|
| FR-22 | The system must accept booking code as input for cancellation |
| FR-23 | The system must retrieve and display booking details (topic, date/time) for user confirmation |
| FR-24 | The system must require explicit final confirmation before cancellation |
| FR-25 | Upon cancellation, the system must delete the booking record from Supabase |
| FR-26 | Upon cancellation, the system must trigger the cancellation workflow |

### 4.5 Post-Confirmation Workflows

| ID | Requirement |
|----|-------------|
| FR-27 | The system must collect user email address for confirmation delivery |
| FR-28 | The system must send HTML-formatted confirmation emails via Twilio SendGrid MCP integration |
| FR-29 | The system must create calendar events via Cal.com MCP integration |
| FR-30 | The system must store booking records in Supabase with: topic, date, time, booking code, user email |
| FR-31 | For cancellations, the system must delete calendar invites via Cal.com MCP integration |
| FR-32 | For cancellations, the system must send cancellation emails via Twilio SendGrid MCP integration |
| FR-33 | If email or calendar operations fail, the system must display an error message in the chat |

### 4.6 Waitlist Functionality

| ID | Requirement |
|----|-------------|
| FR-34 | The system must maintain a waitlist for each fully-booked time slot |
| FR-35 | When a slot becomes available (cancellation/reschedule), the system must automatically book the first person on the waitlist |
| FR-36 | Automatically waitlist-booked users must receive email confirmation of their booking |
| FR-37 | Waitlist entries must expire after 24 hours if no slot becomes available |

### 4.7 Guardrails & Safety

| ID | Requirement |
|----|-------------|
| FR-38 | All date/time operations must be in IST (Indian Standard Time) |
| FR-39 | The system must never generate or provide investment advice |
| FR-40 | The system must implement PII detection using regex/heuristic patterns |
| FR-41 | The system must not ask for or output PII except for user email (required for confirmation) |
| FR-42 | The system must reject or redact detected PII in conversations |
| FR-43 | The system must timeout after 5 seconds of no user response and prompt the user again |

### 4.8 Voice Integration (Phase 3)

| ID | Requirement |
|----|-------------|
| FR-44 | The system must integrate Groq Speech-to-Text for user voice input |
| FR-45 | The system must integrate Groq Text-to-Speech for agent voice output |
| FR-46 | The system must maintain a voice logger that stores all inputs in txt files |
| FR-47 | The voice flow must be: User Speech → STT → Conversation Engine → TTS → Audio Output |
| FR-48 | The system is voice-only with no text input fallback |

### 4.9 User Interface (Phase 1 Testing Only)

| ID | Requirement |
|----|-------------|
| FR-49 | Phase 1 must include a basic text UI for testing the conversation engine |
| FR-50 | The UI must display conversation history |
| FR-51 | The UI must allow text input for user messages (Phase 1 testing only) |

---

## 5. Non-Goals (Out of Scope)

1. **User authentication/login system** - Users remain anonymous until email collection
2. **Advisor selection** - Users cannot choose specific advisors; system assigns from pool
3. **Multiple language support** - English only for initial release
4. **Payment processing** - No payment integration for appointments
5. **Appointment reminders** - No reminder notifications before appointments
6. **Video/audio call integration** - Only booking management, not the actual consultation
7. **Mobile app** - Web-based interface only
8. **Admin dashboard** - No administrative interface for managing advisors/slots
9. **Analytics/reporting** - No built-in analytics dashboard
10. **Rate limiting** - No limits on booking frequency per user

---

## 6. Design Considerations

### 6.1 Conversation Flow Diagrams

**New Booking Flow:**
```
Start → Greeting → Ask Topic → Capture Topic → Ask Date/Time → Capture Date/Time 
→ Check Availability 
    → If Available: Generate Booking Code → Ask Email → Trigger Confirmation → End
    → If Unavailable: Offer Alternates 
        → If User Accepts Alternate: Generate Booking Code → Ask Email → Trigger Confirmation → End
        → If User Declines: Offer Waitlist 
            → If User Accepts: Add to Waitlist → End
            → If User Declines: End
```

**Reschedule Flow:**
```
Start → Ask Booking Code → Retrieve Booking → Confirm Details with User
→ Ask Change Type (Topic or Date/Time)
    → If Topic Change: Update Backend → Send Confirmation Email → End
    → If Date/Time Change: Ask New Date/Time → Check Availability → [Same as New Booking availability flow]
```

**Cancellation Flow:**
```
Start → Ask Booking Code → Retrieve Booking → Display Details → Ask Final Confirmation
    → If Confirmed: Delete Booking → Delete Calendar → Send Cancellation Email → End
    → If Not Confirmed: End
```

### 6.2 UI Requirements (Phase 1)
- Clean, minimal chat interface
- Message bubbles distinguishing user and agent
- Timestamp on messages
- Clear visual indication of booking code when generated

### 6.3 Email Templates
- **Booking Confirmation:** HTML template with booking code, topic, date/time, advisor info
- **Reschedule Confirmation:** HTML template noting the change made
- **Cancellation Confirmation:** HTML template confirming cancellation

---

## 7. Technical Considerations

### 7.1 Tech Stack

| Component | Technology |
|-----------|------------|
| Backend Database | Supabase |
| Frontend/Backend Code | Node.js / React.js |
| LLM Provider | Groq |
| Speech-to-Text | Groq STT |
| Text-to-Speech | Groq TTS |
| Email Service | Twilio SendGrid (via MCP) |
| Calendar Service | Cal.com (via MCP) |
| Deployment | Vercel |

### 7.2 Database Schema (Supabase)

**bookings table:**
- `id` (UUID, primary key)
- `booking_code` (VARCHAR, unique) - Format: XX-YYYY
- `topic` (VARCHAR) - One of 5 categories
- `date` (DATE)
- `time` (TIME)
- `user_email` (VARCHAR)
- `advisor_id` (UUID, nullable)
- `calendar_event_id` (VARCHAR) - Cal.com event reference
- `status` (VARCHAR) - active, cancelled
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

**waitlist table:**
- `id` (UUID, primary key)
- `date` (DATE)
- `time` (TIME)
- `user_email` (VARCHAR)
- `topic` (VARCHAR)
- `position` (INTEGER)
- `created_at` (TIMESTAMP)

### 7.3 Phase Implementation Order

1. **Phase 1 - Conversation Engine:** Text-based dialog manager, Groq LLM integration, Supabase database integration (slot availability checking, booking CRUD, waitlist management), guardrails, basic test UI
2. **Phase 2 - Confirmation Triggers:** MCP integrations only (Twilio SendGrid for emails, Cal.com for calendar events)
3. **Phase 3 - Voice Integration:** Groq STT/TTS integration, voice logging
4. **Phase 4 - Deployment:** Vercel deployment, production testing

**Phase 1 Supabase Operations:**
- Check slot availability by date/time
- Create new booking records
- Retrieve booking details by booking code
- Update booking records (reschedule)
- Delete booking records (cancel)
- Manage waitlist entries (add, remove, expire)
- Generate unique booking codes

**Phase 2 MCP Operations (deferred):**
- Send confirmation/cancellation emails via SendGrid
- Create/delete calendar events via Cal.com

### 7.4 MCP Integrations Required
- **Twilio SendGrid MCP:** For sending confirmation and cancellation emails
- **Cal.com MCP:** For creating and deleting calendar events

### 7.5 API Considerations
- Groq API for LLM conversations
- Groq API for STT/TTS (Phase 3)
- Supabase client for database operations
- MCP protocol for email and calendar integrations

---

## 8. Success Metrics

| Metric | Target | Measurement Method |
|--------|--------|-------------------|
| Booking Completion Rate | >80% of started conversations result in successful booking | Conversation logs analysis |
| Intent Recognition Accuracy | >95% correct intent classification | Manual review of conversation samples |
| Date/Time Parsing Accuracy | >98% correct IST conversion | Automated testing |
| Guardrail Effectiveness | 0 instances of investment advice or PII leakage | Automated monitoring + manual audit |
| Email Delivery Rate | >99% successful delivery | SendGrid delivery reports |
| Calendar Creation Success | >99% successful calendar events | Cal.com API response tracking |
| Voice Recognition Accuracy (Phase 3) | >90% word accuracy | STT output vs manual transcription |
| End-to-End Latency | <3 seconds for text responses, <5 seconds for voice | Performance monitoring |

---

## 9. Clarified Decisions

| # | Question | Decision |
|---|----------|----------|
| 1 | **Booking Code Prefix Logic** | Topic-based prefix. KYC/Onboarding → KY, SIP/Mandates → SI, Statements/Tax Docs → ST, Withdrawals & Timelines → WI, Account Changes/Nominee → AC |
| 2 | **Waitlist Expiry** | Yes, waitlist entries expire after 24 hours if no slot becomes available |
| 3 | **Concurrent Booking Handling** | Not applicable for MVP - will be handled in future iterations |
| 4 | **Calendar Provider** | User's personal calendar (Google/Outlook via Cal.com) |
| 5 | **Advisor Availability** | Assume all advisors are available during business hours (9 AM - 6 PM IST, Mon-Fri) |
| 6 | **Error Handling** | Display error message in chat if email/calendar operations fail |
| 7 | **Conversation Timeout** | 5 seconds wait for user response before prompting again |
| 8 | **Maximum Alternates** | Offer 2 alternate slots, prioritizing slots closest to user's preferred time |
| 9 | **Booking Modification Limits** | No limits on rescheduling |
| 10 | **Voice Fallback** | No text fallback - voice-only agent (Phase 3) |

---

## Document Info

- **Version:** 1.0
- **Created:** January 5, 2026
- **Feature Name:** VoiceBooker - Voice Booking Agent
- **Phases:** 4 (Conversation Engine → Confirmation Triggers → Voice Integration → Deployment)

