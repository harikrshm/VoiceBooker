# Tasks: Phase 1 - Conversation Engine

## Relevant Files

### Project Setup
- `package.json` - Project dependencies and scripts
- `tsconfig.json` - TypeScript configuration
- `.env.local` - Environment variables (Groq API key, Supabase credentials)
- `.env.example` - Template for environment variables
- `.gitignore` - Git ignore patterns
- `README.md` - Project documentation

### Source Code Structure
- `src/lib/supabase.ts` - Supabase client initialization
- `src/lib/groq.ts` - Groq client initialization
- `src/types/index.ts` - TypeScript type definitions
- `src/types/dialog.ts` - Dialog state types and enums
- `src/types/booking.ts` - Booking-related types

### Services
- `src/services/dialogManager.ts` - Core dialog state machine
- `src/services/dialogManager.test.ts` - Unit tests for dialog manager
- `src/services/groqService.ts` - Groq LLM integration service
- `src/services/groqService.test.ts` - Unit tests for Groq service
- `src/services/bookingService.ts` - Booking CRUD operations with Supabase
- `src/services/bookingService.test.ts` - Unit tests for booking service
- `src/services/waitlistService.ts` - Waitlist management with Supabase
- `src/services/waitlistService.test.ts` - Unit tests for waitlist service

### Utilities
- `src/utils/topicClassifier.ts` - Topic classification logic
- `src/utils/topicClassifier.test.ts` - Unit tests for topic classifier
- `src/utils/dateTimeParser.ts` - Date/time parsing and IST conversion
- `src/utils/dateTimeParser.test.ts` - Unit tests for date/time parser
- `src/utils/bookingCodeGenerator.ts` - Booking code generation (XX-YYYY)
- `src/utils/bookingCodeGenerator.test.ts` - Unit tests for booking code generator
- `src/utils/slotFinder.ts` - Slot availability and alternate slot logic
- `src/utils/slotFinder.test.ts` - Unit tests for slot finder

### Guardrails
- `src/guardrails/piiDetector.ts` - PII detection regex patterns
- `src/guardrails/piiDetector.test.ts` - Unit tests for PII detector
- `src/guardrails/investmentAdviceDetector.ts` - Investment advice detection
- `src/guardrails/investmentAdviceDetector.test.ts` - Unit tests for investment advice detector
- `src/guardrails/index.ts` - Guardrail middleware combining all checks

### UI Components
- `src/components/Chat/ChatContainer.tsx` - Main chat wrapper component
- `src/components/Chat/MessageBubble.tsx` - Individual message display
- `src/components/Chat/ChatInput.tsx` - Text input for user messages
- `src/components/Chat/TypingIndicator.tsx` - Loading/typing indicator
- `src/app/page.tsx` - Main page with chat UI (Next.js)
- `src/app/layout.tsx` - App layout
- `src/app/globals.css` - Global styles

### Database
- `supabase/migrations/001_create_bookings_table.sql` - Bookings table schema
- `supabase/migrations/002_create_waitlist_table.sql` - Waitlist table schema

### Notes

- Unit tests should typically be placed alongside the code files they are testing (e.g., `dialogManager.ts` and `dialogManager.test.ts` in the same directory).
- Use `npm test` or `npx jest [optional/path/to/test/file]` to run tests.
- This is Phase 1 of 4 - focus is on text-based conversation engine with full Supabase database integration.

**Phase 1 Includes:**
- Supabase database for all booking operations (availability, CRUD, waitlist)
- Groq LLM for conversation
- Dialog state management (in-memory for conversation flow)
- All three core flows: Book, Reschedule, Cancel

**Deferred to Phase 2:**
- MCP integrations (SendGrid email, Cal.com calendar)
- Email confirmation/cancellation sending
- Calendar event creation/deletion

---

## Instructions for Completing Tasks

**IMPORTANT:** As you complete each task, you must check it off in this markdown file by changing `- [ ]` to `- [x]`. This helps track progress and ensures you don't skip any steps.

Example:
- `- [ ] 1.1 Read file` → `- [x] 1.1 Read file` (after completing)

Update the file after completing each sub-task, not just after completing an entire parent task.

---

## Tasks

