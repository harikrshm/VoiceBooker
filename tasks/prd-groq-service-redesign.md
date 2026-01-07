# Product Requirements Document: GroqService Redesign

## 1. Introduction/Overview

The GroqService is the core LLM integration layer for VoiceBooker that handles all AI-powered conversation capabilities. The current implementation has issues with conversation flow control, premature confirmations, and repeated questions. This redesign will create a robust, function-calling-based service that properly orchestrates the booking conversation flow.

**Problem Statement:** The current GroqService generates responses that don't align with the conversation state, asks for information already collected, and sometimes confirms bookings before they're actually created.

**Solution:** A redesigned service using OpenAI-style function calling that:
- Uses structured function calls to trigger business logic
- Maintains only structured context (no raw message history)
- Uses hardcoded fallback responses for invalid LLM outputs
- Performs light validation (forbidden content detection)
- Uses a single orchestrator with specialized prompt templates

---

## 2. Goals

1. **Eliminate conversation flow errors** - LLM responses must align with current dialog state
2. **Implement proper function calling** - LLM decides what action to take, code executes it
3. **Maintain structured context only** - Topic, date, time, booking code, email - no raw message history
4. **Natural voice-agent tone** - Responses suitable for text-to-speech conversion
5. **Proper state enforcement** - LLM cannot skip steps or confirm prematurely

---

## 3. User Stories

- **US-1:** As a user, when I say "book appointment", the agent should ask for topic without asking my intent again.
- **US-2:** As a user, when I provide a topic, the agent should ask for date/time without re-asking the topic.
- **US-3:** As a user, I should only hear "booking confirmed" after the system has actually created the booking.
- **US-4:** As a user, the agent's responses should sound natural and conversational, suitable for voice interaction.
- **US-5:** As a user, if I provide multiple pieces of information at once (e.g., "book KYC appointment tomorrow at 10am"), the agent should extract all of them.

---

## 4. Functional Requirements

### 4.1 Core Architecture

| ID | Requirement |
|----|-------------|
| FR-1 | The service must use OpenAI-style function/tool calling for all actions |
| FR-2 | The service must maintain only structured context: `{ intent, topic, date, time, email, bookingCode, originalBooking }` |
| FR-3 | The service must NOT store raw conversation message history |
| FR-4 | The service must use a single orchestrator class with specialized prompt templates per state |
| FR-5 | All responses must be natural language suitable for TTS (no emojis, markdown, special characters) |

### 4.2 Function Definitions

| ID | Requirement |
|----|-------------|
| FR-6 | `classify_intent` - Classify user intent as BOOK, RESCHEDULE, CANCEL, or OTHER |
| FR-7 | `extract_topic` - Extract booking topic from user input (KYC/Onboarding, SIP/Mandates, etc.) |
| FR-8 | `extract_datetime` - Extract date and time from natural language input |
| FR-9 | `extract_email` - Extract email address from user input |
| FR-10 | `extract_booking_code` - Extract booking code (XX-YYYY format) from user input |
| FR-11 | `check_availability` - Signal to check slot availability (triggers code function) |
| FR-12 | `confirm_booking` - Signal user confirmed booking details (triggers booking creation) |
| FR-13 | `confirm_reschedule` - Signal user confirmed reschedule details |
| FR-14 | `confirm_cancellation` - Signal user confirmed cancellation |
| FR-15 | `select_alternate_slot` - User selected an alternate time slot |
| FR-16 | `join_waitlist` - User wants to join waitlist |
| FR-17 | `decline_and_end` - User declined options and wants to end conversation |

### 4.3 Prompt Templates

| ID | Requirement |
|----|-------------|
| FR-18 | System prompt must define agent as a friendly voice booking assistant for financial advisory |
| FR-19 | System prompt must include all constraints (IST timezone, no investment advice, no PII except email) |
| FR-20 | Each dialog state must have a dedicated prompt template that includes available functions for that state |
| FR-21 | Prompt templates must explicitly state what the LLM should NOT do in each state |
| FR-22 | Prompt templates must include the current structured context for reference |

