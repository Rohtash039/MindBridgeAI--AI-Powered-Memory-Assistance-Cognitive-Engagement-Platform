import type { SupportedLanguage } from "../types";

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export const SPEECH_LOCALES: Record<SupportedLanguage, string> = {
  en: "en-IN",
  hi: "hi-IN",
  as: "as-IN",
  bn: "bn-IN",
  mni: "mni-IN",
  brx: "brx-IN",
  kha: "kha-IN",
  grt: "grt-IN",
  lus: "lus-IN",
};

const BROWSER_SUPPORTED_SPEECH_LANGS = new Set<SupportedLanguage>(["en", "hi", "bn"]);

export interface VoiceAvailability {
  sttSupported: boolean;
  ttsSupported: boolean;
  locale: string;
  requiresExternalProvider: boolean;
}

export function getVoiceAvailability(
  language: SupportedLanguage,
  externalProviderConfigured = false
): VoiceAvailability {
  const locale = SPEECH_LOCALES[language] || "en-IN";
  if (BROWSER_SUPPORTED_SPEECH_LANGS.has(language)) {
    const synthesisReady =
      typeof window !== "undefined" && "speechSynthesis" in window;
    const recognitionReady = isSpeechRecognitionSupported();
    return {
      sttSupported: recognitionReady,
      ttsSupported: synthesisReady,
      locale,
      requiresExternalProvider: false,
    };
  }
  return {
    sttSupported: externalProviderConfigured,
    ttsSupported: externalProviderConfigured,
    locale,
    requiresExternalProvider: !externalProviderConfigured,
  };
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === "undefined") return false;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speakText(text: string, language: SupportedLanguage): boolean {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    return false;
  }
  if (!BROWSER_SUPPORTED_SPEECH_LANGS.has(language)) {
    return false;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const locale = SPEECH_LOCALES[language] || "en-IN";
  utterance.lang = locale;

  // Bind matching OS voice if available
  const voices = window.speechSynthesis.getVoices?.() || [];
  const prefix = locale.split("-")[0];
  const matchedVoice =
    voices.find((v) => v.lang.toLowerCase() === locale.toLowerCase()) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (matchedVoice) {
    utterance.voice = matchedVoice;
  }

  utterance.rate = 0.92;
  utterance.pitch = 1.0;
  window.speechSynthesis.speak(utterance);
  return true;
}

export function startVoiceListening(
  language: SupportedLanguage,
  onTranscript: (text: string) => void,
  onError: (msg: string) => void,
  onEnd: () => void
): (() => void) | null {
  if (!BROWSER_SUPPORTED_SPEECH_LANGS.has(language)) {
    onError(
      "Voice recognition for this NER regional language requires Bhashini / AI4Bharat API keys. Please type in the box below."
    );
    onEnd();
    return null;
  }

  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Recognition) {
    onError("Voice microphone input is unavailable in this browser. Please type instead.");
    onEnd();
    return null;
  }
  const rec = new Recognition();
  rec.lang = SPEECH_LOCALES[language] || "en-IN";
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  rec.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript || "";
    if (transcript) {
      onTranscript(transcript);
    }
  };
  rec.onerror = (event) => {
    const code = event.error;
    if (code === "not-allowed" || code === "service-not-allowed") {
      onError("Microphone permission was denied. You can continue using text input.");
    } else {
      onError(`Voice input paused (${code}). Please type or try again.`);
    }
  };
  rec.onend = onEnd;
  rec.start();
  return () => rec.stop();
}
