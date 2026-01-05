-- Create waitlist table
CREATE TABLE IF NOT EXISTS waitlist (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    date DATE NOT NULL,
    time TIME NOT NULL,
    user_email VARCHAR(255) NOT NULL,
    topic VARCHAR(100) NOT NULL,
    position INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

-- Create composite index on date and time for waitlist queries
CREATE INDEX IF NOT EXISTS idx_waitlist_date_time ON waitlist(date, time);

-- Create index on position for ordering waitlist entries
CREATE INDEX IF NOT EXISTS idx_waitlist_position ON waitlist(date, time, position);

-- Create index on expires_at for cleanup queries
CREATE INDEX IF NOT EXISTS idx_waitlist_expires_at ON waitlist(expires_at);

-- Add comment to table
COMMENT ON TABLE waitlist IS 'Stores waitlist entries for fully booked time slots. Entries expire after 24 hours.';

