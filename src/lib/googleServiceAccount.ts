/**
 * Google Service Account Authentication
 * 
 * Handles authentication for Google APIs (Calendar) using service account
 * with direct access (no domain-wide delegation).
 * 
 * This module:
 * - Loads service account credentials from environment variables
 * - Provides authenticated clients for Google APIs
 * - Handles token refresh automatically
 * - Supports direct service account access (no user impersonation)
 * 
 * NOTE: This module uses Node.js 'fs' module and should only be used on the server.
 * For client-side usage, ensure services using this are called via API routes.
 */

// Mark as server-only to prevent client-side bundling
import 'server-only'

/**
 * Get service account email from environment
 */
function getServiceAccountEmailEnv(): string | undefined {
  return process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
}

/**
 * Get service account key from environment
 */
function getServiceAccountKeyEnv(): string | undefined {
  return process.env.GOOGLE_SERVICE_ACCOUNT_KEY
}


/**
 * Service account credentials structure
 */
export interface ServiceAccountCredentials {
  type: string
  project_id: string
  private_key_id: string
  private_key: string
  client_email: string
  client_id: string
  auth_uri: string
  token_uri: string
  auth_provider_x509_cert_url: string
  client_x509_cert_url: string
}

/**
 * Load service account credentials from environment variables
 * 
 * Supports:
 * - JSON file path (GOOGLE_SERVICE_ACCOUNT_KEY points to file)
 * - Base64 encoded JSON string
 * 
 * @returns ServiceAccountCredentials object
 * @throws Error if credentials are missing or invalid
 */
export function loadServiceAccountCredentials(): ServiceAccountCredentials {
  const GOOGLE_SERVICE_ACCOUNT_EMAIL = getServiceAccountEmailEnv()
  const GOOGLE_SERVICE_ACCOUNT_KEY = getServiceAccountKeyEnv()

  if (!GOOGLE_SERVICE_ACCOUNT_EMAIL) {
    throw new Error(
      'Missing GOOGLE_SERVICE_ACCOUNT_EMAIL environment variable. Please set it in .env.local'
    )
  }

  if (!GOOGLE_SERVICE_ACCOUNT_KEY) {
    throw new Error(
      'Missing GOOGLE_SERVICE_ACCOUNT_KEY environment variable. Please set it in .env.local'
    )
  }

  try {
    let credentialsJson: string

    // Check if GOOGLE_SERVICE_ACCOUNT_KEY is a file path or base64 encoded JSON
    if (GOOGLE_SERVICE_ACCOUNT_KEY.startsWith('{')) {
      // Direct JSON string
      credentialsJson = GOOGLE_SERVICE_ACCOUNT_KEY
    } else if (GOOGLE_SERVICE_ACCOUNT_KEY.startsWith('eyJ')) {
      // Base64 encoded JSON (starts with eyJ which is base64 for {" )
      // No fs needed for base64 decoding
      const buffer = Buffer.from(GOOGLE_SERVICE_ACCOUNT_KEY, 'base64')
      credentialsJson = buffer.toString('utf-8')
    } else {
      // File path - only available on server
      if (typeof window !== 'undefined') {
        throw new Error('File path service account keys are only supported on the server. Use JSON string or base64 encoded JSON instead.')
      }
      
      // Lazy load fs only when needed (server-side only)
      // Use Function constructor to create a truly dynamic require that webpack can't analyze
      let fs: any = null
      let path: any = null
      
      try {
        // Create require function dynamically - webpack can't statically analyze this
        const dynamicRequire = new Function('moduleName', 'return require(moduleName)')
        fs = dynamicRequire('fs')
        path = dynamicRequire('path')
      } catch (err) {
        // If require fails, we're likely on the client side
        throw new Error('fs and path modules are only available on the server. Use JSON string or base64 encoded JSON for service account key instead.')
      }
      
      if (!fs || !path) {
        throw new Error('fs and path modules are only available on the server. Use JSON string or base64 encoded JSON for service account key instead.')
      }
      const keyPath = path.resolve(process.cwd(), GOOGLE_SERVICE_ACCOUNT_KEY)
      
      if (!fs.existsSync(keyPath)) {
        throw new Error(`Service account key file not found: ${keyPath}`)
      }
      
      credentialsJson = fs.readFileSync(keyPath, 'utf-8')
    }

    const credentials: ServiceAccountCredentials = JSON.parse(credentialsJson)

    // Validate required fields
    if (!credentials.client_email || !credentials.private_key) {
      throw new Error('Invalid service account credentials: missing client_email or private_key')
    }

    // Verify email matches environment variable
    if (credentials.client_email !== GOOGLE_SERVICE_ACCOUNT_EMAIL) {
      console.warn(
        `Service account email mismatch: environment variable (${GOOGLE_SERVICE_ACCOUNT_EMAIL}) != credentials file (${credentials.client_email})`
      )
    }

    return credentials
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`Failed to load service account credentials: ${error.message}`)
    }
    throw new Error('Failed to load service account credentials: Unknown error')
  }
}

