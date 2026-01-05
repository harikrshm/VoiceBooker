# Supabase Database Setup

## Prerequisites

1. Create a Supabase project at https://supabase.com
2. Note down your project URL and anon key from Settings > API

## Running Migrations

### Option 1: Using Supabase Dashboard (Recommended)

1. Go to your Supabase project dashboard
2. Navigate to **SQL Editor**
3. Copy and paste the contents of `001_create_bookings_table.sql`
4. Click **Run** to execute
5. Repeat for `002_create_waitlist_table.sql`

### Option 2: Using Supabase CLI

If you have Supabase CLI installed:

```bash
supabase db push
```

## Environment Variables

Add these to your `.env.local` file:

```env
NEXT_PUBLIC_SUPABASE_URL=your_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
```

Or use the server-side variables (if not using client-side access):

```env
SUPABASE_URL=your_project_url
SUPABASE_ANON_KEY=your_anon_key
```

## Verifying Setup

After running migrations, you can verify by:

1. Checking the **Table Editor** in Supabase dashboard - you should see `bookings` and `waitlist` tables
2. Running the test: `npm test -- src/lib/supabase.test.ts`

## Tables Created

### bookings
- Stores all appointment bookings
- Unique constraint on `booking_code`
- Indexes on `booking_code`, `date+time`, and `status`

### waitlist
- Stores waitlist entries for fully booked slots
- Composite index on `date+time+position` for efficient queries
- `expires_at` field for automatic cleanup (24-hour expiry)