- [x] 0.0 Create feature branch
  - [x] 0.1 Create and checkout a new branch for Phase 1 (`git checkout -b feature/phase1-conversation-engine`)

- [x] 1.0 Set up project structure and dependencies
  - [x] 1.1 Initialize Next.js project with TypeScript (Created manually: package.json, tsconfig.json, next.config.js)
  - [x] 1.2 Install Groq SDK (`npm install groq-sdk`)
  - [x] 1.3 Install Supabase client (`npm install @supabase/supabase-js`)
  - [x] 1.4 Install date handling library (`npm install date-fns date-fns-tz`)
  - [x] 1.5 Install testing dependencies (`npm install -D jest @types/jest ts-jest @testing-library/react @testing-library/jest-dom`)
  - [x] 1.6 Create `.env.local` with required environment variables (Note: File blocked by gitignore - user needs to create manually with actual keys)
  - [x] 1.7 Create `.env.example` template file
  - [x] 1.8 Set up folder structure (`src/services`, `src/utils`, `src/guardrails`, `src/types`, `src/components/Chat`, `src/lib`)
  - [x] 1.9 Configure Jest for TypeScript testing (jest.config.js, jest.setup.js)
  - [x] 1.10 Update `.gitignore` to exclude `.env.local` (Already includes .env*.local)