### 4.4 State-Specific Behaviors

#### Booking Flow

| ID | Requirement |
|----|-------------|
| FR-23 | In `ASK_INTENT` state: Only `classify_intent` function available |
| FR-24 | In `BOOKING_ASK_TOPIC` state: Only `extract_topic` function available |
| FR-25 | In `BOOKING_ASK_DATETIME` state: Only `extract_datetime` function available |
| FR-26 | In `BOOKING_CONFIRM_DETAILS` state: Only `confirm_booking` or natural response to ask for changes |
| FR-27 | In `BOOKING_ASK_EMAIL` state: Only `extract_email` function available |
| FR-28 | In `BOOKING_OFFER_ALTERNATES` state: `select_alternate_slot`, `join_waitlist`, or `decline_and_end` |

#### Reschedule Flow

| ID | Requirement |
|----|-------------|
| FR-29 | In `RESCHEDULE_ASK_CODE` state: Only `extract_booking_code` function available |
| FR-30 | In `RESCHEDULE_CONFIRM_DETAILS` state: Detect if user wants to change topic or datetime |
| FR-31 | In `RESCHEDULE_CONFIRM_DETAILS_FINAL` state: Only `confirm_reschedule` or decline |

#### Cancel Flow

| ID | Requirement |
|----|-------------|
| FR-32 | In `CANCEL_ASK_CODE` state: Only `extract_booking_code` function available |
| FR-33 | In `CANCEL_CONFIRM_DETAILS` state: Only `confirm_cancellation` or decline |

### 4.5 Response Validation

| ID | Requirement |
|----|-------------|
| FR-34 | Validate responses do NOT contain booking codes before `BOOKING_CONFIRM` state |
| FR-35 | Validate responses do NOT contain "confirmed" or "booked" before actual booking creation |
| FR-36 | Validate responses do NOT ask about intent after intent is already captured |
| FR-37 | Validate responses do NOT ask about topic after topic is already captured |
| FR-38 | Use hardcoded fallback responses when validation fails |

### 4.6 Voice-Agent Tone

| ID | Requirement |
|----|-------------|
| FR-39 | Responses must be conversational and warm, not robotic |
| FR-40 | Responses must be concise (1-3 sentences typically) |
| FR-41 | Responses must avoid technical jargon |
| FR-42 | Responses must use natural transitions ("Great!", "Perfect!", "Sure thing!") |
| FR-43 | Responses must be suitable for text-to-speech (no abbreviations like "e.g.", no special chars) |

### 4.7 Error Handling

| ID | Requirement |
|----|-------------|
| FR-44 | If LLM returns invalid function call, use state-appropriate fallback response |
| FR-45 | If LLM returns empty response, use state-appropriate fallback response |
| FR-46 | If function call extraction fails, ask user to repeat their input |
| FR-47 | Log all validation failures for monitoring |

---

## 5. Non-Goals (Out of Scope)

1. **Conversation history storage** - Only structured context, no raw messages
2. **LLM retry logic** - Use fallbacks instead of retrying
3. **Multiple LLM providers** - Groq only
4. **Streaming responses** - Full responses only
5. **Custom model fine-tuning** - Use prompt engineering only
6. **Caching** - No response caching

---

## 6. Design Considerations

### 6.1 Function Call Schema

```typescript
interface FunctionCall {
  name: string;
  arguments: Record<string, any>;
}

// Example function definitions for LLM
const functions = [
  {
    name: "extract_topic",
    description: "Extract the booking topic from user input",
    parameters: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          enum: ["KYC/Onboarding", "SIP/Mandates", "Statements/Tax Docs", "Withdrawals & Timelines", "Account Changes/Nominee"]
        }
      },
      required: ["topic"]
    }
  },
  // ... other functions
]
```

