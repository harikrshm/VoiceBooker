/**
 * Unit tests for Google Service Account authentication
 */

import {
  loadServiceAccountCredentials,
  validateServiceAccountCredentials,
  getServiceAccountEmail,
  initializeServiceAccount,
  isServiceAccountConfigured,
  ServiceAccountCredentials,
} from './googleServiceAccount'

// Mock environment variables
const originalEnv = process.env

describe('googleServiceAccount', () => {
  beforeEach(() => {
    // Reset environment variables
    process.env = { ...originalEnv }
  })

  afterEach(() => {
    process.env = originalEnv
  })

  const mockCredentials: ServiceAccountCredentials = {
    type: 'service_account',
    project_id: 'test-project',
    private_key_id: 'test-key-id',
    private_key: '-----BEGIN PRIVATE KEY-----\nMOCK_PRIVATE_KEY\n-----END PRIVATE KEY-----\n',
    client_email: 'test@test-project.iam.gserviceaccount.com',
    client_id: '123456789',
    auth_uri: 'https://accounts.google.com/o/oauth2/auth',
    token_uri: 'https://oauth2.googleapis.com/token',
    auth_provider_x509_cert_url: 'https://www.googleapis.com/oauth2/v1/certs',
    client_x509_cert_url: 'https://www.googleapis.com/robot/v1/metadata/x509/test%40test-project.iam.gserviceaccount.com',
  }

  describe('loadServiceAccountCredentials', () => {
    it('should load credentials from JSON string in environment variable', () => {
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = 'test@test-project.iam.gserviceaccount.com'
      process.env.GOOGLE_SERVICE_ACCOUNT_KEY = JSON.stringify(mockCredentials)

      const credentials = loadServiceAccountCredentials()

      expect(credentials.client_email).toBe('test@test-project.iam.gserviceaccount.com')
      expect(credentials.project_id).toBe('test-project')
    })

    it('should throw error if GOOGLE_SERVICE_ACCOUNT_EMAIL is missing', () => {
      delete process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
      process.env.GOOGLE_SERVICE_ACCOUNT_KEY = JSON.stringify(mockCredentials)

      expect(() => {
        loadServiceAccountCredentials()
      }).toThrow('Missing GOOGLE_SERVICE_ACCOUNT_EMAIL')
    })

    it('should throw error if GOOGLE_SERVICE_ACCOUNT_KEY is missing', () => {
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = 'test@test-project.iam.gserviceaccount.com'
      delete process.env.GOOGLE_SERVICE_ACCOUNT_KEY

      expect(() => {
        loadServiceAccountCredentials()
      }).toThrow('Missing GOOGLE_SERVICE_ACCOUNT_KEY')
    })

    it('should throw error for invalid JSON', () => {
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = 'test@test-project.iam.gserviceaccount.com'
      process.env.GOOGLE_SERVICE_ACCOUNT_KEY = 'invalid-json'

      expect(() => {
        loadServiceAccountCredentials()
      }).toThrow('Failed to load service account credentials')
    })

    it('should throw error if credentials missing client_email', () => {
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = 'test@test-project.iam.gserviceaccount.com'
      const invalidCreds = { ...mockCredentials }
      delete (invalidCreds as any).client_email
      process.env.GOOGLE_SERVICE_ACCOUNT_KEY = JSON.stringify(invalidCreds)

      expect(() => {
        loadServiceAccountCredentials()
      }).toThrow('missing client_email or private_key')
    })
  })

  describe('validateServiceAccountCredentials', () => {
    it('should validate correct credentials', () => {
      const result = validateServiceAccountCredentials(mockCredentials)
      expect(result).toBe(true)
    })

    it('should throw error for missing required field', () => {
      const invalidCreds = { ...mockCredentials }
      delete (invalidCreds as any).client_email

      expect(() => {
        validateServiceAccountCredentials(invalidCreds)
      }).toThrow('Missing required field')
    })

    it('should throw error for invalid email format', () => {
      const invalidCreds = { ...mockCredentials, client_email: 'invalid-email' }

      expect(() => {
        validateServiceAccountCredentials(invalidCreds)
      }).toThrow('Invalid service account email format')
    })

    it('should throw error for invalid private key format', () => {
      const invalidCreds = { ...mockCredentials, private_key: 'invalid-key' }

      expect(() => {
        validateServiceAccountCredentials(invalidCreds)
      }).toThrow('Invalid private key format')
    })
  })

  describe('getServiceAccountEmail', () => {
    it('should return service account email from environment', () => {
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = 'test@test-project.iam.gserviceaccount.com'

      const email = getServiceAccountEmail()

      expect(email).toBe('test@test-project.iam.gserviceaccount.com')
    })

    it('should throw error if environment variable is not set', () => {
      delete process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL

      expect(() => {
        getServiceAccountEmail()
      }).toThrow('GOOGLE_SERVICE_ACCOUNT_EMAIL environment variable not set')
    })
  })

  describe('initializeServiceAccount', () => {
    it('should initialize and validate credentials', () => {
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = 'test@test-project.iam.gserviceaccount.com'
      process.env.GOOGLE_SERVICE_ACCOUNT_KEY = JSON.stringify(mockCredentials)

      const credentials = initializeServiceAccount()

      expect(credentials.client_email).toBe('test@test-project.iam.gserviceaccount.com')
    })

    it('should throw error for invalid credentials', () => {
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = 'test@test-project.iam.gserviceaccount.com'
      process.env.GOOGLE_SERVICE_ACCOUNT_KEY = 'invalid-json'

      expect(() => {
        initializeServiceAccount()
      }).toThrow(/Failed to initialize Google Service Account/)
    })
  })

  describe('isServiceAccountConfigured', () => {
    it('should return true if all environment variables are set', () => {
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = 'test@test-project.iam.gserviceaccount.com'
      process.env.GOOGLE_SERVICE_ACCOUNT_KEY = JSON.stringify(mockCredentials)

      const configured = isServiceAccountConfigured()

      expect(configured).toBe(true)
    })

    it('should return false if email is missing', () => {
      delete process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL
      process.env.GOOGLE_SERVICE_ACCOUNT_KEY = JSON.stringify(mockCredentials)

      const configured = isServiceAccountConfigured()

      expect(configured).toBe(false)
    })

    it('should return false if key is missing', () => {
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = 'test@test-project.iam.gserviceaccount.com'
      delete process.env.GOOGLE_SERVICE_ACCOUNT_KEY

      const configured = isServiceAccountConfigured()

      expect(configured).toBe(false)
    })

    it('should return false if email is empty string', () => {
      process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = ''
      process.env.GOOGLE_SERVICE_ACCOUNT_KEY = JSON.stringify(mockCredentials)

      const configured = isServiceAccountConfigured()

      expect(configured).toBe(false)
    })
  })
})

