const VOICE_ENDINGS = [
  ".ogg",
  ".opus",
  ".mp3",
  ".m4a",
  ".wav",
  ".webm",
  ".flac",
];

// Phones hide some voice notes unless "audio/*" is listed too.
export const acceptedFiles = [
  ".pdf",
  ".txt",
  ".eml",
  ...VOICE_ENDINGS,
  "audio/*",
].join(",");

export function isVoiceNote({ name, type }: File) {
  return (
    type.startsWith("audio/") ||
    VOICE_ENDINGS.some((ending) => name.toLowerCase().endsWith(ending))
  );
}