### 6.2 Structured Context Schema

```typescript
interface ConversationContext {
  currentState: DialogState;
  intent?: UserIntent;
  topic?: string;
  dateTime?: { date: string; time: string };
  email?: string;
  bookingCode?: string;
  originalBooking?: {
    bookingCode: string;
    topic: string;
    date: string;
    time: string;
  };
  alternateSlots?: Array<{ date: string; time: string }>;
  error?: string;
}
```

### 6.3 Sample Voice-Agent Responses

| State | Sample Response |
|-------|-----------------|
| GREETING | "Hello! Welcome to VoiceBooker. I can help you book, reschedule, or cancel an appointment with our financial advisors. What would you like to do today?" |
| BOOKING_ASK_TOPIC | "Great! What topic would you like to discuss? I can help with KYC and onboarding, SIP and mandates, statements and tax documents, withdrawals and timelines, or account changes and nominees." |
| BOOKING_ASK_DATETIME | "Perfect! When would you like to schedule your appointment? Our advisors are available Monday through Friday, 9 AM to 6 PM." |
| BOOKING_CONFIRM_DETAILS | "Alright, let me confirm the details. You want to book an appointment for KYC on January 10th at 10 AM. Does that sound right?" |
| BOOKING_CONFIRM | "Wonderful! Your appointment is confirmed. Your booking code is KY-1234. You'll receive a confirmation email shortly." |

---

## 7. Technical Considerations

### 7.1 Groq API Configuration

| Setting | Value | Rationale |
|---------|-------|-----------|
| Model | `llama-3.3-70b-versatile` or `llama3-70b-8192` | Best function calling support |
| Temperature | 0.3 for extraction, 0.7 for responses | Balance accuracy and naturalness |
| Max Tokens | 150 for responses, 50 for extractions | Keep responses concise |
| Tool Choice | `auto` or `required` based on state | Force function calls when needed |

### 7.2 Service Methods

```typescript
class GroqService {
  // Main orchestrator method
  async processUserInput(userInput: string, context: ConversationContext): Promise<{
    response: string;
    functionCall?: FunctionCall;
    updatedContext: ConversationContext;
  }>;

  // Specialized extraction methods (internal)
  private async callWithFunctions(prompt: string, functions: FunctionDef[], context: ConversationContext): Promise<LLMResponse>;
  
  // Response generation
  private async generateNaturalResponse(state: DialogState, context: ConversationContext): Promise<string>;
  
  // Validation
  private validateResponse(response: string, state: DialogState): ValidationResult;
  
  // Fallbacks
  private getFallbackResponse(state: DialogState, context: ConversationContext): string;
}
```

### 7.3 Integration with ChatContainer

The ChatContainer will:
1. Call `groqService.processUserInput(userInput, context)`
2. Receive function call (if any) and execute corresponding business logic
3. Update dialog state based on function call result
4. Display the response to user

---

## 8. Success Metrics

| Metric | Target | Measurement |
|--------|--------|-------------|
| No repeated intent questions | 0 occurrences | Conversation log analysis |
| No repeated topic questions | 0 occurrences | Conversation log analysis |
| No premature confirmations | 0 occurrences | Conversation log analysis |
| Function call accuracy | >95% | Compare extracted values vs user input |
| Response validation pass rate | >90% | Validation log analysis |
| Fallback usage rate | <10% | Fallback trigger count |

---

## 9. Open Questions

1. Should we support multi-turn extraction (e.g., user provides partial info across messages)?
2. Should alternate slot selection support natural language ("the first one") or require exact time?
3. How should we handle ambiguous dates like "next Friday" when current day is Friday?

---

## Document Info

- **Version:** 1.0
- **Created:** January 6, 2026
- **Feature Name:** GroqService Redesign
- **Parent PRD:** VoiceBooker - Voice Booking Agent

