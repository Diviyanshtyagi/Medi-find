import * as Speech from 'expo-speech';
import AsyncStorage from '@react-native-async-storage/async-storage';

const VOICE_LANG_KEY = '@medifind_voice_lang';
const VOICE_MUTED_KEY = '@medifind_voice_muted';

export const VOICE_LANGUAGES = [
  { id: 'hi', label: 'हिन्दी (Hindi)', short: 'हिन्दी' },
  { id: 'en', label: 'English', short: 'ENG' },
  { id: 'bilingual', label: 'Bilingual (हिन्दी + ENG)', short: 'HI+EN' },
];

let cachedLanguage = 'hi';
let cachedMuted = false;
let speechQueue = [];
let isSpeaking = false;

/**
 * Formats tokens like "T-06" into clean speech strings ("टोकन नंबर 6" / "Token number 6").
 */
export function formatTokenForSpeech(tokenNumber, lang = 'hi') {
  const match = String(tokenNumber || '').match(/(\d+)/);
  const num = match ? Number(match[1]) : String(tokenNumber || '');
  if (lang === 'hi') {
    return `टोकन नंबर ${num}`;
  }
  return `Token number ${num}`;
}

export async function getVoicePreferences() {
  try {
    const [lang, muted] = await Promise.all([
      AsyncStorage.getItem(VOICE_LANG_KEY),
      AsyncStorage.getItem(VOICE_MUTED_KEY),
    ]);
    if (lang === 'hi' || lang === 'en' || lang === 'bilingual') {
      cachedLanguage = lang;
    }
    if (muted === 'true' || muted === 'false') {
      cachedMuted = muted === 'true';
    }
  } catch {
    // Use defaults
  }
  return { language: cachedLanguage, muted: cachedMuted };
}

export async function setVoiceLanguage(lang) {
  if (lang !== 'hi' && lang !== 'en' && lang !== 'bilingual') return;
  cachedLanguage = lang;
  await AsyncStorage.setItem(VOICE_LANG_KEY, lang).catch(() => {});
}

export async function setVoiceMuted(muted) {
  cachedMuted = Boolean(muted);
  if (cachedMuted) {
    stopVoiceAlerts();
  }
  await AsyncStorage.setItem(VOICE_MUTED_KEY, String(cachedMuted)).catch(() => {});
}

export function stopVoiceAlerts() {
  speechQueue = [];
  isSpeaking = false;
  try {
    Speech.stop();
  } catch {
    // Ignore stop errors
  }
}

function processQueue() {
  if (isSpeaking || speechQueue.length === 0) return;
  const item = speechQueue.shift();
  isSpeaking = true;

  const advance = () => {
    const pauseMs = item.pauseAfterMs || 150;
    setTimeout(() => {
      isSpeaking = false;
      processQueue();
    }, pauseMs);
  };

  try {
    Speech.speak(item.text, {
      language: item.locale,
      rate: item.rate ?? 0.92,
      pitch: 1.0,
      onDone: advance,
      onStopped: () => {
        isSpeaking = false;
      },
      onError: advance,
    });
  } catch {
    advance();
  }
}

function enqueueUtterance(text, locale, { interrupt = false, pauseAfterMs = 200, rate = 0.92 } = {}) {
  if (cachedMuted || !text) return;
  if (interrupt) {
    stopVoiceAlerts();
  }
  speechQueue.push({ text, locale, pauseAfterMs, rate });
  processQueue();
}

function enqueueBilingual(hiText, enText, lang = cachedLanguage, { interrupt = false } = {}) {
  if (lang === 'en') {
    enqueueUtterance(enText, 'en-IN', { interrupt, rate: 0.96 });
  } else if (lang === 'bilingual') {
    enqueueUtterance(hiText, 'hi-IN', { interrupt, pauseAfterMs: 450, rate: 0.92 });
    enqueueUtterance(enText, 'en-IN', { interrupt: false, pauseAfterMs: 200, rate: 0.96 });
  } else {
    enqueueUtterance(hiText, 'hi-IN', { interrupt, rate: 0.92 });
  }
}

/**
 * Clinic / Hospital Reception token announcement.
 */
