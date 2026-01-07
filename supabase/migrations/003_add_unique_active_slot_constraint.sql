-- Add unique constraint to prevent double-booking of active slots
-- This ensures that only one active booking can exist for a given date+time combination

-- Create partial unique index on (date, time) where status = 'active'
-- This prevents multiple active bookings for the same slot
CREATE UNIQUE INDEX IF NOT EXISTS idx_bookings_active_slot_unique 
ON bookings(date, time) 
WHERE status = 'active';

-- Add comment explaining the constraint
COMMENT ON INDEX idx_bookings_active_slot_unique IS 
'Ensures only one active booking exists per date+time slot. Prevents double-booking at database level.';

