-- Add email and calendar tracking fields to bookings table
-- These fields help track the status of email and calendar operations

-- Add email_sent field (tracks if confirmation email was sent)
ALTER TABLE bookings
ADD COLUMN IF NOT EXISTS email_sent BOOLEAN DEFAULT false;

-- Add email_sent_at field (tracks when email was sent)
ALTER TABLE bookings
ADD COLUMN IF NOT EXISTS email_sent_at TIMESTAMPTZ;

-- Add calendar_created_at field (tracks when calendar event was created)
ALTER TABLE bookings
ADD COLUMN IF NOT EXISTS calendar_created_at TIMESTAMPTZ;

-- Add comments for documentation
COMMENT ON COLUMN bookings.email_sent IS 'Indicates whether the confirmation email was successfully sent';
COMMENT ON COLUMN bookings.email_sent_at IS 'Timestamp when the confirmation email was sent';
COMMENT ON COLUMN bookings.calendar_created_at IS 'Timestamp when the calendar event was created';

