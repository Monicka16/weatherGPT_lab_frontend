// F9: read-aloud helpers built on the browser's speechSynthesis API.
// No audio leaves the device; voices come from the OS/browser.

/** Turn the markdown reply into plain text that sounds natural when spoken. */
export function stripForSpeech(md: string): string {
  return (md || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s*[-+*]\s+/gm, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** Voices load asynchronously in Chrome, so wait for voiceschanged (max ~1.5 s). */
function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  return new Promise((resolve) => {
    const have = window.speechSynthesis.getVoices();
    if (have.length) return resolve(have);
    const done = () => resolve(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener('voiceschanged', done, { once: true });
    setTimeout(done, 1500);
  });
}

/** Best voice for a BCP-47 tag such as 'ta-IN': exact match, else same language. */
export async function pickVoice(lang: string): Promise<SpeechSynthesisVoice | null> {
  if (!speechSupported()) return null;
  const voices = await loadVoices();
  const norm = (l: string) => l.replace('_', '-').toLowerCase();
  const want = norm(lang);
  const base = want.split('-')[0];
  return (
    voices.find((v) => norm(v.lang) === want) ||
    voices.find((v) => norm(v.lang).split('-')[0] === base) ||
    null
  );
}

export type SpeakResult = 'started' | 'no_voice' | 'unsupported';

/**
 * Speak `text` in `lang`. Returns 'no_voice' (and speaks nothing) when the
 * device has no voice for that language, so the UI can say so instead of
 * reading Hindi/Tamil text with an English voice.
 */
export async function speak(
  text: string,
  lang: string,
  onEnd: () => void,
): Promise<SpeakResult> {
  if (!speechSupported()) return 'unsupported';
  window.speechSynthesis.cancel();
  const voice = await pickVoice(lang);
  if (!voice && lang !== 'en-US') return 'no_voice';
  const u = new SpeechSynthesisUtterance(stripForSpeech(text));
  u.lang = voice?.lang || lang;
  if (voice) u.voice = voice;
  u.onend = onEnd;
  u.onerror = onEnd;
  window.speechSynthesis.speak(u);
  return 'started';
}

export function stopSpeaking(): void {
  if (speechSupported()) window.speechSynthesis.cancel();
}
