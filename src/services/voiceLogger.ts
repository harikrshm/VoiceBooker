/**
 * Voice Logger Service
 * 
 * Service for logging voice conversation transcriptions to Supabase database.
 * Stores user inputs (STT output) and agent responses (before TTS) in voice_logs table.
 * 
 * Logging is non-blocking - errors are logged but don't interrupt the conversation flow.
 */

import { supabase } from '@/lib/supabase'
import { VoiceLog } from '@/lib/supabase'

/**
 * Voice Logger Configuration
 */
export interface VoiceLoggerConfig {
  enabled: boolean // Enable/disable logging
  sessionTimeout?: number // Session timeout in milliseconds (default: 30 minutes)
}

/**
 * Voice Logger Service Class
 */
export class VoiceLogger {
  private config: VoiceLoggerConfig
  private currentSessionId: string | null = null
  private sessionStartTime: Date | null = null

  constructor(config: Partial<VoiceLoggerConfig> = {}) {
    this.config = {
      enabled: true,
      sessionTimeout: 30 * 60 * 1000, // 30 minutes
      ...config,
    }
  }

  /**
   * Generate a new session ID
   * 
   * @returns New session ID (UUID)
   */
  generateSessionId(): string {
    // Use crypto.randomUUID if available, otherwise generate a simple UUID
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID()
    }
    
