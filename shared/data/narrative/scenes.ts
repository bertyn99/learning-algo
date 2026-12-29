import type { DialogueScene } from "../../schemas/narrative.zod";

/**
 * Anchored World Prologues (W2–W7; W1 uses `useOpeningTutorial`) and
 * World Boss Epilogue Ribbons (W1–W7, rendered inline inside `VictorySlabModal`).
 */
export const DIALOGUE_SCENES: readonly DialogueScene[] = [
  // ── W2–W7 World Prologues ───────────────────────────────────────────
  {
    id: "prologue_w2_ember_forge",
    worldId: "ember-forge",
    levelId: 7,
    kind: "prologue",
    title: { fr: "Forge de Braise", en: "Ember Forge" },
    trigger: {
      kind: "not",
      condition: { kind: "has_seen_scene", sceneId: "prologue_w2_ember_forge" },
    },
    startNodeId: "intro",
    nodes: {
      intro: {
        id: "intro",
        mood: "excited",
        text: {
          fr: "La Forge pulse à nouveau ! Ici, les dalles sont fragiles, mais le rythme des boucles réveille le cœur de la machine.",
          en: "The Forge pulses again! These slabs crack easily, yet looping rhythms wake the machine's heart.",
        },
        choices: [
          {
            id: "rhythm",
            label: { fr: "J'aime le rythme", en: "Love a good rhythm" },
            next: "reply_rhythm",
            setChoice: { key: "w2_stance", value: "rhythm" },
          },
          {
            id: "caution",
            label: { fr: "Prudence sur les dalles", en: "Careful on the slabs" },
            next: "reply_caution",
            setChoice: { key: "w2_stance", value: "caution" },
          },
        ],
      },
      reply_rhythm: {
        id: "reply_rhythm",
        mood: "proud",
        text: {
          fr: "Parfait ! Une boucle Répéter économise des runes et fait briller les conduits d'ambre.",
          en: "Perfect! A Repeat loop saves runes and lights up the amber conduits.",
        },
        next: "end",
      },
      reply_caution: {
        id: "reply_caution",
        mood: "calm",
        text: {
          fr: "Sage approche. Observe les motifs qui se répètent avant de poser ta première boucle.",
          en: "Wise approach. Spot the repeating pattern before placing your first loop.",
        },
        next: "end",
      },
      end: { id: "end", mood: "calm", text: { fr: "En avant.", en: "Let's go." }, end: true },
    },
  },
  {
    id: "prologue_w3_astral",
    worldId: "astral-observatory",
    levelId: 13,
    kind: "prologue",
    title: { fr: "Observatoire Astral", en: "Astral Observatory" },
    trigger: { kind: "not", condition: { kind: "has_seen_scene", sceneId: "prologue_w3_astral" } },
    startNodeId: "intro",
    nodes: {
      intro: {
        id: "intro",
        mood: "curious",
        text: {
          fr: "Mes yeux s'illuminent... Cet Observatoire garde la Vue de la machine. Les runes ○ △ ◇ guident chaque choix.",
          en: "My eyes sharpen... This Observatory holds the machine's Sight. Runes ○ △ ◇ guide every choice.",
        },
        choices: [
          {
            id: "branch",
            label: { fr: "Lire les signes", en: "Read the signs" },
            next: "reply_branch",
            setChoice: { key: "w3_stance", value: "observer" },
          },
          {
            id: "eclipse",
            label: { fr: "Quelles lampes ?", en: "Which lamps?" },
            next: "reply_eclipse",
            setChoice: { key: "w3_stance", value: "curious" },
          },
        ],
      },
      reply_branch: {
        id: "reply_branch",
        mood: "proud",
        text: {
          fr: "Exactement. Si / Sinon permet à un seul programme de réagir à tous les échos de l'Oracle.",
          en: "Exactly. If / Else lets a single program adapt to every Oracle echo.",
        },
        next: "end",
      },
      reply_eclipse: {
        id: "reply_eclipse",
        mood: "playful",
        text: {
          fr: "Les lampes d'éclipse s'éteignent si on les frappe deux fois. Vérifie avant d'allumer !",
          en: "Eclipse lamps toggle off if hit twice. Check before you ignite!",
        },
        next: "end",
      },
      end: { id: "end", mood: "calm", text: { fr: "Observons.", en: "Let's observe." }, end: true },
    },
  },
  {
    id: "prologue_w4_jade",
    worldId: "sunken-jade",
    levelId: 19,
    kind: "prologue",
    title: { fr: "Caveau de Jade", en: "Sunken Jade Vault" },
    trigger: { kind: "not", condition: { kind: "has_seen_scene", sceneId: "prologue_w4_jade" } },
    startNodeId: "intro",
    nodes: {
      intro: {
        id: "intro",
        mood: "calm",
        text: {
          fr: "Un souvenir revient... Le Caveau de Jade stocke la Mémoire. Les cristaux [A] et [B] retiennent les nombres pour toi.",
          en: "A memory returns... The Jade Vault stores Memory. Crystals [A] and [B] hold numbers for you.",
        },
        next: "tip",
      },
      tip: {
        id: "tip",
        mood: "curious",
        text: {
          fr: "Compte les éclats dans [A] et laisse la boucle Tant Que travailler jusqu'à l'ouverture du seuil.",
          en: "Count shards in [A] and let the While loop run until the threshold gate opens.",
        },
        next: "end",
      },
      end: { id: "end", mood: "calm", text: { fr: "Souviens-toi.", en: "Remember." }, end: true },
    },
  },
  {
    id: "prologue_w5_echo",
    worldId: "echo-caverns",
    levelId: 25,
    kind: "prologue",
    title: { fr: "Cavernes d'Écho", en: "Echo Caverns" },
    trigger: { kind: "not", condition: { kind: "has_seen_scene", sceneId: "prologue_w5_echo" } },
    startNodeId: "intro",
    nodes: {
      intro: {
        id: "intro",
        mood: "playful",
        text: {
          fr: "Chut... tu entends ? C'est la Voix d'Algorune ! Les monolithes murmurent des codes dans le cristal [E].",
          en: "Shh... hear that? It's Algorune's Voice! Monoliths whisper codes into crystal [E].",
        },
        choices: [
          {
            id: "listen",
            label: { fr: "Écouter l'écho", en: "Listen closely" },
            next: "reply",
            setChoice: { key: "w5_stance", value: "listener" },
          },
          {
            id: "speak",
            label: { fr: "Répondre vite", en: "Speak back fast" },
            next: "reply",
            setChoice: { key: "w5_stance", value: "speaker" },
          },
        ],
      },
      reply: {
        id: "reply",
        mood: "proud",
        text: {
          fr: "Interroge, écoute, puis prononce le bon mot devant la porte des murmures.",
          en: "Ask, listen, then speak the matching word at the whisper gate.",
        },
        next: "end",
      },
      end: { id: "end", mood: "calm", text: { fr: "Parlons.", en: "Let's speak." }, end: true },
    },
  },
  {
    id: "prologue_w6_citadel",
    worldId: "runestone-citadel",
    levelId: 31,
    kind: "prologue",
    title: { fr: "Citadelle des Runes", en: "Runestone Citadel" },
    trigger: { kind: "not", condition: { kind: "has_seen_scene", sceneId: "prologue_w6_citadel" } },
    startNodeId: "intro",
    nodes: {
      intro: {
        id: "intro",
        mood: "proud",
        text: {
          fr: "L'Esprit de la Citadelle s'éveille. Ici, les tours se répètent à différentes échelles : grave une Procédure PROC 1(n).",
          en: "The Citadel's Mind awakens. Towers repeat at varying scales here: carve a Procedure PROC 1(n).",
        },
        next: "end",
      },
      end: {
        id: "end",
        mood: "calm",
        text: { fr: "Construisons.", en: "Let's build." },
        end: true,
      },
    },
  },
  {
    id: "prologue_w7_masters",
    worldId: "masters-sanctum",
    levelId: 37,
    kind: "prologue",
    title: { fr: "Sanctuaire du Maître", en: "The Master's Sanctum" },
    trigger: { kind: "not", condition: { kind: "has_seen_scene", sceneId: "prologue_w7_masters" } },
    startNodeId: "intro",
    nodes: {
      intro: {
        id: "intro",
        mood: "excited",
        text: {
          fr: "Je me souviens de tout maintenant ! Ce Sanctuaire est le Miroir : récursion, division par deux et algorithmes purs.",
          en: "I remember everything now! This Sanctum is the Mirror: recursion, halving, and pure algorithms.",
        },
        choices: [
          {
            id: "ready",
            label: { fr: "Allons au sommet", en: "To the summit" },
            next: "end",
            setChoice: { key: "w7_stance", value: "ready" },
          },
          {
            id: "honored",
            label: { fr: "Ravi de te retrouver", en: "Glad you're back" },
            next: "warm",
            setChoice: { key: "w7_stance", value: "friend" },
          },
        ],
      },
      warm: {
        id: "warm",
        mood: "proud",
        text: {
          fr: "Moi aussi, archiviste. Écrivons ensemble l'Algorithme Éternel.",
          en: "Me too, archivist. Let's write the Eternal Algorithm together.",
        },
        next: "end",
      },
      end: { id: "end", mood: "calm", text: { fr: "En avant.", en: "Onward." }, end: true },
    },
  },

  // ── W1–W7 Boss Epilogue Ribbons (shown inline in VictorySlabModal) ─
  {
    id: "epilogue_w1_boss",
    worldId: "abyssal-sanctum",
    levelId: 6,
    kind: "epilogue",
    title: { fr: "Mouvement restauré", en: "Motion Restored" },
    trigger: { kind: "level_cleared", levelId: 6 },
    startNodeId: "line",
    nodes: {
      line: {
        id: "line",
        mood: "proud",
        text: {
          fr: "Le premier organe s'éveille : le Mouvement. Je sens les couloirs de la Forge de Braise s'ouvrir au loin !",
          en: "The first organ wakes: Motion. I can feel the Ember Forge opening in the distance!",
        },
        end: true,
      },
    },
  },
  {
    id: "epilogue_w2_boss",
    worldId: "ember-forge",
    levelId: 12,
    kind: "epilogue",
    title: { fr: "Pouls restauré", en: "Pulse Restored" },
    trigger: { kind: "level_cleared", levelId: 12 },
    startNodeId: "line",
    nodes: {
      line: {
        id: "line",
        mood: "excited",
        text: {
          fr: "La Forge bat comme un cœur d'ambre. Le Pouls de la machine est revenu — cap sur l'Observatoire Astral.",
          en: "The Forge beats like an amber heart. The machine's Pulse is back — onward to the Astral Observatory.",
        },
        end: true,
      },
    },
  },
  {
    id: "epilogue_w3_boss",
    worldId: "astral-observatory",
    levelId: 18,
    kind: "epilogue",
    title: { fr: "Vue restaurée", en: "Sight Restored" },
    trigger: { kind: "level_cleared", levelId: 18 },
    startNodeId: "line",
    nodes: {
      line: {
        id: "line",
        mood: "proud",
        text: {
          fr: "Les constellations s'alignent ! Grâce à la Vue, les choix conditionnels n'ont plus de secrets pour toi.",
          en: "The constellations align! With Sight restored, conditional branches hold no secrets from you.",
        },
        end: true,
      },
    },
  },
  {
    id: "epilogue_w4_boss",
    worldId: "sunken-jade",
    levelId: 24,
    kind: "epilogue",
    title: { fr: "Mémoire restaurée", en: "Memory Restored" },
    trigger: { kind: "level_cleared", levelId: 24 },
    startNodeId: "line",
    nodes: {
      line: {
        id: "line",
        mood: "calm",
        text: {
          fr: "Le Caveau de Jade brille d'une clarté oubliée. Mes anciens souvenirs reviennent par fragments...",
          en: "The Jade Vault glows with forgotten clarity. My old memories are returning in fragments...",
        },
        end: true,
      },
    },
  },
  {
    id: "epilogue_w5_boss",
    worldId: "echo-caverns",
    levelId: 30,
    kind: "epilogue",
    title: { fr: "Voix restaurée", en: "Voice Restored" },
    trigger: { kind: "level_cleared", levelId: 30 },
    startNodeId: "line",
    nodes: {
      line: {
        id: "line",
        mood: "excited",
        text: {
          fr: "Les cavernes chantent d'une seule voix ! La machine peut enfin écouter et répondre au monde.",
          en: "The caverns sing in unison! The machine can finally listen and answer the world.",
        },
        end: true,
      },
    },
  },
  {
    id: "epilogue_w6_boss",
    worldId: "runestone-citadel",
    levelId: 36,
    kind: "epilogue",
    title: { fr: "Esprit restauré", en: "Mind Restored" },
    trigger: { kind: "level_cleared", levelId: 36 },
    startNodeId: "line",
    nodes: {
      line: {
        id: "line",
        mood: "proud",
        text: {
          fr: "Six sanctuaires résonnent à l'unisson. Le Sanctuaire du Maître t'attend, archiviste.",
          en: "Six sanctums resonate as one. The Master's Sanctum awaits you, archivist.",
        },
        end: true,
      },
    },
  },
  {
    id: "epilogue_w7_boss",
    worldId: "masters-sanctum",
    levelId: 40,
    kind: "epilogue",
    title: { fr: "Algorithme Éternel", en: "Eternal Algorithm" },
    trigger: { kind: "level_cleared", levelId: 40 },
    startNodeId: "line",
    nodes: {
      line: {
        id: "line",
        mood: "excited",
        text: {
          fr: "Algorune respire à nouveau tout entier. Merci d'avoir rallumé chacune de ses runes, Maître.",
          en: "Algorune breathes whole once more. Thank you for relighting every last rune, Master.",
        },
        end: true,
      },
    },
  },
];

export function getPrologueForLevel(levelId: number): DialogueScene | undefined {
  return DIALOGUE_SCENES.find((s) => s.kind === "prologue" && s.levelId === levelId);
}

export function getEpilogueForLevel(levelId: number): DialogueScene | undefined {
  return DIALOGUE_SCENES.find((s) => s.kind === "epilogue" && s.levelId === levelId);
}
