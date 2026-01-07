/**
 * Email Templates
 * 
 * Generates HTML email templates for various booking-related notifications.
 * All templates accept Booking objects from Supabase and format them for display.
 * 
 * Templates:
 * - Booking confirmation
 * - Reschedule confirmation
 * - Cancellation confirmation
 * - Waitlist notification
 */

import { Booking } from '../lib/supabase'
import { formatDateTimeForEmail } from '../utils/dateTimeConverter'

/**
 * Generate booking confirmation email
 * 
 * @param booking - Booking object from Supabase query
 * @returns Object with subject and HTML body
 */
export function generateBookingConfirmationEmail(booking: Booking): {
  subject: string
  htmlBody: string
} {
  const { booking_code, topic, date, time } = booking
  
  // Format date and time for email display
  const { formattedDate, formattedTime } = formatDateTimeForEmail(date, time)
  
  const subject = `Appointment Confirmed - ${booking_code}`
  
  const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #2c3e50;">Appointment Confirmed</h2>
  
  <p>Dear Valued Client,</p>
  
  <p>Your appointment has been confirmed! Please find the details below:</p>
  
  <div style="background-color: #f8f9fa; padding: 15px; border-radius: 5px; margin: 20px 0;">
    <p style="margin: 5px 0;"><strong>Booking Code:</strong> ${booking_code}</p>
    <p style="margin: 5px 0;"><strong>Topic:</strong> ${topic}</p>
    <p style="margin: 5px 0;"><strong>Date:</strong> ${formattedDate}</p>
    <p style="margin: 5px 0;"><strong>Time:</strong> ${formattedTime}</p>
    <p style="margin: 5px 0;"><strong>Duration:</strong> 30 minutes</p>
  </div>
  
  <p><strong>Please keep this booking code (${booking_code}) for your records.</strong></p>
  
  <p>If you need to reschedule or cancel your appointment, please contact us using your booking code.</p>
  
  <p>Thank you for using VoiceBooker.</p>
  
  <p style="margin-top: 30px; color: #7f8c8d; font-size: 12px;">
    This is an automated confirmation email. Please do not reply to this email.
  </p>
</body>
</html>
  `.trim()
  
  return { subject, htmlBody }
}

/**
 * Generate reschedule confirmation email
 * 
 * @param newBooking - New booking object from Supabase query
 * @param oldBooking - Old booking object from Supabase query
 * @returns Object with subject and HTML body
 */
export function generateRescheduleConfirmationEmail(
  newBooking: Booking,
  oldBooking: Booking
): {
  subject: string
  htmlBody: string
} {
  const { booking_code, topic } = newBooking
  
  // Format old and new date/time for display
  const oldDateTime = formatDateTimeForEmail(oldBooking.date, oldBooking.time)
  const newDateTime = formatDateTimeForEmail(newBooking.date, newBooking.time)
  
  const subject = `Appointment Rescheduled - ${booking_code}`
  
  const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #2c3e50;">Appointment Rescheduled</h2>
  
  <p>Dear Valued Client,</p>
  
  <p>Your appointment has been rescheduled. Please find the updated details below:</p>
  
  <div style="background-color: #fff3cd; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #ffc107;">
    <h3 style="margin-top: 0; color: #856404;">Previous Appointment</h3>
    <p style="margin: 5px 0;"><strong>Date:</strong> ${oldDateTime.formattedDate}</p>
    <p style="margin: 5px 0;"><strong>Time:</strong> ${oldDateTime.formattedTime}</p>
  </div>
  
  <div style="background-color: #d4edda; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #28a745;">
    <h3 style="margin-top: 0; color: #155724;">New Appointment</h3>
    <p style="margin: 5px 0;"><strong>Booking Code:</strong> ${booking_code}</p>
    <p style="margin: 5px 0;"><strong>Topic:</strong> ${topic}</p>
    <p style="margin: 5px 0;"><strong>Date:</strong> ${newDateTime.formattedDate}</p>
    <p style="margin: 5px 0;"><strong>Time:</strong> ${newDateTime.formattedTime}</p>
    <p style="margin: 5px 0;"><strong>Duration:</strong> 30 minutes</p>
  </div>
  
  <p><strong>Please keep this booking code (${booking_code}) for your records.</strong></p>
  
  <p>Thank you for using VoiceBooker.</p>
  
  <p style="margin-top: 30px; color: #7f8c8d; font-size: 12px;">
    This is an automated confirmation email. Please do not reply to this email.
  </p>
</body>
</html>
  `.trim()
  
  return { subject, htmlBody }
}

