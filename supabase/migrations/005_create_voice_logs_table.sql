-- Create voice_logs table
-- Stores voice conversation transcriptions for debugging and analysis
CREATE TABLE IF NOT EXISTS voice_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id VARCHAR(255) NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('user', 'agent')),
    transcription TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create index on session_id for efficient session-based queries
CREATE INDEX IF NOT EXISTS idx_voice_logs_session_id ON voice_logs(session_id);

-- Create index on timestamp for time-based queries
CREATE INDEX IF NOT EXISTS idx_voice_logs_timestamp ON voice_logs(timestamp);

-- Create composite index on session_id and timestamp for ordered session queries
CREATE INDEX IF NOT EXISTS idx_voice_logs_session_timestamp ON voice_logs(session_id, timestamp);

-- Add comment to table
COMMENT ON TABLE voice_logs IS 'Stores voice conversation transcriptions (user inputs and agent responses) for debugging and analysis. Only text transcriptions are stored, not audio files.';

