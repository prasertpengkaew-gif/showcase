/**
 * Turns on-screen quiz text into text a Thai speech engine reads reliably.
 * Operators are spelled out only between operands: a symbol that is itself the
 * subject of a question must not be named, because that can give away the answer.
 */
const OPERATORS: Record<string, string> = {
  '+': 'บวก', '-': 'ลบ', '−': 'ลบ', '×': 'คูณ', '÷': 'หาร', '=': 'เท่ากับ', '<': 'น้อยกว่า', '>': 'มากกว่า',
};

export function toSpeech(text: string): string {
  return text
    .replace(/(\d{1,2})\.00\s*น\./g, '$1 นาฬิกา')
    .replace(/(?<=[A-Za-z]\s*)_{2,}|_{2,}(?=\s*[A-Za-z])/g, ' blank ')
    .replace(/_{2,}/g, ' เว้นว่าง ')
    .replace(/\s*->\s*/g, ' แล้วเป็น ')
    .replace(/(\d+)\/(\d+)/g, '$1 ทับ $2')
    .replace(/(?<=[\d□?]\s*)[+\-−×÷=<>](?=\s*[\d□?])/g, (symbol) => ` ${OPERATORS[symbol]} `)
    .replace(/(สัญลักษณ์|เครื่องหมาย)\s*[+\-−×÷=<>](?=\s|$)/g, '$1ที่เห็นบนหน้าจอ')
    .replace(/\s+/g, ' ')
    .trim();
}

export type SpeechSegment = { text: string; lang: 'th-TH' | 'en-US' };

/** Splits mixed text so English words are not read by the Thai voice. */
export function splitByLanguage(text: string): SpeechSegment[] {
  return text
    .replace(/["“”()]/g, ' ')
    .split(/((?:\d[\d,]*\s+)?[A-Za-z](?:[A-Za-z0-9'’,.?! -]*[A-Za-z.?!])?)/)
    .map((part, index): SpeechSegment => ({
      // Drop stray separators left by the split (": ข้อใด...", "Food ?") so each piece reads cleanly.
      text: part.replace(/\s+/g, ' ').replace(/\s+([?!.,])/g, '$1').replace(/^[\s:;,]+|\s+$/g, ''),
      lang: index % 2 ? 'en-US' : 'th-TH',
    }))
    .filter((segment) => /[A-Za-z0-9ก-๙]/.test(segment.text));
}

type VoiceInfo = { name: string; lang: string; localService: boolean };

function voiceScore(voice: VoiceInfo): number {
  let score = voice.localService ? 1 : 0;
  if (/natural|neural/i.test(voice.name)) score += 8;
  if (/premium|enhanced/i.test(voice.name)) score += 6;
  if (/google/i.test(voice.name)) score += 4;
  if (/siri|kanya|narisa|samantha/i.test(voice.name)) score += 2;
  if (/compact|espeak|eloquence/i.test(voice.name)) score -= 6;
  return score;
}

/** Best available voice for a language, or null to leave the choice to the browser. */
export function pickVoice<T extends VoiceInfo>(voices: readonly T[], lang: SpeechSegment['lang']): T | null {
  const prefix = lang.slice(0, 2);
  const rank = (voice: T) => voiceScore(voice) + (voice.lang.replace('_', '-') === lang ? 0.5 : 0);
  // macOS ships novelty voices under en-US; only accept known natural ones there.
  const usable = voices.filter((voice) => voice.lang.toLowerCase().startsWith(prefix)
    && (prefix !== 'en' || /natural|neural|premium|enhanced|google|samantha|siri|microsoft/i.test(voice.name)));
  return [...usable].sort((a, b) => rank(b) - rank(a))[0] ?? null;
}
