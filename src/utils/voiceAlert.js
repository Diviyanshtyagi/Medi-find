let cachedVoices = [];
let listenersBound = false;
const voiceListeners = new Set();

const speechQueue = [];
let isSpeakingQueue = false;
let activeTimeoutId = null;

export const VOICE_LANGUAGES = [
  { id: 'hi', label: 'हिन्दी (Hindi)' },
  { id: 'en', label: 'English' },
  { id: 'bilingual', label: 'दोनों (Hindi + English)' },
];

function refreshVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const list = window.speechSynthesis.getVoices() || [];
  if (list.length > 0) {
    cachedVoices = list;
  }
  return cachedVoices;
}

function bindVoicesChangedListener() {
  if (listenersBound || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  listenersBound = true;
  refreshVoices();

  const handleVoicesChanged = () => {
    const next = refreshVoices();
    voiceListeners.forEach((cb) => {
      try {
        cb(next);
      } catch {
        // Ignore subscriber errors
      }
    });
  };

  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', handleVoicesChanged);
  } else {
    window.speechSynthesis.onvoiceschanged = handleVoicesChanged;
  }
}

export function subscribeToVoices(callback) {
  bindVoicesChangedListener();
  const current = refreshVoices();
  callback(current);
  voiceListeners.add(callback);
  return () => {
    voiceListeners.delete(callback);
  };
}

export function getAvailableVoices() {
  bindVoicesChangedListener();
  return refreshVoices();
}

export function pickBestHindiVoice(voices = getAvailableVoices()) {
  if (!voices || voices.length === 0) return null;

  const hiVoices = voices.filter((v) => {
    const lang = (v.lang || '').toLowerCase();
    return lang === 'hi-in' || lang.startsWith('hi');
  });

  if (hiVoices.length === 0) return null;

  const preferredMatchers = [
    (v) => /google/i.test(v.name) && (/हिन्दी|hindi/i.test(v.name) || /hi[-_]?in/i.test(v.lang)),
    (v) => /microsoft.*swara/i.test(v.name),
    (v) => /microsoft.*hemant/i.test(v.name),
    (v) => (v.lang || '').toLowerCase() === 'hi-in',
  ];

  for (const match of preferredMatchers) {
    const found = hiVoices.find(match);
    if (found) return found;
  }

  return hiVoices[0];
}

export function pickBestEnglishVoice(voices = getAvailableVoices()) {
  if (!voices || voices.length === 0) return null;
  const enVoices = voices.filter((v) => (v.lang || '').toLowerCase().startsWith('en'));
  if (enVoices.length === 0) return null;

  return (
    enVoices.find((v) => (v.lang || '').toLowerCase() === 'en-in') ||
    enVoices.find((v) => /google|microsoft/i.test(v.name)) ||
    enVoices[0]
  );
}

export function hasHindiVoiceInstalled(voices = getAvailableVoices()) {
  return Boolean(pickBestHindiVoice(voices));
}

/**
 * Formats token strings like "T-06" into natural spoken numbers ("6" or "T 6").
 */
export function formatTokenForSpeech(tokenNumber, { includePrefix = false } = {}) {
  if (!tokenNumber) return '1';
  const str = String(tokenNumber).trim();
  const match = str.match(/^([A-Za-z]+)?[-_\s]*0*(\d+)$/);
  if (match) {
    const prefix = match[1] ? match[1].toUpperCase() : '';
    const num = match[2];
    if (includePrefix && prefix) {
      return `${prefix} ${num}`;
    }
    return num;
  }
  return str.replace(/[-_]+/g, ' ');
}

/**
 * Strips leading "Dr." / "Dr" so templates like "डॉक्टर [DOCTOR_NAME]" never repeat "Doctor".
 */
export function cleanDoctorNameForSpeech(doctorName) {
  return String(doctorName || '')
    .replace(/^\s*dr\.?\s+/i, '')
    .trim();
}

