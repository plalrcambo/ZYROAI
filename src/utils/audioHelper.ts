export const ALLOWED_AUDIO_MIME_TYPES = [
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
  'audio/flac',
];

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024;

/**
 * Strips codec parameters (e.g. "audio/webm;codecs=opus" -> "audio/webm")
 * so server MIME checks and Gemini audio input accept standard types.
 */
export function normalizeAudioMimeType(rawMime: string): string {
  const base = (rawMime ?? '').split(';')[0].trim().toLowerCase();
  if (!base) return 'audio/webm';
  return base;
}

/**
 * Checks whether the normalized MIME type is safe and supported for transcription.
 */
export function isAllowedAudioMimeType(mimeType: string): boolean {
  const normalized = normalizeAudioMimeType(mimeType);
  return ALLOWED_AUDIO_MIME_TYPES.includes(normalized);
}

/**
 * Formats recording duration seconds into mm:ss display string.
 */
export function formatRecordingDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
