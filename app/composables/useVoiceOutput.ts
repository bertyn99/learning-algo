import { getCurrentScope, onScopeDispose, ref, watch } from "vue";
import { useAudioSettings } from "~/composables/useAudioSettings";

interface TtsApiResponse {
  ok?: boolean;
  url?: string;
  fallback?: string;
  error?: string;
}

export function useVoiceOutput() {
  const isSpeaking = ref(false);
  const muted = ref(false);
  const audioSettings = useAudioSettings();

  watch(isSpeaking, (speaking) => {
    audioSettings.setMusicDucked(speaking);
  });

  let activeAudio: HTMLAudioElement | null = null;
  let activeAbort: AbortController | null = null;
  let speakSeq = 0;

  function stop(): void {
    speakSeq += 1;
    if (activeAbort) {
      activeAbort.abort();
      activeAbort = null;
    }
    if (activeAudio) {
      activeAudio.pause();
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis cancellation errors
      }
    }
    isSpeaking.value = false;
    audioSettings.setMusicDucked(false);
  }

  function speakWithBrowser(text: string, lang: "fr" | "en", seq: number, volume = 1): void {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      if (seq === speakSeq) {
        isSpeaking.value = false;
      }
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = lang === "en" ? "en-US" : "fr-FR";
      utter.rate = 0.98;
      utter.volume = Math.max(0, Math.min(1, volume));
      utter.onend = () => {
        if (seq === speakSeq) {
          isSpeaking.value = false;
        }
      };
      utter.onerror = () => {
        if (seq === speakSeq) {
          isSpeaking.value = false;
        }
      };
      window.speechSynthesis.speak(utter);
    } catch {
      if (seq === speakSeq) {
        isSpeaking.value = false;
      }
    }
  }

  async function speak(text: string, lang: "fr" | "en" = "fr"): Promise<void> {
    const trimmed = text.trim().slice(0, 80);
    if (
      muted.value ||
      audioSettings.muted.value ||
      audioSettings.volume.value <= 0 ||
      !trimmed ||
      typeof window === "undefined"
    ) {
      return;
    }

    stop();
    const seq = ++speakSeq;
    const controller = new AbortController();
    activeAbort = controller;
    isSpeaking.value = true;
    const effectiveVolume = Math.max(
      0,
      Math.min(1, audioSettings.volume.value * audioSettings.voiceVolume.value),
    );
    if (effectiveVolume <= 0) {
      return;
    }

    let data: TtsApiResponse | null = null;
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed, lang }),
        signal: controller.signal,
      });
      if (seq !== speakSeq) {
        return;
      }
      if (res.ok) {
        data = (await res.json()) as TtsApiResponse;
      } else {
        try {
          data = (await res.json()) as TtsApiResponse;
        } catch {
          data = null;
        }
      }
    } catch {
      if (seq !== speakSeq) {
        return;
      }
      speakWithBrowser(trimmed, lang, seq, effectiveVolume);
      return;
    }

    if (seq !== speakSeq) {
      return;
    }

    // Never bypass server-side moderation or validation blocks with local speechSynthesis
    if (data?.ok === false) {
      isSpeaking.value = false;
      return;
    }

    if (data?.url) {
      const audio = new Audio(data.url);
      audio.volume = effectiveVolume;
      activeAudio = audio;
      audio.onended = () => {
        if (seq === speakSeq) {
          activeAudio = null;
          isSpeaking.value = false;
        }
      };
      audio.onerror = () => {
        if (seq === speakSeq) {
          activeAudio = null;
          speakWithBrowser(trimmed, lang, seq, effectiveVolume);
        }
      };
      try {
        await audio.play();
        return;
      } catch {
        if (seq !== speakSeq) {
          return;
        }
        activeAudio = null;
        speakWithBrowser(trimmed, lang, seq, effectiveVolume);
        return;
      }
    }

    speakWithBrowser(trimmed, lang, seq, effectiveVolume);
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      stop();
    });
  }

  return {
    speak,
    stop,
    isSpeaking,
    muted,
  };
}
