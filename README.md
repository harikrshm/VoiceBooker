# VoiceBooker - Voice Booking Agent

A voice-enabled appointment booking agent for financial advisors. Users can book, reschedule, and cancel appointments using natural voice conversations.

## Features

### Core Booking Features
- **Book Appointments**: Select topic, choose date/time, get booking confirmation with unique code
- **Reschedule Appointments**: Change topic or date/time for existing bookings
- **Cancel Appointments**: Cancel bookings with confirmation flow
- **Waitlist Management**: Join waitlist when slots are unavailable

### Voice Agent Features (Phase 3)
- **Real-time Speech-to-Text**: Powered by AssemblyAI Universal Streaming v3 API
- **Text-to-Speech**: Powered by ElevenLabs streaming API
- **Barge-in Support**: Interrupt TTS playback by speaking
- **Low Latency**: Optimized for real-time conversation

### Safety Features
- **PII Detection**: Detects and redacts Aadhaar, PAN, phone numbers, bank accounts
- **Investment Advice Prevention**: Rejects investment-related queries

## Tech Stack

| Component | Technology |
|-----------|------------|
| Frontend | Next.js 14, React 18, TypeScript |
| LLM | Groq (llama3-groq-70b-8192-tool-use-preview) |
| Speech-to-Text | AssemblyAI Universal Streaming v3 |
| Text-to-Speech | ElevenLabs Streaming API |
| Database | Supabase (PostgreSQL) |
| Styling | Tailwind CSS, shadcn/ui |
| Testing | Jest, React Testing Library |

## Prerequisites