/**
 * Validate service account credentials
 * 
 * @param credentials - Service account credentials to validate
 * @returns true if valid, throws error if invalid
 */
export function validateServiceAccountCredentials(
  credentials: ServiceAccountCredentials
): boolean {
  const requiredFields = [
    'type',
    'project_id',
    'private_key_id',
    'private_key',
    'client_email',
    'client_id',
    'token_uri',
  ]

  for (const field of requiredFields) {
    if (!credentials[field as keyof ServiceAccountCredentials]) {
      throw new Error(`Missing required field in service account credentials: ${field}`)
    }
  }

  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(credentials.client_email)) {
    throw new Error(`Invalid service account email format: ${credentials.client_email}`)
  }

  // Validate private key format (should start with -----BEGIN PRIVATE KEY-----)
  if (!credentials.private_key.includes('BEGIN PRIVATE KEY')) {
    throw new Error('Invalid private key format in service account credentials')
  }

  return true
}

/**
 * Get service account email from credentials
 * 
 * @returns Service account email address
 */
export function getServiceAccountEmail(): string {
  const email = getServiceAccountEmailEnv()
  if (!email) {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_EMAIL environment variable not set')
  }
  return email
}


/**
 * Initialize service account (validate credentials on startup)
 * 
 * This function should be called at application startup to validate credentials.
 * 
 * @returns ServiceAccountCredentials if valid
 * @throws Error if credentials are invalid or missing
 */
export function initializeServiceAccount(): ServiceAccountCredentials {
  try {
    const credentials = loadServiceAccountCredentials()
    validateServiceAccountCredentials(credentials)
    
    console.log(`✅ Google Service Account initialized: ${credentials.client_email}`)
    
    return credentials
  } catch (error) {
    console.error('❌ Failed to initialize Google Service Account:', error)
    if (error instanceof Error && error.message.includes('Failed to load service account credentials')) {
      throw new Error(`Failed to initialize Google Service Account: ${error.message}`)
    }
    throw error
  }
}

/**
 * Normalize private key format for OpenSSL compatibility
 * 
 * Converts escaped newlines (\n) to actual newline characters.
 * Required for Node.js 17+ with OpenSSL 3.0+ which has stricter key format validation.
 * 
 * @param privateKey - Private key string (may contain \n escape sequences)
 * @returns Normalized private key with actual newlines
 */
function normalizePrivateKey(privateKey: string): string {
  // Replace escaped newlines with actual newlines
  // Handles both \n (from JSON) and \\n (double-escaped) cases
  return privateKey.replace(/\\n/g, '\n')
}

/**
 * Get Google Calendar API client using service account
 * 
 * Creates a client with service account authentication (no user impersonation).
 * Used for direct access to shared calendar.
 * 
 * @returns Authenticated Google Calendar API client
 */
export async function getGoogleCalendarClient(): Promise<any> {
  try {
    const { google } = await import('googleapis')
    
    const credentials = loadServiceAccountCredentials()
    
    // Normalize private key format for OpenSSL compatibility
    // JSON files store newlines as \n escape sequences, but OpenSSL needs actual newlines
    const normalizedPrivateKey = normalizePrivateKey(credentials.private_key)
    
    // Create JWT client for service account (no user impersonation)
    const auth = new google.auth.JWT({
      email: credentials.client_email,
      key: normalizedPrivateKey,
      scopes: ['https://www.googleapis.com/auth/calendar.events'],
      // No subject parameter - direct service account access
    })

    const calendarClient = google.calendar({ version: 'v3', auth })
    return calendarClient
  } catch (error) {
    console.error('Error initializing Google Calendar client:', error)
    throw new Error(`Failed to initialize Google Calendar client: ${error instanceof Error ? error.message : 'Unknown error'}`)
  }
}

/**
 * Check if service account is properly configured
 * 
 * @returns true if all required environment variables are set
 */
export function isServiceAccountConfigured(): boolean {
  const email = getServiceAccountEmailEnv()
  const key = getServiceAccountKeyEnv()
  return !!(
    email &&
    key &&
    email.trim() !== '' &&
    key.trim() !== ''
  )
}