export function speakClinicAnnouncement({
  tokenNumber,
  patientName = '',
  doctorName = '',
  isNext = false,
  language,
  interrupt = false,
}) {
  const lang = language || cachedLanguage;
  const hiToken = formatTokenForSpeech(tokenNumber, 'hi');
  const enToken = formatTokenForSpeech(tokenNumber, 'en');
  const cleanDoc = String(doctorName || '').replace(/^Dr\.?\s+/i, '');

  const hiText = isNext
    ? `${hiToken}। कृपया तैयार रहें${cleanDoc ? `, डॉक्टर ${cleanDoc} के कक्ष के बाहर प्रतीक्षा करें` : ''}।`
    : `ध्यान दें। ${hiToken}${patientName ? `, ${patientName}` : ''}, कृपया ${
        cleanDoc ? `डॉक्टर ${cleanDoc} के परामर्श कक्ष` : 'डॉक्टर के केबिन'
      } में आएं।`;

  const enText = isNext
    ? `${enToken}, please get ready${cleanDoc ? ` for Doctor ${cleanDoc}` : ''}.`
    : `Attention please. ${enToken}${patientName ? `, ${patientName}` : ''}, please proceed to ${
        cleanDoc ? `Doctor ${cleanDoc}'s cabin` : 'the consultation room'
      }.`;

  enqueueBilingual(hiText, enText, lang, { interrupt });
}

/**
 * Patient mobile alerts: your turn, 1 patient ahead, paused queue, and smart Time-to-Leave.
 */
export function speakPatientQueueAlert({
  type,
  tokenNumber,
  doctorName = '',
  clinicName = '',
  travelMinutes,
  etaMinutes,
  language,
  interrupt = false,
}) {
  const lang = language || cachedLanguage;
  const hiToken = formatTokenForSpeech(tokenNumber, 'hi');
  const enToken = formatTokenForSpeech(tokenNumber, 'en');
  const cleanDoc = String(doctorName || '').replace(/^Dr\.?\s+/i, '');

  let hiText = '';
  let enText = '';

  switch (type) {
    case 'turn':
      hiText = `अब आपकी बारी है। ${hiToken}, कृपया डॉक्टर ${cleanDoc} के केबिन में प्रवेश करें।`;
      enText = `It is your turn now. ${enToken}, please proceed to Doctor ${cleanDoc}'s room.`;
      break;
    case 'next':
      hiText = `तैयार हो जाएं। ${hiToken}, आपसे पहले केवल एक मरीज़ बचा है।`;
      enText = `Get ready. ${enToken}, only one patient is ahead of you.`;
      break;
    case 'paused':
      hiText = `सूचना: डॉक्टर ${cleanDoc} की कतार अभी अस्थायी रूप से रोकी गई है।`;
      enText = `Notice: Doctor ${cleanDoc}'s queue is temporarily paused.`;
      break;
    case 'leave_now':
      hiText = `निकलने का समय हो गया है। आपका ${hiToken} लगभग ${
        etaMinutes ?? 15
      } मिनट में आने वाला है${
        travelMinutes ? ` और ${clinicName || 'क्लिनिक'} पहुंचने में ${travelMinutes} मिनट लगेंगे` : ''
      }। कृपया अभी प्रस्थान करें।`;
      enText = `Time to leave now! Your ${enToken} is expected in about ${
        etaMinutes ?? 15
      } minutes${
        travelMinutes ? ` and travel time to ${clinicName || 'the clinic'} is ${travelMinutes} minutes` : ''
      }. Please start heading to the clinic.`;
      break;
    case 'test':
    default:
      hiText = `मेडीफाइंड वॉइस अलर्ट सक्रिय है। ${
        tokenNumber ? `आपका ${hiToken} लाइव ट्रैक हो रहा है।` : 'आपकी बारी आने पर हिंदी में सूचना मिलेगी।'
      }`;
      enText = `MediFind voice alerts are active. ${
        tokenNumber ? `Tracking ${enToken} live.` : 'You will hear alerts when it is time to leave.'
      }`;
      break;
  }

  enqueueBilingual(hiText, enText, lang, { interrupt });
}
