/**
 * Email Service with Gmail SMTP (Nodemailer)
 * 
 * Handles sending emails via Gmail SMTP using Nodemailer library
 * with app password authentication.
 * 
 * This service:
 * - Sends HTML-formatted emails using Gmail SMTP (smtp.gmail.com)
 * - Uses Gmail account with app password for authentication
 * - Implements retry logic for failed operations
 * - Accepts Booking objects from Supabase as input
 * - Never throws exceptions that would block booking operations
 * 
 * NOTE: Server-only service. Cannot be used in client components.
 * Use API routes (/api/booking/*) to access this functionality.
 */

import { Booking } from '../lib/supabase'
import nodemailer from 'nodemailer'

/**
 * Get Gmail SMTP configuration from environment variables
 * 
 * @returns Nodemailer transporter configuration
 * @throws Error if required environment variables are missing
 */
function getGmailTransporterConfig() {
  const GMAIL_USER = process.env.GMAIL_USER
  const GMAIL_APP_PASSWORD = process.env.GMAIL_APP_PASSWORD

  if (!GMAIL_USER) {
    throw new Error(
      'Missing GMAIL_USER environment variable. Please set it in .env.local'
    )
  }

  if (!GMAIL_APP_PASSWORD) {
    throw new Error(
      'Missing GMAIL_APP_PASSWORD environment variable. Please set it in .env.local'
    )
  }

  return {
    host: 'smtp.gmail.com',
    port: 587,
    secure: false, // true for 465, false for other ports
    auth: {
      user: GMAIL_USER,
      pass: GMAIL_APP_PASSWORD, // App password, not regular password
    },
  }
}

/**
 * Create Nodemailer transporter instance
 * 
 * @returns Configured Nodemailer transporter
 */
function createTransporter() {
  const config = getGmailTransporterConfig()
  return nodemailer.createTransport(config)
}

/**
 * Send email using Gmail SMTP via Nodemailer
 * 
 * @param booking - Booking object from Supabase (contains user_email)
 * @param subject - Email subject line
 * @param htmlBody - HTML email body
 * @param from - Optional sender email (defaults to GMAIL_USER)
 * @returns true if email sent successfully, false otherwise
 */
export async function sendEmail(
  booking: Booking,
  subject: string,
  htmlBody: string,
  from?: string
): Promise<boolean> {
  try {
    // Extract user email from booking
    const to = booking.user_email
    if (!to) {
      console.error('Booking missing user_email:', booking)
      return false
    }

    // Use provided from address or default to Gmail user
    const senderEmail = from || process.env.GMAIL_USER
    if (!senderEmail) {
      console.error('Missing GMAIL_USER environment variable')
      return false
    }

    // Create transporter
    const transporter = createTransporter()

    // Send email
    const info = await transporter.sendMail({
      from: senderEmail,
      to: to,
      subject: subject,
      html: htmlBody,
    })

    console.log(`✅ Email sent successfully to ${to}. Message ID: ${info.messageId}`)
    return true
  } catch (error) {
    console.error(`❌ Failed to send email to ${booking.user_email}:`, error)
    
    // Log detailed error for debugging
    if (error instanceof Error) {
      console.error('Error details:', error.message)
    }
    
    return false
  }
}

/**
 * Send email with retry logic
 * 
 * Attempts to send email, and if it fails, retries once immediately.
 * 
 * @param booking - Booking object from Supabase
 * @param subject - Email subject line
 * @param htmlBody - HTML email body
 * @param from - Optional sender email
 * @returns true if email sent successfully (on first try or retry), false otherwise
 */
export async function sendEmailWithRetry(
  booking: Booking,
  subject: string,
  htmlBody: string,
  from?: string
): Promise<boolean> {
  // First attempt
  const firstAttempt = await sendEmail(booking, subject, htmlBody, from)
  
  if (firstAttempt) {
    return true
  }

  // Retry once immediately
  console.log(`Retrying email send to ${booking.user_email}...`)
  const retryAttempt = await sendEmail(booking, subject, htmlBody, from)
  
  if (retryAttempt) {
    console.log(`✅ Email sent successfully on retry to ${booking.user_email}`)
    return true
  }

  console.error(`❌ Email failed after retry to ${booking.user_email}`)
  return false
}