    // Fallback UUID generation
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0
      const v = c === 'x' ? r : (r & 0x3) | 0x8
      return v.toString(16)
    })
  }

  /**
   * Start a new logging session
   * 
   * @param sessionId - Optional session ID (will generate if not provided)
   * @returns Session ID
   */
  startSession(sessionId?: string): string {
    if (sessionId) {
      this.currentSessionId = sessionId
    } else {
      this.currentSessionId = this.generateSessionId()
    }
    
    this.sessionStartTime = new Date()
    return this.currentSessionId
  }

  /**
   * Get current session ID
   * 
   * @returns Current session ID or null if no session active
   */
  getCurrentSessionId(): string | null {
    // Check if session has timed out
    if (this.currentSessionId && this.sessionStartTime) {
      const elapsed = Date.now() - this.sessionStartTime.getTime()
      if (elapsed > (this.config.sessionTimeout || 30 * 60 * 1000)) {
        // Session expired, start new one
        this.startSession()
      }
    } else if (!this.currentSessionId) {
      // No session active, start one
      this.startSession()
    }

    return this.currentSessionId
  }

  /**
   * Log user transcription (STT output)
   * 
   * @param transcription - User's transcribed speech
   * @param sessionId - Optional session ID (uses current session if not provided)
   * @returns Promise resolving when log entry is created (or rejected silently on error)
   */
  async logUserTranscription(
    transcription: string,
    sessionId?: string
  ): Promise<void> {
    if (!this.config.enabled) {
      return
    }

    if (!transcription || transcription.trim() === '') {
      return // Don't log empty transcriptions
    }

    const logSessionId = sessionId || this.getCurrentSessionId()
    if (!logSessionId) {
      console.warn('VoiceLogger: No active session, cannot log user transcription')
      return
    }

    try {
      const { error } = await supabase
        .from('voice_logs')
        .insert({
          session_id: logSessionId,
          role: 'user',
          transcription: transcription.trim(),
          timestamp: new Date().toISOString(),
        })

      if (error) {
        console.error('VoiceLogger: Failed to log user transcription:', error)
        // Non-blocking - don't throw error
      }
    } catch (error) {
      console.error('VoiceLogger: Error logging user transcription:', error)
      // Non-blocking - don't throw error
    }
  }

  /**
   * Log agent response (before TTS)
   * 
   * @param response - Agent's text response
   * @param sessionId - Optional session ID (uses current session if not provided)
   * @returns Promise resolving when log entry is created (or rejected silently on error)
   */
  async logAgentResponse(
    response: string,
    sessionId?: string
  ): Promise<void> {
    if (!this.config.enabled) {
      return
    }

    if (!response || response.trim() === '') {
      return // Don't log empty responses
    }

    const logSessionId = sessionId || this.getCurrentSessionId()
    if (!logSessionId) {
      console.warn('VoiceLogger: No active session, cannot log agent response')
      return
    }

    try {
      const { error } = await supabase
        .from('voice_logs')
        .insert({
          session_id: logSessionId,
          role: 'agent',
          transcription: response.trim(),
          timestamp: new Date().toISOString(),
        })

      if (error) {
        console.error('VoiceLogger: Failed to log agent response:', error)
        // Non-blocking - don't throw error
      }
    } catch (error) {
      console.error('VoiceLogger: Error logging agent response:', error)
      // Non-blocking - don't throw error
    }
  }

  /**
   * Log both user transcription and agent response in a single transaction
   * 
   * @param userTranscription - User's transcribed speech
   * @param agentResponse - Agent's text response
   * @param sessionId - Optional session ID (uses current session if not provided)
   * @returns Promise resolving when log entries are created
   */
  async logConversationTurn(
    userTranscription: string,
    agentResponse: string,
    sessionId?: string
  ): Promise<void> {
    if (!this.config.enabled) {
      return
    }

    const logSessionId = sessionId || this.getCurrentSessionId()
    if (!logSessionId) {
      console.warn('VoiceLogger: No active session, cannot log conversation turn')
      return
    }

    try {
      const timestamp = new Date().toISOString()
      const entries = []

      if (userTranscription && userTranscription.trim() !== '') {
        entries.push({
          session_id: logSessionId,
          role: 'user',
          transcription: userTranscription.trim(),
          timestamp,
        })
      }

      if (agentResponse && agentResponse.trim() !== '') {
        entries.push({
          session_id: logSessionId,
          role: 'agent',
          transcription: agentResponse.trim(),
          timestamp,
        })
      }

      if (entries.length > 0) {
        const { error } = await supabase
          .from('voice_logs')
          .insert(entries)

        if (error) {
          console.error('VoiceLogger: Failed to log conversation turn:', error)
        }
      }
    } catch (error) {
      console.error('VoiceLogger: Error logging conversation turn:', error)
      // Non-blocking - don't throw error
    }
  }

  /**
   * Get conversation history for a session
   * 
   * @param sessionId - Session ID
   * @returns Promise resolving to array of voice logs
   */
  async getConversationHistory(sessionId: string): Promise<VoiceLog[]> {
    try {
      const { data, error } = await supabase
        .from('voice_logs')
        .select('*')
        .eq('session_id', sessionId)
        .order('timestamp', { ascending: true })

      if (error) {
        console.error('VoiceLogger: Failed to get conversation history:', error)
        return []
      }

      return data || []
    } catch (error) {
      console.error('VoiceLogger: Error getting conversation history:', error)
      return []
    }
  }

  /**
   * End current session
   */
  endSession(): void {
    this.currentSessionId = null
    this.sessionStartTime = null
  }

  /**
   * Enable logging
   */
  enable(): void {
    this.config.enabled = true
  }

  /**
   * Disable logging
   */
  disable(): void {
    this.config.enabled = false
  }

  /**
   * Check if logging is enabled
   */
  isEnabled(): boolean {
    return this.config.enabled
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<VoiceLoggerConfig>): void {
    this.config = { ...this.config, ...config }
  }
}

/**
 * Create a default voice logger instance
 * 
 * @returns VoiceLogger with default configuration
 */
export function createVoiceLogger(): VoiceLogger {
  return new VoiceLogger()
}

/**
 * Global voice logger instance (singleton)
 * Can be used across the application
 */
let globalVoiceLogger: VoiceLogger | null = null

/**
 * Get or create global voice logger instance
 * 
 * @returns Global VoiceLogger instance
 */
export function getGlobalVoiceLogger(): VoiceLogger {
  if (!globalVoiceLogger) {
    globalVoiceLogger = createVoiceLogger()
  }
  return globalVoiceLogger
}

