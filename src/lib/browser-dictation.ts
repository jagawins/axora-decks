/**
 * Dictation with the browser's own speech recognition, for visitors
 * and free accounts. The AI transcription service is part of Pro.
 */
interface DictationHandlers {
  onText: (text: string) => void;
  onEnd: () => void;
}

/** Starts listening and returns a stop function, or null when unsupported. */
export function startBrowserDictation({ onText, onEnd }: DictationHandlers): (() => void) | null {
  const w = window as any;
  const Recognition = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Recognition) return null;

  const recognition = new Recognition();
  recognition.lang = "en-US";
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.onresult = (event: any) => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const text = event.results[i].isFinal ? event.results[i][0].transcript.trim() : "";
      if (text) onText(text);
    }
  };
  recognition.onend = onEnd;
  try {
    recognition.start();
  } catch {
    return null;
  }
  return () => recognition.stop();
}

export const DICTATION_UNSUPPORTED_MESSAGE =
  "This browser has no built-in voice input. Please type your brief here instead.";
