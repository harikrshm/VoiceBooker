# Tasks: GroqService Redesign

## Relevant Files

- `src/services/groqService.ts` - Main GroqService class to be completely rewritten
- `src/services/groqService.test.ts` - Unit tests for GroqService
- `src/types/functions.ts` - New file for function call type definitions
- `src/services/promptTemplates.ts` - New file for state-specific prompt templates
- `src/services/responseValidator.ts` - New file for response validation logic (moved from utils)
- `src/services/fallbackResponses.ts` - New file for fallback response definitions
- `src/components/Chat/ChatContainer.tsx` - Update to use new GroqService API
- `src/types/dialog.ts` - May need updates for new context structure
- `src/types/booking.ts` - May need updates for ConversationContext

### Notes

- Unit tests should be placed alongside the code files they are testing
- Use `npx jest [optional/path/to/test/file]` to run tests
- The old groqService.ts should be completely replaced, not incrementally modified

## Instructions for Completing Tasks

**IMPORTANT:** As you complete each task, you must check it off in this markdown file by changing `- [ ]` to `- [x]`. This helps track progress and ensures you don't skip any steps.

Example:
- `- [ ] 1.1 Read file` → `- [x] 1.1 Read file` (after completing)

Update the file after completing each sub-task, not just after completing an entire parent task.

## Tasks

- [x] 0.0 Create feature branch
  - [x] 0.1 Create and checkout a new branch: `git checkout -b feature/groq-service-redesign`

- [x] 1.0 Define Function Call Types and Schemas
  - [x] 1.1 Create `src/types/functions.ts` with TypeScript interfaces for function calls
  - [x] 1.2 Define `FunctionCall` interface with name and arguments
  - [x] 1.3 Define `FunctionDefinition` interface matching OpenAI function schema
  - [x] 1.4 Create enum `FunctionName` with all function names (classify_intent, extract_topic, extract_datetime, etc.)
  - [x] 1.5 Define parameter schemas for each function (topic enum, datetime format, etc.)
  - [x] 1.6 Export all types for use in other files

- [x] 2.0 Create Prompt Templates Module
  - [x] 2.1 Create `src/services/promptTemplates.ts`
  - [x] 2.2 Define base system prompt with voice-agent persona and constraints
  - [x] 2.3 Create state-specific prompt templates for each DialogState
  - [x] 2.4 Each template must include: task description, available functions, explicit constraints (what NOT to do)
  - [x] 2.5 Create helper function `getPromptForState(state, context)` that builds complete prompt
  - [x] 2.6 Create helper function `getFunctionsForState(state)` that returns allowed functions per state
  - [ ] 2.7 Add unit tests for prompt template generation

- [x] 3.0 Create Fallback Responses Module
  - [x] 3.1 Create `src/services/fallbackResponses.ts`
  - [x] 3.2 Define fallback responses for each DialogState in voice-agent tone
  - [x] 3.3 Create `getFallbackResponse(state, context)` function with context substitution
  - [x] 3.4 Ensure all fallback responses are TTS-friendly (no emojis, markdown, special chars)
  - [ ] 3.5 Add unit tests for fallback responses

- [x] 4.0 Create Response Validator Module
  - [x] 4.1 Create `src/services/responseValidator.ts` (new implementation)
  - [x] 4.2 Define forbidden patterns per state (booking codes before confirmation, etc.)
  - [x] 4.3 Create `validateResponse(response, state, context)` function
  - [x] 4.4 Return validation result with isValid flag and failure reason
  - [ ] 4.5 Add unit tests for response validation

- [x] 5.0 Implement New GroqService
  - [x] 5.1 Backup old `groqService.ts` to `groqService.old.ts` for reference
  - [x] 5.2 Create new `groqService.ts` with clean implementation
  - [x] 5.3 Implement constructor with Groq client initialization
  - [x] 5.4 Implement main `processUserInput(userInput, context)` method
  - [x] 5.5 Implement `callWithFunctions(messages, functions)` for LLM calls with tool support
  - [x] 5.6 Implement function call parsing from LLM response
  - [x] 5.7 Implement `generateNaturalResponse(state, context, userInput)` for non-function responses
  - [x] 5.8 Implement `sanitizeForTTS(text)` to clean responses for voice
  - [x] 5.9 Integrate response validation with fallback on failure
  - [x] 5.10 Add comprehensive error handling and logging
  - [ ] 5.11 Add unit tests for all public methods

- [x] 6.0 Update ChatContainer Integration
  - [x] 6.1 Update ChatContainer to use new `processUserInput` API
  - [x] 6.2 Handle function calls returned from GroqService
  - [x] 6.3 Map function calls to business logic (bookingService, slotFinder, etc.)
  - [x] 6.4 Update context management to use structured context only
  - [x] 6.5 Remove any direct LLM calls from ChatContainer (all through GroqService)
  - [ ] 6.6 Test complete booking flow end-to-end
  - [ ] 6.7 Test complete reschedule flow end-to-end
  - [ ] 6.8 Test complete cancellation flow end-to-end

- [ ] 7.0 Testing and Validation
  - [ ] 7.1 Run all unit tests and fix any failures
  - [ ] 7.2 Manual test: Book appointment flow (intent → topic → datetime → confirm → email → done)
  - [ ] 7.3 Manual test: Verify no repeated intent questions
  - [ ] 7.4 Manual test: Verify no repeated topic questions
  - [ ] 7.5 Manual test: Verify no premature booking confirmations
  - [ ] 7.6 Manual test: Reschedule flow
  - [ ] 7.7 Manual test: Cancel flow
  - [ ] 7.8 Manual test: Alternate slots and waitlist flows

- [ ] 8.0 Cleanup and Documentation
  - [ ] 8.1 Remove old `groqService.old.ts` backup file
  - [ ] 8.2 Remove old `src/utils/responseValidator.ts` if fully replaced
  - [ ] 8.3 Update any imports across the codebase
  - [ ] 8.4 Add JSDoc comments to all public methods
  - [ ] 8.5 Final code review and cleanup