/**
 * Plays a gentle two-tone hospital attention chime via Web Audio API.
 */
export function playAlertChime() {
  return new Promise((resolve) => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) {
        resolve();
        return;
      }

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      const now = ctx.currentTime;
      const notes = [
        { freq: 659.25, start: 0, duration: 0.16 }, // E5
        { freq: 880.0, start: 0.15, duration: 0.28 }, // A5
      ];

      notes.forEach(({ freq, start, duration }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(0.001, now + start);
        gain.gain.exponentialRampToValueAtTime(0.14, now + start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + start);
        osc.stop(now + start + duration + 0.02);
      });

      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 750);

      setTimeout(resolve, 340);
    } catch {
      resolve();
    }
  });
}

function speakSingleUtterance({ text, lang = 'hi-IN', rate = 0.92, pitch = 1 }) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !text) {
      resolve();
      return;
    }

    try {
      bindVoicesChangedListener();
      const voices = refreshVoices();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = lang;
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = 1.0;

      if (lang.toLowerCase().startsWith('hi')) {
        const hiVoice = pickBestHindiVoice(voices);
        if (hiVoice) {
          utterance.voice = hiVoice;
        }
      } else {
        const enVoice = pickBestEnglishVoice(voices);
        if (enVoice) {
          utterance.voice = enVoice;
        }
      }

      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(safetyTimer);
        resolve();
      };

      // Safety timeout prevents queue deadlock if a browser drops onend
      const safetyTimer = setTimeout(finish, Math.max(4500, text.length * 140));
      utterance.onend = finish;
      utterance.onerror = finish;

      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}

function delayMs(ms) {
  return new Promise((resolve) => {
    activeTimeoutId = setTimeout(() => {
      activeTimeoutId = null;
      resolve();
    }, ms);
  });
}

async function processSpeechQueue() {
  if (isSpeakingQueue) return;
  isSpeakingQueue = true;

  try {
    while (speechQueue.length > 0) {
      const item = speechQueue.shift();
      if (!item) continue;

      if (item.playChime !== false) {
        await playAlertChime();
      }

      for (const step of item.steps) {
        if (step.pauseMs) {
          await delayMs(step.pauseMs);
        } else if (step.text) {
          await speakSingleUtterance(step);
        }
      }
    }
  } finally {
    isSpeakingQueue = false;
  }
}

export function stopAllVoiceAlerts() {
  speechQueue.length = 0;
  if (activeTimeoutId) {
    clearTimeout(activeTimeoutId);
    activeTimeoutId = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore speech cancel errors
    }
  }
  isSpeakingQueue = false;
}

function enqueueSpeechAnnouncement(steps, { interrupt = false, playChime = true } = {}) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

  if (interrupt) {
    stopAllVoiceAlerts();
  }

  speechQueue.push({ steps, playChime });
  processSpeechQueue();
}

/**
 * Announces a token call on the Hospital Reception TV Display
 * in Hindi ('hi'), English ('en'), or Bilingual ('bilingual').
 */
export function announceReceptionTokenCall({
  tokenNumber,
  doctorName,
  language = 'hi',
  interrupt = false,
}) {
  const num = formatTokenForSpeech(tokenNumber);
  const cleanDoc = cleanDoctorNameForSpeech(doctorName);

  const hindiStep = {
    text: `टोकन नंबर ${num}, कृपया डॉक्टर ${cleanDoc} के कमरे में जाएं।`,
    lang: 'hi-IN',
    rate: 0.92,
    pitch: 1,
  };

  const englishStep = {
    text: `Token number ${num}, please proceed to Doctor ${cleanDoc}'s room.`,
    lang: 'en-IN',
    rate: 0.94,
    pitch: 1,
  };

  let steps = [hindiStep];
  if (language === 'en') {
    steps = [englishStep];
  } else if (language === 'bilingual') {
    steps = [hindiStep, { pauseMs: 500 }, englishStep];
  }

  enqueueSpeechAnnouncement(steps, { interrupt, playChime: true });
}

