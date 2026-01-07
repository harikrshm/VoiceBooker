/**
 * Voice Agent Types
 * 
 * Defines TypeScript types for voice agent functionality including:
 * - WebSocket message protocols (STT/TTS)
 * - Audio formats and specifications
 * - Voice interface states
 */

/**
 * Voice interface states
 */
export type VoiceState = 'listening' | 'speaking' | 'error' | 'processing'

/**
 * Audio format specifications
 */
export interface AudioFormat {
  sampleRate: number
  bitDepth: number
  channels: number
  format: 'wav' | 'mp3' | 'm4a'
}

/**
 * STT audio input format (16kHz, 16-bit, mono, WAV)
 */
export const STT_AUDIO_FORMAT: AudioFormat = {
  sampleRate: 16000,
  bitDepth: 16,
  channels: 1,
  format: 'wav',
}

/**
 * TTS audio output format (48kHz, 16-bit, mono, WAV)
 */
export const TTS_AUDIO_FORMAT: AudioFormat = {
  sampleRate: 48000,
  bitDepth: 16,
  channels: 1,
  format: 'wav',
}

/**
 * WebSocket message types
 */
export type WebSocketMessageType = 
  | 'stt_request'
  | 'stt_response'
  | 'tts_request'
  | 'tts_response'
  | 'error'
  | 'connection_established'
  // New streaming message types for Speech Gateway
  | 'audio_chunk'
  | 'partial_transcript'
  | 'final_transcript'
  | 'tts_audio_chunk'

/**
 * Base WebSocket message structure
 */
export interface BaseWebSocketMessage {
  type: WebSocketMessageType
  sessionId: string
}

/**
 * STT Request message (Client → Server)
 */
export interface STTRequestMessage extends BaseWebSocketMessage {
  type: 'stt_request'
  audio: string // base64 encoded PCM audio
  format: 'audio/wav'
  sampleRate: number
  chunkIndex: number
}

/**
 * STT Response message (Server → Client)
 */
export interface STTResponseMessage extends BaseWebSocketMessage {
  type: 'stt_response'
  transcription: string
  chunkIndex: number
  isFinal: boolean
}

/**
 * TTS Request message (Client → Server)
 */
export interface TTSRequestMessage extends BaseWebSocketMessage {
  type: 'tts_request'
  text: string
  voice?: string // Default: 'alloy'
}

/**
 * TTS Response message (Server → Client)
 */
export interface TTSResponseMessage extends BaseWebSocketMessage {
  type: 'tts_response'
  audio: string // base64 encoded audio stream
  format: 'audio/wav' | 'audio/mpeg'
  sampleRate: number
}

/**
 * Error message (Server ↔ Client)
 */
export interface ErrorMessage extends BaseWebSocketMessage {
  type: 'error'
  error: string
  details?: string
}

/**
 * Connection established message (Server → Client)
 */
export interface ConnectionEstablishedMessage extends BaseWebSocketMessage {
  type: 'connection_established'
  message: string
}

/**
 * Connection status message (Server → Client)
 */
export interface ConnectionStatusMessage {
  type: 'connection_status'
  status: 'connected' | 'disconnected' | 'reconnecting'
  message?: string
}

/**
 * Processing status message (Server → Client)
 */
export interface ProcessingStatusMessage extends BaseWebSocketMessage {
  type: 'processing_status'
  status: 'started' | 'in_progress' | 'completed'
  stage: 'stt' | 'llm' | 'tts'
  message?: string
}

/**
 * Audio chunk message (Client → Server) - for Speech Gateway streaming
 */
export interface AudioChunkMessage extends BaseWebSocketMessage {
  type: 'audio_chunk'
  audio: string // base64 encoded PCM audio
  sampleRate: number
  channels: number
}

/**
 * Partial transcript message (Server → Client) - real-time transcription feedback
 */
export interface PartialTranscriptMessage extends BaseWebSocketMessage {
  type: 'partial_transcript'
  text: string
  confidence?: number
}

/**
 * Final transcript message (Server → Client) - complete transcription
 */
export interface FinalTranscriptMessage extends BaseWebSocketMessage {
  type: 'final_transcript'
  text: string
  confidence?: number
}

/**
 * TTS audio chunk message (Server → Client) - streaming TTS audio
 */
export interface TTSAudioChunkMessage extends BaseWebSocketMessage {
  type: 'tts_audio_chunk'
  audio: string // base64 encoded audio chunk
  isComplete: boolean
  format?: 'audio/mpeg' | 'audio/pcm'
}

/**
 * Union type for all WebSocket messages
 */
export type WebSocketMessage =
  | STTRequestMessage
  | STTResponseMessage
  | TTSRequestMessage
  | TTSResponseMessage
  | ErrorMessage
  | ConnectionEstablishedMessage
  | ConnectionStatusMessage
  | ProcessingStatusMessage
  // New Speech Gateway message types
  | AudioChunkMessage
  | PartialTranscriptMessage
  | FinalTranscriptMessage
  | TTSAudioChunkMessage

/**
 * Audio chunk metadata
 */
export interface AudioChunk {
  data: ArrayBuffer | Float32Array
  timestamp: number
  sampleRate: number
  duration: number // in milliseconds
}

/**
 * Audio buffer configuration
 */
export interface AudioBufferConfig {
  inputBufferSize: number // milliseconds (200-300ms for STT)
  outputBufferSize: number // milliseconds (2-3 seconds for TTS)
  maxBufferSize: number // maximum buffer size to prevent overflow
  minBufferSize: number // minimum buffer size to prevent underflow
}

/**
 * Default audio buffer configuration
 */
export const DEFAULT_AUDIO_BUFFER_CONFIG: AudioBufferConfig = {
  inputBufferSize: 250, // 200-300ms average
  outputBufferSize: 2500, // 2-3 seconds average
  maxBufferSize: 10000, // 10 seconds max
  minBufferSize: 500, // 500ms minimum
}

/**
 * Voice activity detection result
 */
export interface VADResult {
  hasSpeech: boolean
  confidence: number // 0-1
  energy: number
}

/**
 * Microphone permission state
 */
export type MicrophonePermission = 'granted' | 'denied' | 'prompt' | 'unknown'

/**
 * Audio processing error types
 */
export type AudioProcessingError = 
  | 'microphone_permission_denied'
  | 'microphone_not_available'
  | 'audio_context_failed'
  | 'encoding_failed'
  | 'decoding_failed'
  | 'buffer_overflow'
  | 'buffer_underflow'
  | 'unknown_error'