- [x] 2.0 Set up Supabase Database and Schema
  - [ ] 2.1 Create Supabase project (or use existing) and note down URL and anon key (USER ACTION REQUIRED: Create project at https://supabase.com)
  - [x] 2.2 Create `bookings` table with columns: id (UUID), booking_code (VARCHAR unique), topic (VARCHAR), date (DATE), time (TIME), user_email (VARCHAR), status (VARCHAR default 'active'), created_at (TIMESTAMPTZ), updated_at (TIMESTAMPTZ) (Migration file created: supabase/migrations/001_create_bookings_table.sql)
  - [x] 2.3 Create `waitlist` table with columns: id (UUID), date (DATE), time (TIME), user_email (VARCHAR), topic (VARCHAR), position (INTEGER), created_at (TIMESTAMPTZ), expires_at (TIMESTAMPTZ) (Migration file created: supabase/migrations/002_create_waitlist_table.sql)
  - [x] 2.4 Create indexes on booking_code, date+time combination for faster queries (Indexes included in migration files)
  - [x] 2.5 Create `src/lib/supabase.ts` - Initialize Supabase client (Created with TypeScript types)
  - [x] 2.6 Test database connection by running a simple query (Test file created: src/lib/supabase.test.ts, script: scripts/test-supabase-connection.ts)

- [ ] 3.0 Implement Core Dialog Manager with State Machine
  - [ ] 3.1 Create `src/types/dialog.ts` - Define DialogState enum with all states (GREETING, ASK_INTENT, BOOKING_ASK_TOPIC, BOOKING_ASK_DATETIME, BOOKING_CHECK_AVAILABILITY, BOOKING_OFFER_ALTERNATES, BOOKING_OFFER_WAITLIST, BOOKING_ASK_EMAIL, BOOKING_CONFIRM, RESCHEDULE_ASK_CODE, RESCHEDULE_CONFIRM_DETAILS, RESCHEDULE_ASK_CHANGE_TYPE, RESCHEDULE_ASK_NEW_TOPIC, RESCHEDULE_ASK_NEW_DATETIME, CANCEL_ASK_CODE, CANCEL_CONFIRM_DETAILS, CANCEL_FINAL_CONFIRM, END, ERROR)
  - [ ] 3.2 Create `src/types/booking.ts` - Define Booking, WaitlistEntry, and ConversationContext interfaces
  - [ ] 3.3 Create `src/services/dialogManager.ts` - Implement DialogManager class with state, context, and transition methods
  - [ ] 3.4 Implement state transitions for Booking flow (GREETING → ASK_INTENT → BOOKING_ASK_TOPIC → BOOKING_ASK_DATETIME → BOOKING_CHECK_AVAILABILITY → ...)
  - [ ] 3.5 Implement state transitions for Reschedule flow (ASK_INTENT → RESCHEDULE_ASK_CODE → RESCHEDULE_CONFIRM_DETAILS → ...)
  - [ ] 3.6 Implement state transitions for Cancel flow (ASK_INTENT → CANCEL_ASK_CODE → CANCEL_CONFIRM_DETAILS → CANCEL_FINAL_CONFIRM → ...)
  - [ ] 3.7 Implement conversation context storage (store topic, dateTime, bookingCode, email during session)
  - [ ] 3.8 Implement 5-second timeout handling with re-prompt logic
  - [ ] 3.9 Create `src/services/dialogManager.test.ts` - Write unit tests for all state transitions

- [ ] 4.0 Integrate Groq LLM for Natural Language Conversation
  - [ ] 4.1 Create `src/lib/groq.ts` - Initialize Groq client with API key
  - [ ] 4.2 Create `src/services/groqService.ts` - Implement GroqService class
  - [ ] 4.3 Design system prompt that defines the agent persona (helpful booking assistant, no investment advice, IST timezone, etc.)
  - [ ] 4.4 Implement `classifyIntent()` method to detect user intent (book, reschedule, cancel, other)
  - [ ] 4.5 Implement `generateResponse()` method to create natural language responses based on dialog state
  - [ ] 4.6 Implement `extractInformation()` method to extract topic, date/time, booking code, email from user input
  - [ ] 4.7 Add output sanitization to ensure TTS-friendly responses (strip emojis, special characters)
  - [ ] 4.8 Implement conversation history management (last N messages for context)
  - [ ] 4.9 Create `src/services/groqService.test.ts` - Write unit tests for Groq service methods

- [ ] 5.0 Implement Topic Classification and Date/Time Parser (IST)
  - [ ] 5.1 Create `src/utils/topicClassifier.ts` - Define topic mapping (KYC/Onboarding, SIP/Mandates, Statements/Tax Docs, Withdrawals & Timelines, Account Changes/Nominee)
  - [ ] 5.2 Implement `classifyTopic()` function using keyword matching and LLM fallback
  - [ ] 5.3 Create `src/utils/dateTimeParser.ts` - Implement date/time parsing utility
  - [ ] 5.4 Implement natural language date parsing ("tomorrow", "next Monday", "Jan 15th at 2pm", etc.)
  - [ ] 5.5 Implement IST timezone conversion using date-fns-tz
  - [ ] 5.6 Implement business hours validation (9 AM - 6 PM IST, Monday-Friday only)
  - [ ] 5.7 Implement booking window validation (1-30 days in advance, same-day allowed if within hours)
  - [ ] 5.8 Implement 30-minute slot normalization (round to nearest :00 or :30)
  - [ ] 5.9 Create `src/utils/topicClassifier.test.ts` - Write unit tests for topic classification
  - [ ] 5.10 Create `src/utils/dateTimeParser.test.ts` - Write unit tests for date/time parsing

- [ ] 6.0 Implement Guardrails (PII Detection & Investment Advice Prevention)
  - [ ] 6.1 Create `src/guardrails/piiDetector.ts` - Define regex patterns for Indian PII (Aadhaar: 12 digits, PAN: XXXXX0000X, phone: 10 digits, bank account, etc.)
  - [ ] 6.2 Implement `detectPII()` function that returns detected PII types
  - [ ] 6.3 Implement `containsPII()` function that returns boolean (excluding email)
  - [ ] 6.4 Implement `redactPII()` function to mask detected PII in text
  - [ ] 6.5 Create `src/guardrails/investmentAdviceDetector.ts` - Define keywords/phrases related to investment advice
  - [ ] 6.6 Implement `containsInvestmentAdvice()` function to detect investment-related queries
  - [ ] 6.7 Implement `getInvestmentAdviceResponse()` function to return appropriate rejection message
  - [ ] 6.8 Create `src/guardrails/index.ts` - Export combined guardrail middleware function
  - [ ] 6.9 Create `src/guardrails/piiDetector.test.ts` - Write unit tests for PII detection
  - [ ] 6.10 Create `src/guardrails/investmentAdviceDetector.test.ts` - Write unit tests for investment advice detection

- [ ] 7.0 Implement Booking Service with Supabase Integration
  - [ ] 7.1 Create `src/utils/bookingCodeGenerator.ts` - Implement booking code generation with topic-based prefix (KY, SI, ST, WI, AC) + 4-digit number
  - [ ] 7.2 Implement `generateBookingCode()` function that ensures uniqueness by checking database
  - [ ] 7.3 Create `src/utils/slotFinder.ts` - Implement slot availability logic
  - [ ] 7.4 Implement `isSlotAvailable()` function to check if date+time is free in Supabase
  - [ ] 7.5 Implement `findAlternateSlots()` function to return 2 nearest available slots to preferred time
  - [ ] 7.6 Create `src/services/bookingService.ts` - Implement BookingService class
  - [ ] 7.7 Implement `createBooking()` function to insert new booking into Supabase
  - [ ] 7.8 Implement `getBookingByCode()` function to retrieve booking details
  - [ ] 7.9 Implement `updateBooking()` function for reschedule (topic or date/time change)
  - [ ] 7.10 Implement `cancelBooking()` function to update status to 'cancelled'
  - [ ] 7.11 Create `src/services/waitlistService.ts` - Implement WaitlistService class
  - [ ] 7.12 Implement `addToWaitlist()` function with position tracking
  - [ ] 7.13 Implement `processWaitlistOnCancellation()` function to auto-book first person when slot opens
  - [ ] 7.14 Implement `expireOldWaitlistEntries()` function to remove entries older than 24 hours
  - [ ] 7.15 Create `src/utils/bookingCodeGenerator.test.ts` - Write unit tests
  - [ ] 7.16 Create `src/utils/slotFinder.test.ts` - Write unit tests
  - [ ] 7.17 Create `src/services/bookingService.test.ts` - Write unit tests
  - [ ] 7.18 Create `src/services/waitlistService.test.ts` - Write unit tests

- [ ] 8.0 Build Basic Chat UI for Testing
  - [ ] 8.1 Create `src/components/Chat/MessageBubble.tsx` - Component for displaying individual messages with user/agent styling
  - [ ] 8.2 Create `src/components/Chat/ChatInput.tsx` - Text input component with send button
  - [ ] 8.3 Create `src/components/Chat/TypingIndicator.tsx` - Loading indicator while agent is responding
  - [ ] 8.4 Create `src/components/Chat/ChatContainer.tsx` - Main chat wrapper that manages message state and integrates with DialogManager
  - [ ] 8.5 Implement message history display with auto-scroll to latest
  - [ ] 8.6 Add timestamps to each message
  - [ ] 8.7 Implement booking code highlighting in agent responses (bold or colored)
  - [ ] 8.8 Update `src/app/page.tsx` - Integrate ChatContainer as main page content
  - [ ] 8.9 Update `src/app/globals.css` - Add custom styles for chat UI (clean, minimal design)
  - [ ] 8.10 Implement error message display in chat when operations fail

- [ ] 9.0 Local Testing and Validation
  - [ ] 9.1 Run application locally (`npm run dev`)
  - [ ] 9.2 Test complete new booking flow: select topic → provide date/time → slot available → provide email → booking confirmed with code
  - [ ] 9.3 Test booking flow with unavailable slot: decline first alternate → accept second alternate
  - [ ] 9.4 Test waitlist flow: decline all alternates → join waitlist → verify entry in database
  - [ ] 9.5 Test reschedule flow (topic change): provide booking code → confirm details → change topic → verify update
  - [ ] 9.6 Test reschedule flow (date/time change): provide booking code → change date/time → verify availability check
  - [ ] 9.7 Test cancellation flow: provide booking code → confirm details → final confirm → verify deletion
  - [ ] 9.8 Test waitlist auto-booking: cancel a booking that has waitlist entries → verify first person gets booked
  - [ ] 9.9 Test PII guardrail: send message with Aadhaar/PAN number → verify rejection
  - [ ] 9.10 Test investment advice guardrail: ask "should I invest in mutual funds?" → verify rejection
  - [ ] 9.11 Test invalid date/time: try to book outside business hours → verify error handling
  - [ ] 9.12 Test invalid booking code: try to reschedule/cancel with non-existent code → verify error handling
  - [ ] 9.13 Run all unit tests (`npm test`) and ensure they pass
  - [ ] 9.14 Fix any identified bugs
  - [ ] 9.15 Update README.md with setup instructions and known limitations