/**
 * Plays a sample reception announcement so staff can test speaker output & Hindi voice.
 */
export function testReceptionVoice(language = 'hi') {
  announceReceptionTokenCall({
    tokenNumber: 'T-06',
    doctorName: 'Dr. Elena Rostova',
    language,
    interrupt: true,
  });
}

/**
 * Announces patient-portal queue alerts in Hindi ('hi'), English ('en'), or Bilingual ('bilingual').
 * type: 'turn' | 'next' | 'paused'
 */
export function announcePatientQueueAlert({
  type,
  tokenNumber,
  doctorName,
  language = 'hi',
}) {
  const num = formatTokenForSpeech(tokenNumber);
  const cleanDoc = cleanDoctorNameForSpeech(doctorName);

  let hindiText = '';
  let englishText = '';

  if (type === 'turn') {
    hindiText = `आपका नंबर आ गया है। टोकन नंबर ${num}, कृपया डॉक्टर ${cleanDoc} के कमरे में जाएं।`;
    englishText = `It is your turn. Token number ${num}, please proceed to Doctor ${cleanDoc}'s room.`;
  } else if (type === 'next') {
    hindiText = `अगला नंबर आपका है। कृपया डॉक्टर ${cleanDoc} के कमरे के पास तैयार रहें।`;
    englishText = `You are next in line. Please stay ready near Doctor ${cleanDoc}'s room.`;
  } else if (type === 'paused') {
    hindiText = `डॉक्टर ${cleanDoc} अभी छोटे ब्रेक पर हैं। कतार कुछ समय के लिए रुकी हुई है।`;
    englishText = `Doctor ${cleanDoc} is on a short break. The queue is temporarily paused.`;
  }

  if (!hindiText) return;

  const hindiStep = { text: hindiText, lang: 'hi-IN', rate: 0.92, pitch: 1 };
  const englishStep = { text: englishText, lang: 'en-IN', rate: 0.94, pitch: 1 };

  let steps = [hindiStep];
  if (language === 'en') {
    steps = [englishStep];
  } else if (language === 'bilingual') {
    steps = [hindiStep, { pauseMs: 500 }, englishStep];
  }

  enqueueSpeechAnnouncement(steps, { interrupt: true, playChime: true });
}

/**
 * Announces the distance/travel-time-based "Time to Leave Now!" alert
 * in Hindi ('hi'), English ('en'), or Bilingual ('bilingual').
 */
export function announceTimeToLeaveAlert({
  tokenNumber,
  doctorName,
  travelMinutes,
  language = 'hi',
}) {
  const num = formatTokenForSpeech(tokenNumber);
  const cleanDoc = cleanDoctorNameForSpeech(doctorName);
  const mins = Math.max(1, Math.round(Number(travelMinutes) || 10));

  const hindiStep = {
    text: `निकलने का समय हो गया है। डॉक्टर ${cleanDoc} के क्लिनिक पहुंचने में लगभग ${mins} मिनट लगेंगे और आपका टोकन नंबर ${num} जल्द आने वाला है। कृपया अभी निकलें।`,
    lang: 'hi-IN',
    rate: 0.92,
    pitch: 1,
  };

  const englishStep = {
    text: `Time to leave now! It will take about ${mins} minutes to reach Doctor ${cleanDoc}'s clinic, and your token number ${num} is coming up soon.`,
    lang: 'en-IN',
    rate: 0.94,
    pitch: 1,
  };

  let steps = [hindiStep];
  if (language === 'en') {
    steps = [englishStep];
  } else if (language === 'bilingual') {
    steps = [hindiStep, { pauseMs: 500 }, englishStep];
  }

  enqueueSpeechAnnouncement(steps, { interrupt: true, playChime: true });
}
