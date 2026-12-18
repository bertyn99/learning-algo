<script setup lang="ts">
import type { InputValue, PendingInputPrompt } from "#shared/engine/vm";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { normalizeInputForSpec } from "#shared/engine/phonetic";
import { useLocalize } from "~/composables/useLocalize";

interface SpeechRecognitionResultEvent {
  results?: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

interface WindowWithSpeechRecognition {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

const props = defineProps<{
  prompt: PendingInputPrompt;
  locale?: "fr" | "en";
}>();

const emit = defineEmits<{
  (e: "submit", value: InputValue): void;
}>();

const { locale: activeLocale, localize } = useLocalize();
const textInput = ref("");
const micListening = ref(false);
const errorText = ref<string | null>(null);
let activeRecognition: SpeechRecognitionInstance | null = null;

const resolvedLocale = computed<"fr" | "en">(() => {
  if (props.locale) {
    return props.locale;
  }
  return activeLocale.value.startsWith("en") ? "en" : "fr";
});

const promptLabel = computed(() => localize(props.prompt.spec.prompt));

const inputPlaceholder = computed(() => {
  if (props.prompt.spec.kind === "integer") {
    return `${props.prompt.spec.min}..${props.prompt.spec.max}`;
  }
  return resolvedLocale.value === "en" ? "Type a word..." : "Tape un mot...";
});

const integerChips = computed<number[]>(() => {
  if (props.prompt.spec.kind !== "integer") {
    return [];
  }
  if (props.prompt.spec.chips && props.prompt.spec.chips.length > 0) {
    return props.prompt.spec.chips;
  }
  const chips: number[] = [];
  for (let n = props.prompt.spec.min; n <= props.prompt.spec.max && chips.length < 9; n++) {
    chips.push(n);
  }
  return chips;
});

const choiceOptions = computed(() => {
  if (props.prompt.spec.kind !== "choice") {
    return [];
  }
  return props.prompt.spec.options;
});

const supportsSpeech = computed(() => {
  if (typeof window === "undefined") {
    return false;
  }
  const win = window as unknown as WindowWithSpeechRecognition;
  return Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
});

function stopMic(): void {
  if (activeRecognition) {
    activeRecognition.onresult = null;
    activeRecognition.onerror = null;
    activeRecognition.onend = null;
    try {
      activeRecognition.abort();
    } catch {
      // Ignore abort errors on stopped recognizers
    }
    activeRecognition = null;
  }
  micListening.value = false;
}

watch(
  () => props.prompt,
  () => {
    stopMic();
    textInput.value = "";
    errorText.value = null;
  },
);

onBeforeUnmount(() => {
  stopMic();
});

function submitValue(raw: InputValue): void {
  stopMic();
  const normalized = normalizeInputForSpec(raw, props.prompt.spec);
  if (normalized === null) {
    errorText.value =
      resolvedLocale.value === "en"
        ? "Invalid value for this rune."
        : "Valeur invalide pour cette rune.";
    return;
  }
  errorText.value = null;
  textInput.value = "";
  emit("submit", normalized);
}

function toggleMic(): void {
  if (!supportsSpeech.value) {
    return;
  }
  if (micListening.value) {
    stopMic();
    return;
  }

  const win = window as unknown as WindowWithSpeechRecognition;
  const SpeechCtor = win.SpeechRecognition ?? win.webkitSpeechRecognition;
  if (!SpeechCtor) {
    return;
  }

  const recognition = new SpeechCtor();
  recognition.lang = resolvedLocale.value === "en" ? "en-US" : "fr-FR";
  recognition.interimResults = false;
  recognition.maxAlternatives = 3;

  activeRecognition = recognition;
  micListening.value = true;
  errorText.value = null;

  recognition.onresult = (event) => {
    const alternatives = event.results?.[0];
    stopMic();
    if (!alternatives) {
      return;
    }
    for (let i = 0; i < alternatives.length; i++) {
      const transcript = alternatives[i]?.transcript;
      if (!transcript) {
        continue;
      }
      const normalized = normalizeInputForSpec(transcript, props.prompt.spec);
      if (normalized !== null) {
        submitValue(normalized);
        return;
      }
    }
    const fallbackTranscript = alternatives[0]?.transcript;
    if (fallbackTranscript) {
      submitValue(fallbackTranscript);
    }
  };

  recognition.onerror = () => {
    stopMic();
    errorText.value =
      resolvedLocale.value === "en"
        ? "Could not hear clearly. Tap a chip or type!"
        : "Je n'ai pas bien entendu. Touche une puce ou tape !";
  };

  recognition.onend = () => {
    if (activeRecognition === recognition) {
      activeRecognition = null;
      micListening.value = false;
    }
  };

  try {
    recognition.start();
  } catch {
    stopMic();
    errorText.value =
      resolvedLocale.value === "en"
        ? "Microphone unavailable. Tap a chip or type!"
        : "Micro indisponible. Touche une puce ou tape !";
  }
}
</script>

<template>
  <div
    class="rounded-xl border-2 border-cyan-400/70 bg-slate-950/95 p-4 shadow-[0_0_28px_rgba(34,211,238,0.28)] backdrop-blur-md"
    role="dialog"
    :aria-label="
      promptLabel || (resolvedLocale === 'en' ? 'Echo Monolith Prompt' : 'Monolithe d\'Écho')
    "
  >
    <div class="flex items-center justify-between gap-3 mb-3">
      <div class="flex items-center gap-2">
        <span
          class="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-cyan-500/20 border border-cyan-400/60 text-cyan-200 font-mono text-xs font-bold"
        >
          [{{ prompt.target }}]
        </span>
        <p class="text-sm font-semibold text-stone-100">
          {{ promptLabel }}
        </p>
      </div>

