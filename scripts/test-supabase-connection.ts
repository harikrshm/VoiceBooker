/**
 * Test Supabase connection script
 * Run with: npx tsx scripts/test-supabase-connection.ts
 * Or: npm run test:supabase (if added to package.json)
 */

import { supabase } from '../src/lib/supabase'

async function testConnection() {
  console.log('Testing Supabase connection...\n')

  try {
    // Test 1: Check if bookings table exists
    console.log('1. Checking bookings table...')
    const { data: bookings, error: bookingsError } = await supabase
      .from('bookings')
      .select('count')
      .limit(1)

    if (bookingsError) {
      if (bookingsError.code === '42P01') {
        console.log('   ⚠️  Bookings table not found. Please run migrations.')
      } else {
        throw bookingsError
      }
    } else {
      console.log('   ✅ Bookings table exists')
    }

    // Test 2: Check if waitlist table exists
    console.log('2. Checking waitlist table...')
    const { data: waitlist, error: waitlistError } = await supabase
      .from('waitlist')
      .select('count')
      .limit(1)

    if (waitlistError) {
      if (waitlistError.code === '42P01') {
        console.log('   ⚠️  Waitlist table not found. Please run migrations.')
      } else {
        throw waitlistError
      }
    } else {
      console.log('   ✅ Waitlist table exists')
    }

    // Test 3: Test a simple query
    console.log('3. Testing query capability...')
    const { count, error: countError } = await supabase
      .from('bookings')
      .select('*', { count: 'exact', head: true })

    if (countError && countError.code !== '42P01') {
      throw countError
    }

    console.log(`   ✅ Query successful (${count || 0} bookings found)`)
    console.log('\n✅ All connection tests passed!')
  } catch (error: any) {
    console.error('\n❌ Connection test failed:')
    console.error(error.message)
    if (error.code) {
      console.error(`Error code: ${error.code}`)
    }
    process.exit(1)
  }
}

testConnection()

