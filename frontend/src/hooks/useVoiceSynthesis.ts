import { useCallback, useEffect, useState } from "react";
import { driverApi, type VoiceLanguage } from "@/services/driver";
import { VOICE_ANNOUNCED_EVENT, type AnnouncedEventPayload } from "./useSocketSync";

const AUTO_SPEAK_KEY = "bussaathi.voice.autoSpeak";
const AUTO_SPEAK_EVENT = "bussaathi:autospeak-changed";

function readAutoSpeak(): boolean {
  try {
    const raw = localStorage.getItem(AUTO_SPEAK_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

export function useAutoSpeakPreference(): [boolean, (next: boolean) => void] {
  const [autoSpeak, setAutoSpeakState] = useState<boolean>(readAutoSpeak);

  useEffect(() => {
    const sync = () => setAutoSpeakState(readAutoSpeak());
    window.addEventListener(AUTO_SPEAK_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AUTO_SPEAK_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setAutoSpeak = useCallback((next: boolean) => {
    setAutoSpeakState(next);
    try {
      localStorage.setItem(AUTO_SPEAK_KEY, String(next));
    } catch {
      /* storage unavailable */
    }
    window.dispatchEvent(new CustomEvent(AUTO_SPEAK_EVENT));
  }, []);

  return [autoSpeak, setAutoSpeak];
}

export function speakText(text: string, language: VoiceLanguage): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve(false);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === "TAMIL" ? "ta-IN" : "en-IN";
      utterance.rate = 0.95;
      utterance.onend = () => resolve(true);
      utterance.onerror = () => resolve(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      resolve(false);
    }
  });
}

export function useVoiceAnnouncementsListener(autoSpeak: boolean) {
  const [lastSpoken, setLastSpoken] = useState<AnnouncedEventPayload["announcement"] | null>(null);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  const play = useCallback(
    async (announcement: AnnouncedEventPayload["announcement"]) => {
      setLastSpoken(announcement);
      const ok = await speakText(announcement.announcementText, announcement.language);
      try {
        await driverApi.markVoiceStatus(announcement.id, ok ? "DELIVERED" : "FAILED");
      } catch {
        // Non-blocking status sync
      }
      return ok;
    },
    [],
  );

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<AnnouncedEventPayload["announcement"]>).detail;
      if (!detail) return;
      setLastSpoken(detail);
      if (autoSpeak) {
        void play(detail);
      }
    };
    window.addEventListener(VOICE_ANNOUNCED_EVENT, handler);
    return () => window.removeEventListener(VOICE_ANNOUNCED_EVENT, handler);
  }, [autoSpeak, play]);

  return { supported, lastSpoken, play };
}
