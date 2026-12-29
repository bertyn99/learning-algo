import type { CodexEntry } from "../../schemas/narrative.zod";

/**
 * Field Journal Codex: 9 Core Algorithmic Concepts + 7 Sanctum Lore Entries.
 * Unlocks are purely derived from `ProgressSave` (only `codexRead[]` is persisted).
 * Each entry hides a Gilded Architect Margin Note behind a Big-O seal or 3★ Boss clear.
 */
export const CODEX_ENTRIES: readonly CodexEntry[] = [
  // ── 9 Concepts ──────────────────────────────────────────────────────
  {
    id: "concept_movement_jump",
    category: "concept",
    conceptId: "movement_jump",
    title: { fr: "Séquences & Sauts", en: "Sequences & Jumps" },
    vignette: {
      fr: "Avant que la machine ne pense, elle devait apprendre à poser un pied devant l'autre.",
      en: "Before the machine could think, it had to learn to place one foot before the next.",
    },
    summary: {
      fr: "Un algorithme exécute des instructions dans l'ordre exact où tu les alignes.",
      en: "An algorithm executes instructions in the exact order you arrange them.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 1 },
    architectTitle: { fr: "Exécution séquentielle", en: "Sequential Execution" },
    architectNote: {
      fr: "Tout programme impératif repose sur une horloge d'instructions déterministe : chaque pas dépend strictement du précédent.",
      en: "Every imperative program rests on a deterministic instruction clock: each step depends strictly on the previous state.",
    },
    architectWhen: { kind: "level_cleared", levelId: 6, minStars: 3 },
  },
  {
    id: "concept_switch_door",
    category: "concept",
    conceptId: "switch_door",
    title: { fr: "Interrupteurs & Portes", en: "Switches & Doors" },
    vignette: {
      fr: "Certaines pierres répondent à une pression lointaine : l'ordre change tout.",
      en: "Certain stones answer a distant weight: ordering changes everything.",
    },
    summary: {
      fr: "Les actions modifient l'état du monde ; une étape doit parfois en préparer une autre.",
      en: "Actions mutate world state; one step must often unlock the next.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 4 },
    architectTitle: { fr: "Dépendance d'état", en: "State Dependency" },
    architectNote: {
      fr: "Activer un interrupteur avant de franchir une porte illustre une précondition : f(x) n'est valide que si l'état S le permet.",
      en: "Triggering a switch before crossing a door illustrates a precondition: f(x) is valid only when state S allows it.",
    },
    architectWhen: { kind: "level_cleared", levelId: 6, minStars: 3 },
  },
  {
    id: "concept_fixed_loop",
    category: "concept",
    conceptId: "fixed_loop",
    title: { fr: "Boucles Bornées", en: "Fixed Loops" },
    vignette: {
      fr: "Les forgerons ne gravaient pas dix fois le même signe : ils pliaient le temps.",
      en: "The forge-masters never carved the same rune ten times: they folded time.",
    },
    summary: {
      fr: "Répéter (N) regroupe un motif identique pour raccourcir et clarifier ton code.",
      en: "Repeat (N) folds an identical pattern to shorten and clarify your code.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 7 },
    architectTitle: { fr: "Complexité & Compression", en: "Compression & Iteration" },
    architectNote: {
      fr: "Une boucle bornée réduit la taille du programme (Kolmogorov) tout en gardant un coût d'exécution linéaire O(n).",
      en: "A bounded loop compresses program length (Kolmogorov) while keeping execution time linear O(n).",
    },
    architectWhen: { kind: "big_o_earned", levelId: 12 },
  },
  {
    id: "concept_if_rune",
    category: "concept",
    conceptId: "if_rune",
    title: { fr: "Capteurs & Conditions", en: "Sensors & Branching" },
    vignette: {
      fr: "Quand deux échos divergent, seule une question juste garde la lanterne allumée.",
      en: "When two echoes diverge, only the right question keeps the lantern lit.",
    },
    summary: {
      fr: "Si / Sinon adapte ton algorithme au terrain qu'il découvre pendant l'exécution.",
      en: "If / Else adapts your algorithm to the terrain it discovers at runtime.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 13 },
    architectTitle: { fr: "Automates finis", en: "Finite Automata" },
    architectNote: {
      fr: "En lisant un symbole (○ △ ◇) pour choisir une transition, ton robot agit comme un automate à états finis déterministe.",
      en: "By reading a symbol (○ △ ◇) to pick a transition, your robot behaves like a deterministic finite automaton.",
    },
    architectWhen: { kind: "big_o_earned", levelId: 18 },
  },
  {
    id: "concept_memory_vars",
    category: "concept",
    conceptId: "memory_vars",
    title: { fr: "Cristaux de Mémoire", en: "Memory Crystals" },
    vignette: {
      fr: "Le jade conserve ce que le vent efface : chaque nombre y trouve son refuge.",
      en: "Jade preserves what the wind erases: every number finds shelter there.",
    },
    summary: {
      fr: "Les variables [A] et [B] mémorisent une valeur pour la lire, l'incrémenter ou comparer.",
      en: "Variables [A] and [B] store a value so you can read, update, or compare it.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 19 },
    architectTitle: { fr: "Invariant de boucle", en: "Loop Invariant" },
    architectNote: {
      fr: "Maintenir la relation exacte entre un compteur [A] et les éclats récoltés est le secret pour prouver qu'une boucle fonctionne toujours.",
      en: "Maintaining the exact relation between counter [A] and collected shards is how you prove a loop always works.",
    },
    architectWhen: { kind: "big_o_earned", levelId: 24 },
  },
  {
    id: "concept_while_loop",
    category: "concept",
    conceptId: "while_loop",
    title: { fr: "Boucle Tant Que", en: "While Loop" },
    vignette: {
      fr: "Certains couloirs n'ont pas de fin connue d'avance : on avance jusqu'au signal.",
      en: "Some halls have no fixed length: you walk until the signal answers.",
    },
    summary: {
      fr: "Tant Que répète ses blocs aussi longtemps qu'une condition reste vraie.",
      en: "While repeats its blocks for as long as a condition holds true.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 22 },
    architectTitle: { fr: "Terminaison & Variant", en: "Termination & Variant" },
    architectNote: {
      fr: "Pour éviter une boucle infinie, chaque itération doit rapprocher un « variant » strictement de sa borne d'arrêt.",
      en: "To avoid an infinite loop, every iteration must strictly move a variant closer to its stopping bound.",
    },
    architectWhen: { kind: "level_cleared", levelId: 24, minStars: 3 },
  },
  {
    id: "concept_voice_io",
    category: "concept",
    conceptId: "voice_io",
    title: { fr: "Voix & Entrées / Sorties", en: "Voice & I/O" },
    vignette: {
      fr: "Une porte qui parle ne s'ouvre qu'à celui qui écoute vraiment sa réponse.",
      en: "A speaking gate opens only for the one who truly listens to its reply.",
    },
    summary: {
      fr: "Demander, écouter dans [E] puis répondre relie ton programme au monde extérieur.",
      en: "Asking, listening into [E], then replying connects your program to the outside world.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 25 },
    architectTitle: { fr: "Protocole Entrée / Sortie", en: "Input / Output Protocol" },
    architectNote: {
      fr: "Un algorithme interactif traite un flux inconnu en temps constant O(1) dès lors qu'il évite de tout mémoriser.",
      en: "An interactive algorithm handles an unknown stream in O(1) time when it avoids buffering everything.",
    },
    architectWhen: { kind: "big_o_earned", levelId: 30 },
  },
  {
    id: "concept_proc_params",
    category: "concept",
    conceptId: "proc_params",
    title: { fr: "Procédures Paramétrées", en: "Parameterized Procedures" },
    vignette: {
      fr: "Graver un plan une seule fois pour bâtir dix tours de tailles différentes.",
      en: "Carve one blueprint to raise ten towers of different heights.",
    },
    summary: {
      fr: "Une procédure PROC 1(n) encapsule une idée réutilisable et adaptable par paramètre.",
      en: "A procedure PROC 1(n) encapsulates a reusable idea parameterized by n.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 31 },
    architectTitle: { fr: "Abstraction & Pile d'appel", en: "Abstraction & Call Stack" },
    architectNote: {
      fr: "Chaque appel empile un cadre d'exécution avec sa propre valeur de n — le fondement de la modularité logicielle.",
      en: "Each call pushes a stack frame with its own value of n — the bedrock of modular software.",
    },
    architectWhen: { kind: "big_o_earned", levelId: 36 },
  },
  {
    id: "concept_binary_probe",
    category: "concept",
    conceptId: "binary_probe",
    title: { fr: "Recherche Binaire", en: "Binary Search" },
    vignette: {
      fr: "Plutôt que d'ouvrir chaque porte, divise le royaume en deux à chaque murmure.",
      en: "Rather than trying every door, halve the kingdom with each whisper.",
    },
    summary: {
      fr: "Tester le milieu d'un intervalle réduit l'espace de recherche de moitié à chaque essai.",
      en: "Probing the midpoint of a range cuts the search space in half every step.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 38 },
    architectTitle: { fr: "Complexité Logarithmique O(log n)", en: "Logarithmic Time O(log n)" },
    architectNote: {
      fr: "Avec la recherche binaire, trouver une cible parmi un million d'options ne demande jamais plus de 20 essais.",
      en: "With binary search, locating a target among one million possibilities never takes more than 20 probes.",
    },
    architectWhen: { kind: "big_o_earned", seal: "O(log n)" },
  },

  // ── 7 Sanctums ──────────────────────────────────────────────────────
  {
    id: "sanctum_abyssal",
    category: "sanctum",
    worldId: "abyssal-sanctum",
    title: { fr: "Sanctuaire Abyssal", en: "Abyssal Sanctum" },
    vignette: {
      fr: "Ses monolithes d'ardoise conservent le premier souffle : le Mouvement.",
      en: "Its slate monoliths keep the first breath: Motion.",
    },
    summary: {
      fr: "Six salles calmes pour maîtriser la séquence, le saut et les portes.",
      en: "Six calm chambers to master sequence, jump, and switch gates.",
    },
    unlockWhen: { kind: "always" },
    architectTitle: { fr: "Premier organe : Mouvement", en: "First Organ: Motion" },
    architectNote: {
      fr: "Lumen y a ouvert les yeux pour la première fois depuis le Grand Silence.",
      en: "Lumen opened its eyes here for the first time since the Great Silence.",
    },
    architectWhen: { kind: "level_cleared", levelId: 6, minStars: 3 },
  },
  {
    id: "sanctum_ember",
    category: "sanctum",
    worldId: "ember-forge",
    title: { fr: "Forge de Braise", en: "Ember Forge" },
    vignette: {
      fr: "Sous le basalte, des veines d'ambre battent au rythme des boucles.",
      en: "Beneath the basalt, amber veins beat to the rhythm of loops.",
    },
    summary: {
      fr: "Les dalles fissurées punissent les détours inutiles : chaque boucle compte.",
      en: "Cracked slabs punish wasted detours: every loop counts.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 7 },
    architectTitle: { fr: "Deuxième organe : Pouls", en: "Second Organ: Pulse" },
    architectNote: {
      fr: "Le cœur thermique d'Algorune s'exprime uniquement par cycles réguliers.",
      en: "Algorune's thermal core speaks exclusively in regular cycles.",
    },
    architectWhen: { kind: "level_cleared", levelId: 12, minStars: 3 },
  },
  {
    id: "sanctum_astral",
    category: "sanctum",
    worldId: "astral-observatory",
    title: { fr: "Observatoire Astral", en: "Astral Observatory" },
    vignette: {
      fr: "Des îles d'obsidienne suspendues sous des anneaux de lumière prune.",
      en: "Obsidian islands suspended beneath rings of plum starlight.",
    },
    summary: {
      fr: "Ici, l'Oracle teste plusieurs réalités : seule la logique conditionnelle survit.",
      en: "Here the Oracle tests multiple realities: only conditional logic survives.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 13 },
    architectTitle: { fr: "Troisième organe : Vue", en: "Third Organ: Sight" },
    architectNote: {
      fr: "Les lampes d'éclipse furent conçues pour révéler ceux qui agissent sans observer.",
      en: "Eclipse lamps were built to reveal anyone who acts without observing first.",
    },
    architectWhen: { kind: "level_cleared", levelId: 18, minStars: 3 },
  },
  {
    id: "sanctum_jade",
    category: "sanctum",
    worldId: "sunken-jade",
    title: { fr: "Caveau de Jade", en: "Sunken Jade Vault" },
    vignette: {
      fr: "Une bibliothèque engloutie où les nombres brillent comme des émeraudes.",
      en: "A sunken library where numbers gleam like emeralds.",
    },
    summary: {
      fr: "Maîtrise les cristaux [A] et [B] pour franchir des salles de longueur variable.",
      en: "Master crystals [A] and [B] to cross halls of varying length.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 19 },
    architectTitle: { fr: "Quatrième organe : Mémoire", en: "Fourth Organ: Memory" },
    architectNote: {
      fr: "Avant le Silence, Lumen y rangeait les noms de tous les archivistes.",
      en: "Before the Silence, Lumen stored every archivist's name inside this vault.",
    },
    architectWhen: { kind: "level_cleared", levelId: 24, minStars: 3 },
  },
  {
    id: "sanctum_echo",
    category: "sanctum",
    worldId: "echo-caverns",
    title: { fr: "Cavernes d'Écho", en: "Echo Caverns" },
    vignette: {
      fr: "Le calcaire cristallin répète les mots justes et enferme le silence.",
      en: "Crystalline limestone repeats true words and seals away silence.",
    },
    summary: {
      fr: "Dialogue avec les monolithes pour franchir les portes des murmures.",
      en: "Converse with monoliths to pass through the whisper gates.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 25 },
    architectTitle: { fr: "Cinquième organe : Voix", en: "Fifth Organ: Voice" },
    architectNote: {
      fr: "Le cristal [E] fut accordé sur la fréquence exacte de la confiance.",
      en: "Crystal [E] was tuned to the exact frequency of trust.",
    },
    architectWhen: { kind: "level_cleared", levelId: 30, minStars: 3 },
  },
  {
    id: "sanctum_citadel",
    category: "sanctum",
    worldId: "runestone-citadel",
    title: { fr: "Citadelle des Runes", en: "Runestone Citadel" },
    vignette: {
      fr: "Des flèches d'albâtre bâties par motifs imbriqués sur deux étages.",
      en: "Alabaster spires raised from nested patterns across two floors.",
    },
    summary: {
      fr: "Combine procédures paramétrées et logique booléenne dans la grande synthèse.",
      en: "Combine parameterized procedures and boolean logic in grand synthesis.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 31 },
    architectTitle: { fr: "Sixième organe : Esprit", en: "Sixth Organ: Mind" },
    architectNote: {
      fr: "L'architecture à deux étages reflète la pensée hiérarchique : abstraire pour mieux voir.",
      en: "Its two-floor architecture mirrors hierarchical thought: abstract to see further.",
    },
    architectWhen: { kind: "level_cleared", levelId: 36, minStars: 3 },
  },
  {
    id: "sanctum_masters",
    category: "sanctum",
    worldId: "masters-sanctum",
    title: { fr: "Sanctuaire du Maître", en: "The Master's Sanctum" },
    vignette: {
      fr: "Un miroir d'obsidienne étoilée où la machine se comprend elle-même.",
      en: "A mirror of starlit obsidian where the machine understands itself.",
    },
    summary: {
      fr: "Quatre épreuves ultimes : récursion, recherche binaire et l'Algorithme Éternel.",
      en: "Four ultimate trials: recursion, binary search, and the Eternal Algorithm.",
    },
    unlockWhen: { kind: "level_cleared", levelId: 37 },
    architectTitle: { fr: "Septième organe : Miroir", en: "Seventh Organ: Mirror" },
    architectNote: {
      fr: "Un algorithme qui s'analyse lui-même touche à la frontière de la sagesse.",
      en: "An algorithm that inspects itself touches the edge of wisdom.",
    },
    architectWhen: { kind: "level_cleared", levelId: 40, minStars: 3 },
  },
];