      <UButton
        v-if="supportsSpeech"
        :icon="micListening ? 'i-ph-microphone-fill' : 'i-ph-microphone'"
        :color="micListening ? 'error' : 'info'"
        variant="soft"
        size="sm"
        :aria-pressed="micListening"
        :aria-label="
          micListening
            ? resolvedLocale === 'en'
              ? 'Stop microphone'
              : 'Arrêter le micro'
            : resolvedLocale === 'en'
              ? 'Speak answer'
              : 'Répondre à la voix'
        "
        @click="toggleMic"
      >
        {{ micListening ? "..." : resolvedLocale === "en" ? "Mic" : "Micro" }}
      </UButton>
    </div>

    <!-- 1-Tap Co-Primary Chips -->
    <div v-if="prompt.spec.kind === 'integer'" class="flex flex-wrap gap-2 mb-3">
      <UButton
        v-for="chip in integerChips"
        :key="chip"
        color="primary"
        variant="soft"
        size="md"
        class="min-w-[44px] justify-center font-mono font-bold"
        @click="submitValue(chip)"
      >
        {{ chip }}
      </UButton>
    </div>

    <div v-else class="flex flex-wrap gap-2 mb-3">
      <UButton
        v-for="opt in choiceOptions"
        :key="opt.value"
        color="primary"
        variant="soft"
        size="md"
        class="font-semibold"
        @click="submitValue(opt.value)"
      >
        {{ localize(opt.label) }}
      </UButton>
    </div>

    <!-- Keyboard Fallback / Co-Primary Input -->
    <form class="flex gap-2" @submit.prevent="submitValue(textInput)">
      <UInput
        v-model="textInput"
        class="flex-1"
        :placeholder="inputPlaceholder"
        autocomplete="off"
      />
      <UButton
        type="submit"
        color="primary"
        icon="i-ph-paper-plane-right-fill"
        :aria-label="resolvedLocale === 'en' ? 'Submit answer' : 'Valider la réponse'"
      />
    </form>

    <p v-if="errorText" role="alert" aria-live="assertive" class="mt-2 text-xs text-rose-400">
      {{ errorText }}
    </p>
  </div>
</template>