- Node.js 18+ and npm
- Groq API key ([Get one here](https://console.groq.com/))
- Supabase account and project ([Get one here](https://supabase.com/))
- AssemblyAI API key ([Get one here](https://www.assemblyai.com/))
- ElevenLabs API key ([Get one here](https://elevenlabs.io/))

## Setup Instructions

### 1. Clone the Repository

```bash
git clone <repository-url>
cd VoiceBooker
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Environment Variables

Create a `.env.local` file in the root directory:

```env
# Groq API Key
GROQ_API_KEY=your_groq_api_key_here
NEXT_PUBLIC_GROQ_API_KEY=your_groq_api_key_here

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url_here
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key_here

# AssemblyAI API Key (for Speech-to-Text)
ASSEMBLYAI_API_KEY=your_assemblyai_api_key_here

# ElevenLabs API Key (for Text-to-Speech)
ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM  # Optional: Default voice ID
```

### 4. Set Up Supabase Database

1. Create a new Supabase project at [supabase.com](https://supabase.com/)
2. Run the migration scripts in `supabase/migrations/`:
   - `001_create_bookings_table.sql`
   - `002_create_waitlist_table.sql`
   - `003_add_unique_active_slot_constraint.sql`
   - `004_add_email_calendar_tracking.sql`
   - `005_create_voice_logs_table.sql`

### 5. Run the Application

#### Text-based Chat UI
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

#### Voice Agent Test Server
```bash
npx tsx --env-file=.env.local scripts/test-server.ts
```
Open [http://localhost:3002](http://localhost:3002) for the voice test client.

## Voice Agent Testing

### Quick Start

1. Start the voice test server:
   ```bash
   npx tsx --env-file=.env.local scripts/test-server.ts
   ```

2. Open http://localhost:3002 in your browser

3. Click "Start Listening" and speak:
   - "I'd like to book a new appointment"
   - "KYC and onboarding" (when asked for topic)
   - "Tomorrow at 2pm" (when asked for date/time)

### Testing Individual Components

**Test AssemblyAI (STT):**
```bash
npx tsx --env-file=.env.local scripts/test-assemblyai.ts
```

**Test ElevenLabs (TTS):**
```bash
npx tsx --env-file=.env.local scripts/test-elevenlabs.ts
```

## Architecture

### Speech Gateway

The Speech Gateway provides a unified interface for audio processing:

```
Browser → WebSocket → Speech Gateway → AssemblyAI (STT)
                            ↓
                    Voice Orchestrator → Groq LLM
                            ↓
                    Speech Gateway → ElevenLabs (TTS)
                            ↓
                    WebSocket → Browser (Audio Playback)
```

**Key Components:**
- `src/services/speechGateway.ts` - Main orchestration layer
- `src/services/assemblyAIService.ts` - AssemblyAI WebSocket client
- `src/services/elevenLabsService.ts` - ElevenLabs HTTP streaming client
- `src/services/audioPreprocessor.ts` - Audio format conversion utilities

### Audio Processing

- **Input**: Browser captures audio at 48kHz, converts to 16-bit PCM
- **Preprocessing**: Downsampled to 16kHz mono for AssemblyAI
- **Buffering**: Audio chunks accumulated to 100ms+ before sending
- **Output**: MP3 audio streamed from ElevenLabs

### Three-Tier Data Management

1. **In-Memory Hashmap (SlotManager)**: Fast O(1) lookups for slot availability
2. **Supabase Database**: Persistent storage for bookings and waitlist
3. **Service Layer**: Business logic synchronizing hashmap and database

## Project Structure

```
VoiceBooker/
├── src/
│   ├── app/                    # Next.js app directory
│   ├── components/             # React components
│   ├── services/               # Core services
│   │   ├── speechGateway.ts    # Voice orchestration
│   │   ├── assemblyAIService.ts # STT service
│   │   ├── elevenLabsService.ts # TTS service
│   │   ├── voiceConversationOrchestrator.ts
│   │   ├── dialogManager.ts    # Conversation state machine
│   │   ├── groqService.ts      # LLM integration
│   │   ├── bookingService.ts   # Booking CRUD
│   │   └── waitlistService.ts  # Waitlist management
│   ├── utils/                  # Utility functions
│   ├── guardrails/             # Safety guardrails
│   ├── types/                  # TypeScript types
│   └── lib/                    # Library configurations
├── scripts/                    # Test scripts
│   ├── test-server.ts          # Voice agent test server
│   ├── test-client.html        # Voice agent test client
│   ├── test-assemblyai.ts      # STT integration test
│   └── test-elevenlabs.ts      # TTS integration test
├── supabase/migrations/        # Database migrations
├── tasks/                      # PRDs and task lists
└── docs/                       # Documentation
```

## Booking Topics

Available topics for booking:
- KYC/Onboarding
- SIP/Mandates
- Statements/Tax Docs
- Withdrawals & Timelines
- Account Changes/Nominee

## Business Rules

- **Timezone**: All times are in IST (Indian Standard Time)
- **Business Hours**: Monday-Friday, 9:00 AM - 6:00 PM IST
- **Slot Duration**: 30 minutes
- **Booking Window**: 1-30 days in advance
- **Booking Code Format**: XX-YYYY (e.g., BC-1234, DE-5678)

## Testing

### Run Unit Tests
```bash
npm test
```

### Run Specific Test File
```bash
npm test -- path/to/test/file.test.ts
```

### Run Tests in Watch Mode
```bash
npm run test:watch
```

## Troubleshooting

### Voice Agent Issues

**No audio output:**
- Check browser microphone permissions
- Verify ElevenLabs API key is valid
- Check browser console for errors

**No transcription:**
- Verify AssemblyAI API key is valid
- Ensure microphone is working
- Check server logs for AssemblyAI errors

**"Something went wrong" responses:**
- Check Groq API key and model availability
- Review server logs for LLM errors
- Ensure function calling is working

### Build Errors

- Ensure all environment variables are set in `.env.local`
- Run `npm install` to ensure dependencies are installed
- Check Node.js version: `node --version` (should be 18+)

## Development Phases

- **Phase 1** ✅: Conversation Engine (Text-based dialog, Groq LLM, Supabase)
- **Phase 2** ✅: MCP Integration (Email, Calendar - partially complete)
- **Phase 3** ✅: Voice Integration (AssemblyAI STT, ElevenLabs TTS)
- **Phase 4**: Production Deployment

## API Keys Required

| Service | Purpose | Get Key |
|---------|---------|---------|
| Groq | LLM for conversation | [console.groq.com](https://console.groq.com/) |
| AssemblyAI | Speech-to-Text | [assemblyai.com](https://www.assemblyai.com/) |
| ElevenLabs | Text-to-Speech | [elevenlabs.io](https://elevenlabs.io/) |
| Supabase | Database | [supabase.com](https://supabase.com/) |

## License

MIT License

## Contributing

1. Create a feature branch: `git checkout -b feature/your-feature-name`
2. Make your changes
3. Write tests for new functionality
4. Run tests: `npm test`
5. Commit and push: `git commit -m "Add feature" && git push`
