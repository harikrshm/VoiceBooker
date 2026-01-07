# Voice Logs Table Migration Instructions

## Migration File
`005_create_voice_logs_table.sql`

## Testing the Migration

### Option 1: Using Supabase Dashboard (Recommended)

1. **Open Supabase Dashboard**
   - Go to https://supabase.com/dashboard
   - Select your VoiceBooker project

2. **Navigate to SQL Editor**
   - Click on "SQL Editor" in the left sidebar
   - Click "New query"

3. **Run the Migration**
   - Open the file `supabase/migrations/005_create_voice_logs_table.sql`
   - Copy the entire contents
   - Paste into the SQL Editor
   - Click "Run" or press `Ctrl+Enter` (Windows) / `Cmd+Enter` (Mac)

4. **Verify the Table**
   - Go to "Table Editor" in the left sidebar
   - You should see `voice_logs` table in the list
   - Click on it to view the table structure
   - Verify all columns are present:
     - `id` (UUID, primary key)
     - `session_id` (VARCHAR)
     - `timestamp` (TIMESTAMPTZ)
     - `role` (VARCHAR with CHECK constraint)
     - `transcription` (TEXT)
     - `created_at` (TIMESTAMPTZ)

5. **Verify Indexes**
   - Go to "Database" → "Indexes" in the left sidebar
   - Verify these indexes exist:
     - `idx_voice_logs_session_id`
     - `idx_voice_logs_timestamp`
     - `idx_voice_logs_session_timestamp`

### Option 2: Using Supabase CLI

If you have Supabase CLI installed:

```bash
# Make sure you're in the project root directory
cd /path/to/VoiceBooker

# Link to your Supabase project (if not already linked)
supabase link --project-ref your-project-ref

# Run the migration
supabase db push
```

### Verification Queries

After running the migration, you can verify it worked by running these queries in the SQL Editor:

```sql
-- Check table exists and has correct structure
SELECT column_name, data_type, is_nullable
FROM information_schema.columns
WHERE table_name = 'voice_logs'
ORDER BY ordinal_position;

-- Check indexes exist
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'voice_logs';

-- Test insert (should succeed)
INSERT INTO voice_logs (session_id, timestamp, role, transcription)
VALUES ('test-session-123', NOW(), 'user', 'Test transcription');

-- Test insert with invalid role (should fail due to CHECK constraint)
INSERT INTO voice_logs (session_id, timestamp, role, transcription)
VALUES ('test-session-123', NOW(), 'invalid', 'This should fail');
-- Expected: Error about CHECK constraint violation

-- Clean up test data
DELETE FROM voice_logs WHERE session_id = 'test-session-123';
```

## Expected Results

✅ Table `voice_logs` created successfully
✅ All 6 columns present with correct data types
✅ 3 indexes created (session_id, timestamp, composite)
✅ CHECK constraint on `role` column (only 'user' or 'agent' allowed)
✅ Table comment added

## Troubleshooting

- **Error: "relation already exists"** - The table may already exist. Check if it was created in a previous migration.
- **Error: "permission denied"** - Make sure you're using the correct Supabase project and have admin access.
- **Index creation fails** - Check if indexes with similar names already exist.