/**
 * Generate cancellation confirmation email
 * 
 * @param booking - Cancelled booking object from Supabase query
 * @returns Object with subject and HTML body
 */
export function generateCancellationConfirmationEmail(booking: Booking): {
  subject: string
  htmlBody: string
} {
  const { booking_code, topic, date, time } = booking
  
  // Format date and time for email display
  const { formattedDate, formattedTime } = formatDateTimeForEmail(date, time)
  
  const subject = `Appointment Cancelled - ${booking_code}`
  
  const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #2c3e50;">Appointment Cancelled</h2>
  
  <p>Dear Valued Client,</p>
  
  <p>Your appointment has been cancelled as requested. Details of the cancelled appointment:</p>
  
  <div style="background-color: #f8d7da; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #dc3545;">
    <p style="margin: 5px 0;"><strong>Booking Code:</strong> ${booking_code}</p>
    <p style="margin: 5px 0;"><strong>Topic:</strong> ${topic}</p>
    <p style="margin: 5px 0;"><strong>Date:</strong> ${formattedDate}</p>
    <p style="margin: 5px 0;"><strong>Time:</strong> ${formattedTime}</p>
  </div>
  
  <p>If you need to book a new appointment, please contact us.</p>
  
  <p>Thank you for using VoiceBooker.</p>
  
  <p style="margin-top: 30px; color: #7f8c8d; font-size: 12px;">
    This is an automated confirmation email. Please do not reply to this email.
  </p>
</body>
</html>
  `.trim()
  
  return { subject, htmlBody }
}

/**
 * Generate waitlist notification email
 * 
 * Sent when a slot becomes available and user is auto-booked from waitlist.
 * 
 * @param booking - Auto-booked booking object from Supabase query
 * @returns Object with subject and HTML body
 */
export function generateWaitlistNotificationEmail(booking: Booking): {
  subject: string
  htmlBody: string
} {
  const { booking_code, topic, date, time } = booking
  
  // Format date and time for email display
  const { formattedDate, formattedTime } = formatDateTimeForEmail(date, time)
  
  const subject = `Slot Available - Your Waitlist Request`
  
  const htmlBody = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <h2 style="color: #2c3e50;">Slot Available - Appointment Confirmed</h2>
  
  <p>Dear Valued Client,</p>
  
  <p>Great news! A slot has become available and we've automatically booked your appointment from the waitlist.</p>
  
  <div style="background-color: #d1ecf1; padding: 15px; border-radius: 5px; margin: 20px 0; border-left: 4px solid #17a2b8;">
    <p style="margin: 5px 0;"><strong>Booking Code:</strong> ${booking_code}</p>
    <p style="margin: 5px 0;"><strong>Topic:</strong> ${topic}</p>
    <p style="margin: 5px 0;"><strong>Date:</strong> ${formattedDate}</p>
    <p style="margin: 5px 0;"><strong>Time:</strong> ${formattedTime}</p>
    <p style="margin: 5px 0;"><strong>Duration:</strong> 30 minutes</p>
  </div>
  
  <p><strong>Please keep this booking code (${booking_code}) for your records.</strong></p>
  
  <p>If you need to reschedule or cancel this appointment, please contact us using your booking code.</p>
  
  <p>Thank you for using VoiceBooker.</p>
  
  <p style="margin-top: 30px; color: #7f8c8d; font-size: 12px;">
    This is an automated confirmation email. Please do not reply to this email.
  </p>
</body>
</html>
  `.trim()
  
  return { subject, htmlBody }
}

