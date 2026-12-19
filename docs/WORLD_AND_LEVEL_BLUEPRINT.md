# Algorune — World & Level System Blueprint (v2.2 — 40-Level Master Spec)

> **Status:** Approved v2 Campaign & Game Loop Blueprint (supersedes the legacy 4-world / 20-level progression in [GAME_DESIGN_PLAN.md](./GAME_DESIGN_PLAN.md)).
> **Vision:** Teach **all core foundations of algorithms** — **Sequences, Counted & Conditional Loops, Branching & Boolean Logic, Variables, User Input (Typing, 1-Tap Chips & Voice/Mic), Spoken Output (Voipi TTS), Parameterized Procedures, and Advanced Recursion / Binary Halving** — across **40 handcrafted levels** featuring **diverse spatial topologies (1–5 lanes, 1–2 floors max, fragmented islands, open fields)**, **multi-path complexity mastery**, **flexible multi-lamp / non-lamp validation**, and **living audio powered by Gemini API (SFX/Ambience) + Voipi (TTS)**.

---

## 1. Core Game Loop (The Living IPO Loop)

Algorune evolves from _"place blocks → watch bot"_ into an interactive **Input → Process → Output (IPO)** loop that stays **100% pure, deterministic, and time-travel debuggable**:

```mermaid
flowchart LR
    A["1. Scout Ruin & Topology<br/>(Lanes, Floors, Islands, Totems)"] --> B["2. Weave Runes<br/>(Blocks + Memory Crystals)"]
    B --> C["3. Live Run & Interact<br/>(Mic / Chips / Keyboard Orb)"]
    C --> D["4. Bot Acts & Speaks<br/>(Move, Lamps, Voipi SAY, Gemini SFX)"]
    D --> E{"Oracle Trial?"}
    E -- "Yes" --> F["5. Oracle Echoes (4x)<br/>(2-3 hidden cases, muted TTS + bubbles)"]
    E -- "No" --> G["6. Score, Runic Seals / Big-O<br/>& Multi-Path Teaser"]
    F -- "Pass" --> G
    F -- "Fail" --> H["Time-Travel Debug +<br/>Single Voipi Spoken Diagnostic"]
    D -- "Fail" --> H
    H --> B
```

### Pure Input-Tape Replay (Live Input + Time-Travel Scrubbing)

- **Stateless Replay (`runProgram(level, main, proc1, inputTape)`):** The headless VM computes deterministically from start (`< 1ms` within `MAX_STEPS = 250`). Whenever it hits an `ASK` or `LISTEN` beyond `inputTape.length`, it returns `{ status: "WAITING_FOR_INPUT", prompt, traceFrames }`.
- **In-World Prompt Orb:** The Sprite Bot pauses beside the Echo Monolith and displays a bounded prompt validated by `inputSpec` (e.g., `{ kind: "integer", min: 1, max: 5 }` or `{ kind: "choice", options: [...] }`):
  - **Co-Primary Controls:** **Mic Orb** + **Large 1-Tap Command/Number Chips** + **Keyboard** share equal visual weight (works seamlessly in Firefox, Brave, iPadOS Safari, noisy classrooms, and school firewalls).
- **Seamless Scrubbing & Input Editing:** Captured values append to `inputTape` and visually fly into their **Memory Crystal**. Scrubbing backward/forward replays the recorded tape without re-prompting; clicking an **"Edit Input"** chip on the timeline truncates `inputTape` at that point and re-prompts live.
- **Oracle Multi-Case Verification (Anti-Hardcoding):** After the player's live interactive run passes, Oracle levels run **2–3 automated verification echoes** at `4×` speed with alternate inputs or hidden rune layouts. During `4×` echoes, live Voipi TTS is muted in favor of crisp speech bubbles + Gemini chime SFX; if an echo fails, **one** spoken Voipi diagnostic explains _why_ (e.g., _"Ça marche pour 3, mais pour 5 ton robot s'est arrêté à 3 !"_).

---

## 2. Spatial Topology & Arena Architecture (Lanes, Floors, Islands & Fields)

To break away from repetitive single-corridor grids and make **Multi-Path Complexity**, **Branching**, and **Loops** physically legible, every level is authored from a catalog of **4 spatial archetypes** (and combinations thereof):

| Topology Archetype           | Variants                                      | Isometric & Gameplay Rules                                                                                                                                                                                                                                                                                                        | Best Algorithmic Fit                                                                                                                                                                |
| :--------------------------- | :-------------------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Multi-Lane Corridors**     | **1, 2, 3, 4, or 5 lanes**                    | Parallel or branching stone tracks separated by `void` or low dividers, connected via crosswalks, switches, or teleporters.                                                                                                                                                                                                       | **1-lane:** Focused onboarding · **2–3 lanes:** `IF/ELSE` splits & Multi-Path complexity · **4–5 lanes:** Nested loops, `PROC 1(n)` per lane, multi-lane filtering & binary search! |
| **Multi-Floor Sanctums**     | **1 to 2 floors max** (`floor: 0 \| 1`)       | Hard cap at **2 floors** to preserve crisp isometric readability (no blind 3-story occlusion). Floors link via `JUMP` stairs, switches/bridges, or inter-floor `teleport` pads. **Visibility Rule:** Upper-floor slabs never completely obscure a walkable lower-floor tile (use translucent cutaway arches where bridges cross). | Elevation decomposition, vertical multi-path shortcuts (low safe floor vs. high fast floor), nested stair spirals.                                                                  |
| **Fragmented Islands**       | Archipelago clusters (`2–6` floating islands) | Disconnected monolith clusters suspended over the abyss, linked by `teleport` pairs, retractable `switch → bridge` spans, or `cracked` one-way stepping-stones.                                                                                                                                                                   | Teleporter shortcuts, `IF_RUNE` portal dispatch, `WHILE` bridge-length sensing, Guarded Recursion.                                                                                  |
| **Open Fields / Courtyards** | Full `5×5` to `8×8` stone plazas              | Contiguous 2D grids with obstacles, rune patterns, shards, and scattered beacons.                                                                                                                                                                                                                                                 | 2D nested loops (`rows × cols`), pattern-matching `exact_state` lamps, freeform Voice-Piloted Golem mazes.                                                                          |

---

## 3. Audio, Voice & Privacy Architecture (Gemini API + Voipi TTS)

| Layer                                | Engine                                            | Gameplay & Pedagogical Role                                                                                                                                                                             | Production / Safety Rules                                                                                                                                                                                              |
| :----------------------------------- | :------------------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **World Soundscapes & Reactive SFX** | **Gemini API**                                    | Distinct ambient beds per world + tactile rune SFX (`MOVE`, `JUMP`, `LIGHT` ignite/extinguish, `LOOP` pitch-ascending tick, `IF` true chime vs. false stone thud, crystal charge, `TELEPORT`, `CRACK`). | Pre-generated asset pack served from `public/audio/` or R2 (`0ms` latency, `$0` per play).                                                                                                                             |
| **Spirit Guide Narrator & Hints**    | **Voipi TTS**                                     | Speaks level introductions, 3-tier hints, and failure diagnostics in FR/EN — removes reading barriers for ages **7–11**.                                                                                | Pre-generated or cached by `(levelId, lang, cueId)` in KV/R2.                                                                                                                                                          |
| **Programmable `SAY` Block**         | **Voipi TTS**                                     | First-class algorithmic **Output** block! Speaks literals or crystal values (`SAY([A])`) to unlock **Whisper Gates** and confirm bot actions.                                                           | Pre-baked static phrasebook (`0–20` + curated rune words). Dynamic `/api/tts` calls are length-capped, profanity-filtered, rate-limited, and cached by `(lang, normalizedText)` hash. Muted during `4×` Oracle Echoes. |
| **Voice Input (`LISTEN`)**           | **Opt-in Web Speech + Local Phonetic Normalizer** | Captures spoken commands/numbers (`"avance"`, `"trois"`). Handles kids' speech & FR/EN homophones (`"deux"/"de"`, `"trois"/"toi"`, `"two"/"to"`, `"four"/"for"`).                                       | **RGPD Art. 8 / COPPA Safe:** Voice is strictly opt-in and **never streamed to external LLMs by default**. Local zero-latency phonetic dictionary per locale; 1-tap chips & keyboard are always co-primary.            |

---

## 4. Honest Complexity Mastery & Exploit-Proof Win Validation

### A. Decoupling Runic Mastery Seals from True Big-O Complexity

1. **Runic Mastery Seals (All 40 Levels):**
   - **1★ Clear Seal:** Solved via _any_ valid path (e.g., brute-force lane or manual sequence) — guarantees a **Low Floor**.
   - **Swift Rune (`⚡` — Optimal Path):** Cleared within strict runtime `maxSteps` (unreachable via the brute-force path; evaluated on **runtime execution**, never static AST presence).
   - **Compact Rune (`◇` — DRY Code):** Cleared within `parCommands` (rewards `REPEAT`, `IF/ELSE`, `PROC`).
   - **Architect Seal (`3★ / S-Rank`):** Combines optimal route/code _and_ optional bonus objectives (for `hybrid` levels, star tiers explicitly reward optional lamps rather than penalizing detour steps).
2. **True Asymptotic Big-O Badges (Oracle-Scaled Levels in Worlds 4–6 & Master's Sanctum ONLY):**
   - Awarded **exclusively** when input size `n` genuinely varies across Oracle test cases:
     - **`O(1)` Constant Seal:** E.g., Level 5.4 Voice Cipher (`CHANGE [A] +2; SAY([A])` opens the Whisper Gate in constant steps regardless of `n`, vs. walking an `n`-tile lever lane).
     - **`O(n)` Linear Seal:** Single-pass accumulation or `WHILE` traversal across variable bridge lengths (`n = 3, 5, 7`), vs. naive `O(n²)` re-walking.
     - **`O(log n)` Halving Seal:** Earned strictly via genuine search-space halving in **Master's Sanctum Level 38 (M2 — The Binary Vault)**!

### B. Exploit-Proof Multi-Lamp & Non-Lamp Win Conditions (`winCondition`)

`vm.ts` is the **single source of truth** for victory validation (removing the legacy duplicate `store.isWin` check):

| Win Mode                   | Rule & Anti-Exploit Guard                                                                                                                                                                           | Pedagogical Fit                                                                               |
| :------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| **`all_lit`**              | Every required lamp must end **ON**. (`LIGHT` is safe/idempotent-ON in Worlds 1–2 so beginners don't accidentally extinguish lamps.)                                                                | Sequences, Loops, Procedures.                                                                 |
| **`at_least(k)`**          | At least `k` lamps end **ON** (out of `m > k` placed across distinct lanes/floors/islands).                                                                                                         | **Multi-Path Complexity** — long safe lane vs. clever shortcut.                               |
| **`exact_state`**          | Each lamp specifies `initialLit` and `targetLit`. Introduces **Eclipse Lamps** in World 3 (`LIGHT` toggles ON ↔ OFF with distinct extinguish sparks + audio cue).                                   | **Conditions (`IF` / `IF-ELSE`) & Filtering** — light `△` lamps, extinguish cursed `○` lamps! |
| **`dynamic_count(truth)`** | Lit lamp count must equal an **engine-owned ground truth** (`"input:0"`, `"shards_total"`, or `oracleCase.expectedLitCount`) — _never_ a player-mutable variable (prevents `SET [A]=0` self-forge). | **Variables + Dynamic Loops + I/O**.                                                          |
| **`reach_exit`**           | Bot finishes on an **Exit Portal** (0 lamps required). Threshold Gates on counting levels verify both `[A] >= k` _and_ `shardsCollected >= k` (prevents `SET [A]=3` forge).                         | **Mazes, `WHILE`, Voice-Piloted Golem.**                                                      |
| **`whisper_speech`**       | Bot executes `SAY(value)` **while standing on or facing the Whisper Gate tile** matching the target/computed value.                                                                                 | **Variables + Math + Voipi TTS Output**.                                                      |
| **`hybrid`**               | Primary objective grants `1★` clear; optional bonus lamps (`optional: true`) unlock `2–3★` & Architect Seal without step-count penalties.                                                           | **Risk/Reward Multi-Path Exploration.**                                                       |

---

## 5. Algorithmic Block Palette & Prerequisite Order

> **Zero Visual Collision:** Floor sensor runes keep geometric glyphs (`○ △ ◇ ⬡`). Memory Crystals use distinct **labeled faceted gem badges**: **`[A]` Sapphire**, **`[B]` Amber**, and **`[E]` Coral Echo**.
> **Zero Prerequisite Inversions:** **Variables (World 4)** are taught strictly before **User Input & Voice I/O (World 5)**, and **Debug levels** never introduce new mechanics.

### Kid-Friendly Variable System

- Max **3 visual Memory Crystals** (`[A]`, `[B]`, `[E]`), displayed live beside the Sprite Bot and inspectable at every frame in the Time-Travel Debugger.
- **2 Shape-Coded Types:** `Number` (hexagonal integer pill) vs. `Word` (rounded speech pill) — invalid plugs are prevented by construction.
- Toggleable **Live Code Drawer** (FR/EN Pseudocode / Python / JavaScript) gives ages **12–20** full syntax parity.

### Complete Block Unlock Schedule

| World                                   | New Blocks Unlocked                                                                                                  | New Tile / World Mechanics                                                                                      |
| :-------------------------------------- | :------------------------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------------------- |
| **W1 — Abyssal Sanctum** (Lv 1–6)       | `MOVE`, `TURN_L`, `TURN_R`, `JUMP`, `LIGHT` (ignite)                                                                 | 1–2 Floors (`H0–H1`), `switch ↔ door`, `at_least(1)`, `hybrid`                                                  |
| **W2 — Ember Forge** (Lv 7–12)          | `REPEAT (1..9)` (nestable)                                                                                           | `cracked` slabs, 2–4 lane arenas, open fields                                                                   |
| **W3 — Astral Observatory** (Lv 13–18)  | `IF_RUNE`, `IF / ELSE`                                                                                               | `sensorRune` (`○ △ ◇ ⬡`), `teleport`, **Eclipse Lamps** (`exact_state`), Fragmented Islands, **Oracle Trials**  |
| **W4 — Sunken Jade Vault** (Lv 19–24)   | `READ_TILE -> [A]`, `SET [A] = 0`, `CHANGE [A] ±n`, Comparisons (`=`, `>`, `<`, `>=`), `REPEAT([A])`, `WHILE (cond)` | **Shard Pickups**, **Threshold Gates**, Variable-length bridges, `dynamic_count`                                |
| **W5 — Echo Caverns** (Lv 25–30)        | `ASK (bounded) -> [E]/[A]`, `LISTEN (mic/chips) -> [E]/[A]`, `IF_WORD`, `SAY (text/var)` (Voipi TTS)                 | **Echo Monoliths**, **Whisper Gates** (`whisper_speech`), **Exit Portals** (`reach_exit`), Voice-Piloted Fields |
| **W6 — Citadelle des Runes** (Lv 31–36) | `PROC 1`, `PROC 1(n)`, Boolean `AND / OR / NOT`                                                                      | 3–5 Lane Monuments, 2-Floor Archipelagos, Grand Oracle Trials                                                   |
| **W7 — Master's Sanctum** (Lv 37–40)    | Guarded Recursion (`PROC 1` self-call), `DIV 2` (midpoint halving)                                                   | Optional High-Ceiling Act (ages 13–20) — True `O(log n)` Binary Vault & 5-Lane Grand Capstone!                  |

---

## 6. The Complete 40-Level Curriculum (36 Campaign + 4 Master's Sanctum)

### World 1 — Abyssal Sanctum (`abyssal-sanctum`, Levels 1–6)

- **Theme & Audio:** Abyssal indigo slate + seafoam-mint (`#8CE5C6`); slate chimes & cavern water drops (Gemini) + warm Voipi Spirit Guide intros.
- **Core Pillar:** **Sequences, Spatial Orientation, Elevation (`JUMP`), Switches & Multi-Path Intro.**

|   #   | Code | Title (EN / FR)                             | Beat            | Topology                          | Knowledge Applied                                           | Win Condition                                   | Multi-Path / Mastery Tiers                                            |
| :---: | :--: | :------------------------------------------ | :-------------- | :-------------------------------- | :---------------------------------------------------------- | :---------------------------------------------- | :-------------------------------------------------------------------- |
| **1** | 1.1  | First Glimmer / _Première Lueur_            | Teach           | **1-Lane** (1 Floor)              | `MOVE`, `LIGHT`                                             | `all_lit` (1 lamp)                              | Onboarding baseline (`100%` clear)                                    |
| **2** | 1.2  | Ledges & Turns / _Corniches et Virages_     | Teach-2         | **2-Lane** (2 Floors)             | `TURN_L/R`, `JUMP` (`F0 → F1`)                              | `all_lit` (2 lamps)                             | Efficient turns (`Swift` vs wide detour)                              |
| **3** | 1.3  | Broken Trail / _Sentier Brisé_              | Debug           | **1-Lane** (2 Floors)             | Fix 1 wrong turn & missing `JUMP` _(zero new mechanics)_    | `all_lit` (1 lamp on `F1`)                      | Introduces Time-Travel Debugger                                       |
| **4** | 1.4  | The Arcane Gate / _La Porte Arcanique_      | Apply           | **Open Field** `5×5` (1 Floor)    | `switch ↔ door` + route planning                            | `all_lit` (2 lamps)                             | Optimal tour order (`Swift`)                                          |
| **5** | 1.5  | Twin Terraces / _Terrasses Jumelles_        | Multi-Path      | **2-Lane** (2 Floors)             | Low flat `switch → door` lane vs. upper `JUMP` terrace lane | `at_least(1)` (2 lamps across lanes)            | **Flat detour (`1★`)** · **Upper `JUMP` lane (`3★ Swift + Compact`)** |
| **6** | 1.6  | Sanctum Awakening / _L'Éveil du Sanctuaire_ | Boss + Chest #1 | **Fragmented Islands** (2 Floors) | Sequences + `JUMP` + `switch ↔ door`                        | `hybrid` (2 main lamps + 1 optional cliff lamp) | Main lamps (`1★`) · All 3 via upper island (`3★ Architect`)           |

---

### World 2 — Ember Forge (`ember-forge`, Levels 7–12)

- **Theme & Audio:** Volcanic basalt & sandstone + molten amber (`#F59E0B` / `#FDE047`); anvil percussion & pitch-ascending loop ticks (Gemini).
- **Core Pillar:** **Counted Loops (`REPEAT N`, Nested Loops) + Cracked Slabs.**

|   #    | Code | Title (EN / FR)                            | Beat            | Topology                         | Knowledge Applied                                                        | Win Condition                                       | Multi-Path / Mastery Tiers                                              |
| :----: | :--: | :----------------------------------------- | :-------------- | :------------------------------- | :----------------------------------------------------------------------- | :-------------------------------------------------- | :---------------------------------------------------------------------- |
| **7**  | 2.1  | Molten Corridor / _Couloir de Braise_      | Teach           | **1-Lane** (1 Floor)             | `REPEAT (N)` + `MOVE`, `LIGHT`                                           | `all_lit` (1 lamp, 6 tiles away)                    | Manual (`1★`) · `REPEAT 6` (`3★ Compact`)                               |
| **8**  | 2.2  | Fragile Stairs / _Marches Fragiles_        | Teach-2         | **2-Lane** (2 Floors)            | Multi-block `REPEAT { JUMP, LIGHT }` + `cracked` slabs                   | `all_lit` (4 stair lamps)                           | Manual (`1★`) · Single `REPEAT 4` (`3★ Compact`)                        |
| **9**  | 2.3  | Overheated Loop / _Boucle en Surchauffe_   | Debug           | **Fragmented Islands** (1 Floor) | Broken `REPEAT` count & order on `cracked` bridge _(zero new mechanics)_ | `all_lit` (2 lamps)                                 | Reinforces loop tracing & step scrubbing                                |
| **10** | 2.4  | The Twin Forges / _Les Forges Jumelles_    | Multi-Path      | **3-Lane** (1 Floor)             | Safe outer sandstone lane vs. middle `cracked`-slab sprint (`switch`)    | `at_least(2)` (4 lamps across lanes)                | **Outer lane (`1★`)** · **Inner cracked sprint (`3★ Swift + Compact`)** |
| **11** | 2.5  | Furnace Square / _Le Carré de la Forge_    | Apply+          | **Open Field** `6×6` (1 Floor)   | **Nested Loops** (`REPEAT 4 { REPEAT 3 { MOVE }; LIGHT; TURN_R }`)       | `all_lit` (4 corner braziers)                       | Flat sequence (`1★`) · Nested loops ≤ 6 blocks (`3★ Compact`)           |
| **12** | 2.6  | Spire of the Anvil / _Flèche de l'Enclume_ | Boss + Chest #2 | **4-Lane Courtyard** (2 Floors)  | Nested loops + elevation + `switch ↔ door` + `cracked`                   | `hybrid` (4 core lamps + 2 optional upper braziers) | Core clear (`1★`) · All 6 via nested spiral (`3★ Architect`)            |

---

### World 3 — Astral Observatory (`astral-observatory`, Levels 13–18)

- **Theme & Audio:** Obsidian-plum & frosted marble + astral violet/cyan (`#C084FC` / `#38BDF8`); astrolabe arpeggios + distinct `IF` true chime / false stone thud (Gemini).
- **Core Pillar:** **Conditions (`IF_RUNE`, `IF / ELSE`), Teleporters, Eclipse Lamps (`exact_state`) & Oracle Trials.**

|   #    | Code | Title (EN / FR)                                      | Beat                    | Topology                                  | Knowledge Applied                                                                           | Win Condition                                                | Multi-Path / Mastery Tiers                                                                           |
| :----: | :--: | :--------------------------------------------------- | :---------------------- | :---------------------------------------- | :------------------------------------------------------------------------------------------ | :----------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- |
| **13** | 3.1  | Starlight Filter / _Filtre Stellaire_                | Teach                   | **1-Lane** (1 Floor)                      | `IF_RUNE (△)` + `REPEAT`                                                                    | `exact_state` (3 dark `△` lamps ON; 2 dark `○` stay **OFF**) | Manual (`1★`) · `REPEAT { MOVE; IF △ -> LIGHT }` (`3★ Compact`)                                      |
| **14** | 3.2  | Fork of the Prisms / _Carrefour des Prismes_         | Teach-2                 | **Fragmented Islands** (1 Floor)          | `IF / ELSE` branching + `teleport` pad intro                                                | `all_lit` (2 island lamps)                                   | Separate moves (`1★`) · Unified `REPEAT + IF/ELSE` (`3★ Compact`)                                    |
| **15** | 3.3  | Eclipse Lamps / _Lampes d'Éclipse_                   | Teach-3                 | **2-Lane** (1 Floor)                      | **Eclipse Lamps** (`initialLit: true` toggled OFF by `LIGHT`) + `IF / ELSE`                 | `exact_state` (extinguish 2 lit `○`, ignite 3 dark `△`)      | Clean toggle semantics without double-negatives                                                      |
| **16** | 3.4  | Broken Astrolabe / _L'Astrolabe Brisé_               | Debug                   | **Fragmented Islands** (2 Floors)         | Fix swapped `IF / ELSE` branches on Eclipse Lamps & teleporter _(zero new mechanics)_       | `exact_state`                                                | Debugging branches in Time-Travel view                                                               |
| **17** | 3.5  | Shifting Constellations / _Constellations Mouvantes_ | **Multi-Path + Oracle** | **3-Lane** (2 Floors)                     | Safe lower lane walk vs. `IF_RUNE` → upper `teleport` lane across **3 hidden rune layouts** | `exact_state` + `at_least` shortcut                          | **Safe conditional lane (`1★`)** · **Sensor + Teleporter (`3★ Swift`)** _(hardcoding fails Oracle!)_ |
| **18** | 3.6  | The Astrolabe Core / _Cœur de l'Astrolabe_           | Boss + Chest #3         | **Open Field** `6×6` + Islands (2 Floors) | Nested `REPEAT` + `IF / ELSE` + Eclipse Lamps + `teleport` + **Oracle Trial**               | `exact_state` + `hybrid` optional astral beacon              | Safe route (`1★`) · Teleporter-branch + bonus (`3★ Architect`)                                       |

---

### World 4 — Sunken Jade Vault (`sunken-jade`, Levels 19–24)

- **Theme & Audio:** Mossy jade basalt + emerald & ancient gold (`#34D399` / `#E9C46A`); jade bells & water-harp whose pitch rises dynamically with crystal values (Gemini).
- **Core Pillar:** **Variables (Memory Crystals `[A]`, `[B]`), Dynamic `REPEAT([A])`, Comparisons (`=`, `>`, `<`, `>=`) & `WHILE` Loops.**

|   #    | Code | Title (EN / FR)                             | Beat                    | Topology                         | Knowledge Applied                                                                                                         | Win Condition                                   | Multi-Path / Mastery & Big-O                                                                     |
| :----: | :--: | :------------------------------------------ | :---------------------- | :------------------------------- | :------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------- | :----------------------------------------------------------------------------------------------- |
| **19** | 4.1  | Crystal of Memory / _Cristal de Mémoire_    | Teach                   | **1-Lane** (1 Floor)             | `READ_TILE -> [A]` + `REPEAT([A]) { MOVE }`                                                                               | `all_lit` (1 lamp at rune-indicated distance)   | Pure intro to Memory Crystal `[A]` + dynamic repeat                                              |
| **20** | 4.2  | Counting the Shards / _Compter les Éclats_  | Teach-2                 | **2-Lane** (1 Floor)             | **Shard Pickups** + `SET [A] = 0`, `CHANGE [A] +1` + `REPEAT([A])`                                                        | `dynamic_count(shards_total)`                   | Lane 1 gathers shards; Lane 2 lights exact count (`shards_total` anti-forge!)                    |
| **21** | 4.3  | The Off-by-One Vault / _Le Caveau Décalé_   | Debug                   | **Open Field** `5×5` (1 Floor)   | Broken starter (`SET [A] = 1` instead of `0` + wrong `CHANGE`) _(zero new mechanics)_                                     | `dynamic_count(shards_total)`                   | Inspecting `[A]` frame-by-frame in Debugger                                                      |
| **22** | 4.4  | The Unknown Span / _La Traversée Inconnue_  | Teach-3                 | **Fragmented Islands** (1 Floor) | **`WHILE (not on ⬡)`** on a clean variable-length stone span                                                              | `reach_exit` (0 lamps!)                         | Dedicated gentle Teach level for `WHILE`                                                         |
| **23** | 4.5  | The Endless Bridge / _Le Pont Sans Fin_     | **Multi-Path + Oracle** | **3-Lane** (2 Floors)            | `WHILE` + `CHANGE [A] +1` + **Threshold Gate** (`[A] >= 3` + `shardsCollected >= 3`) across **3 lengths** (`n = 3, 5, 7`) | `dynamic_count(oracle_expected)` + `reach_exit` | **True Big-O:** Naive re-walk (`1★`, `O(n²)`) · Single-pass `WHILE` counter (`3★`, **`O(n)`**)   |
| **24** | 4.6  | Vault of the Counter / _Caveau du Compteur_ | Boss + Chest #4         | **4-Lane Vault** (2 Floors)      | `[A]` counter + `WHILE` + `IF / ELSE` + Eclipse Lamps + **3-Case Oracle Trial**                                           | `exact_state` + Threshold Gate                  | 1-crystal sweep (`1★`, `O(n)`) · Dual-crystal (`[A]`, `[B]`) teleporter balance (`3★ Architect`) |

---

### World 5 — Echo Caverns (`echo-caverns`, Levels 25–30) _(NEW WORLD)_

- **Theme & Audio:** Bioluminescent crystal limestone & indigo caverns + electric coral (`#FB7185`) & resonant teal (`#2DD4BF`); cavern reverb (Gemini) + **Voipi TTS `SAY` as a live gameplay mechanic**.
- **Core Pillar:** **User Input (`ASK` Keyboard & `LISTEN` Mic/Chips) + Spoken Output (`SAY` TTS) + `IF_WORD` + Variables + `WHILE`.**

|   #    | Code | Title (EN / FR)                               | Beat                    | Topology                            | Knowledge Applied                                                                                                                       | Win Condition                                                                                        | Multi-Path / Mastery & Big-O                                                                        |
| :----: | :--: | :-------------------------------------------- | :---------------------- | :---------------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------------- |
| **25** | 5.1  | The Whisper Gate / _La Porte des Murmures_    | Teach                   | **1-Lane** (1 Floor)                | `ASK (choice) -> [E]` + `SAY([E])` at Whisper Gate                                                                                      | `whisper_speech` (0 lamps! 2-case Oracle `"open"`/`"lumière"` with allowed chips; proximity-checked) | Pure IPO joy: Input → `[E]` → Voipi TTS Output                                                      |
| **26** | 5.2  | Voice of Numbers / _La Voix des Nombres_      | Apply                   | **2-Lane** (1 Floor)                | **`LISTEN (int 1..5) -> [A]`** + `REPEAT([A]) { MOVE; LIGHT }`                                                                          | `dynamic_count(input:0)` + 2 Oracle Echoes (`2`, `5`)                                                | Bounded `inputSpec` (`1..5`) prevents out-of-bounds crash & `0`-exploit                             |
| **27** | 5.3  | Echo Chamber Bug / _L'Écho Brouillé_          | Debug                   | **3-Lane** (1 Floor)                | Broken `IF_WORD([E] == "gauche")` / `ELSE` dispatcher + `SAY` _(zero new mechanics)_                                                    | `reach_exit`                                                                                         | Debugging voice/text branch routing across 3 lanes                                                  |
| **28** | 5.4  | Two Ways to Speak / _Deux Façons de Parler_   | **Multi-Path + Oracle** | **2-Lane** (2 Floors)               | Lower `n`-tile switch lane (`n = 3, 5, 7`) vs. Upper Whisper Gate cipher (`READ -> [A]; CHANGE [A] +2; SAY([A])`)                       | `reach_exit` + `hybrid` optional lamp                                                                | **True Big-O:** Physical switch lane (`1★`, **`O(n)`**) · **Voice Cipher (`3★`, `O(1)` Constant!)** |
| **29** | 5.5  | Voice-Piloted Golem / _Le Golem Vocal_        | **Oracle Trial**        | **Open Field Maze** `6×6` (1 Floor) | `WHILE (not at exit)` + `LISTEN (choice) -> [E]` + flat **`IF_WORD`** (`"avance"`, `"droite"`, `"saute"`) on brisk **4–6 step maze**    | `hybrid` (`reach_exit` + 2 optional side lamps)                                                      | Pilot live via mic/chips, then Oracle replays scripted command sequence verifying all 3 branches!   |
| **30** | 5.6  | The Echo Sovereign / _Le Souverain des Échos_ | Boss + Chest #5         | **Fragmented Islands** (2 Floors)   | Traverse islands (`WHILE` + `IF_RUNE`), count `△` lamps into `[A]`, arrive at Whisper Gate & **`SAY([A])`** across **3 Oracle layouts** | `whisper_speech` + `exact_state` + optional bonus beacon                                             | Basic linear count (`1★`, `O(n)`) · Optimal island jump + bonus (`3★ Architect`)                    |

---

### World 6 — Citadelle des Runes (`runestone-citadel`, Levels 31–36) _(NEW WORLD)_

- **Theme & Audio:** Celestial obsidian & alabaster spires + radiant gold (`#FBBF24`) & prismatic cyan (`#E0F2FE`); orchestral crystal synths blending motifs from Worlds 1–5 (Gemini) + expressive Voipi TTS.
- **Core Pillar:** **Procedures (`PROC 1`), Parameterized Procedures (`PROC 1(n)`), Compound Boolean Logic (`AND / OR / NOT`) & Full 6-Pillar Synthesis.**

|   #    | Code | Title (EN / FR)                                    | Beat                           | Topology                        | Knowledge Applied                                                                                                                                 | Win Condition                                                     | Multi-Path / Mastery & Big-O                                                                 |
| :----: | :--: | :------------------------------------------------- | :----------------------------- | :------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------ | :---------------------------------------------------------------- | :------------------------------------------------------------------------------------------- |
| **31** | 6.1  | The Reusable Spell / _Le Sort Réutilisable_        | Teach                          | **3-Lane** (2 Floors)           | `PROC 1` (parameterless) + `REPEAT` across 3 identical stair lanes                                                                                | `all_lit` (3 lane clusters)                                       | Flat repetition (`1★`) · `PROC 1` abstraction (`3★ Compact`)                                 |
| **32** | 6.2  | Runes with Arguments / _Runes Paramétrées_         | Teach-2                        | **4-Lane** (1 Floor)            | **`PROC 1(n)`** called with `2`, `3`, `4`, `5` (or crystal `[A]`) across 4 staggered lanes                                                        | `all_lit` (4 staggered lane ends)                                 | 4 separate loops (`1★`) · Single `PROC 1(n)` (`3★ Compact`)                                  |
| **33** | 6.3  | Gates of Logic / _Portes de Logique_               | Teach-3                        | **Open Field** `6×6` (1 Floor)  | **Compound Booleans (`AND`, `OR`, `NOT`)** + `PROC 1(n)`                                                                                          | `exact_state` (light `△ AND [A] >= 2`, extinguish `NOT △`)        | Teaches compound boolean logic cleanly without a recursion wall                              |
| **34** | 6.4  | The Three Paths of Wisdom / _Les Trois Voies_      | Multi-Path                     | **3-Lane + Islands** (2 Floors) | **3 full distinct routes:** Manual/Loop (`1★`), `WHILE + IF` (`2★`), or `ASK -> [A]` + `PROC 1([A])` + Teleporter (`3★`)                          | `at_least(1)` + optional bonus beacons                            | Signature 3-tier multi-path showcase                                                         |
| **35** | 6.5  | **The Sovereign Trial / _L'Épreuve Souveraine_**   | **PEAK BOSS**                  | **5-Lane Citadel** (2 Floors)   | **All 6 Pillars:** `ASK/LISTEN` + `[A]`/`[B]` + `WHILE` + `IF/ELSE` (`AND/OR`) + `PROC 1(n)` + `SAY([A])` (computed sum/diff) + **3-Case Oracle** | `exact_state` + `whisper_speech`                                  | Pass all 3 Oracle cases (`1★`, `O(n)`) · Compact `PROC 1(n)` + optimal lane (`3★ Architect`) |
| **36** | 6.6  | The Awakening Symphony / _La Symphonie de l'Éveil_ | **Campaign Finale** + Chest #6 | **Open Field + 2-Floor Spire**  | Speak/tap your chosen melody rune (`LISTEN -> [E]`), call `PROC 1(n)` to ignite the Grand Beacons, bot celebrates via Voipi `SAY`                 | `hybrid` (`90%+` joyous clear rate, creative multi-path patterns) | Ends the main campaign on triumph & creative mastery!                                        |

---

### World 7 (Bonus Act) — The Master's Sanctum (`masters-sanctum`, Levels 37–40) _(Optional High Ceiling — Ages 13–20)_

- **Theme & Audio:** Starlit obsidian monoliths floating in pure cosmic void + prismatic iridescent veins (`#E0F2FE` / `#A78BFA`); shimmering ambient choir & deep bass pulse (Gemini).
- **Unlock:** Opens automatically upon clearing World 6 (`6.6`), bringing the full game to **40 handcrafted levels** without blocking younger learners (ages 7–11) from finishing the main story!

|   #    | Code | Title (EN / FR)                                    | Beat                                | Topology                                     | Knowledge Applied                                                                                                                                                                           | Win Condition                                                             | Mastery & True Big-O                                                                                 |
| :----: | :--: | :------------------------------------------------- | :---------------------------------- | :------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------- |
| **37** |  M1  | The Infinite Spiral / _La Spirale Infinie_         | Teach+                              | **Fragmented Islands** (2 Floors)            | **Guarded Recursion** (`PROC 1` self-call + base-case `IF_RUNE` guard)                                                                                                                      | `all_lit` (self-similar 2-floor spiral)                                   | Iterative (`1★`) · Guarded Recursion (`3★ Compact`)                                                  |
| **38** |  M2  | The Binary Vault / _Le Caveau Binaire_             | **True `O(log n)`**                 | **4-Lane Sorted Conduit** (1 Floor)          | Oracle hides a target `T ∈ [1..15]` in the Probe Monolith; `OUTPUT_SAY([A])` updates monolith hint `"plus"` / `"moins"` / `"ok"`. **`DIV 2` midpoint halving + `WHILE` + `VAR_CHANGE (±)`** | `whisper_speech` (find hidden `T` across 4 Oracle targets)                | Linear scan (`1★`, `O(n)`, ≤15 probes) · **Binary Halving (`3★`, True `O(log n)` Seal, ≤4 probes!)** |
| **39** |  M3  | The Five-Lane Matrix / _La Matrice aux Cinq Voies_ | **Oracle Mastery**                  | **5-Lane Open Field** (2 Floors)             | Dual Crystals (`[A]`, `[B]`) + `PROC 1(n)` + `LISTEN/ASK` + `IF/ELSE` (`AND/OR`) across **5 Oracle cases**                                                                                  | `exact_state` + `whisper_speech`                                          | Multi-lane brute sweep (`1★`, `O(n²)`) · Parameterized dual-crystal sweep (`3★`, `O(n)` Architect)   |
| **40** |  M4  | **The Eternal Algorithm / _L'Algorithme Éternel_** | **Grand Capstone** + Crown Chest #7 | **5-Lane Fragmented Archipelago** (2 Floors) | **Everything Unlocked:** Multi-floor islands, 5-lane choices, Voice/Text I/O, Variables, `WHILE`, `PROC 1(n)`, optional Recursion & Voipi celebration                                       | `hybrid` (multiple valid mastery paths + optional legendary star beacons) | Unlocks the **Eternal Rune Crown** cosmetic for Sprite Bot!                                          |

---

## 7. Post-Campaign Loops & Verification Guarantees

1. **Daily Ruin Trial (Constructive Verified Templates):**
   - Uses seeded `SplitMix64` to pick from **parameterized topology templates** (1–5 lanes, 1–2 floors, fragmented islands, open fields) scaled to the player's highest unlocked world.
   - Generates **both the layout and a verified reference solution** (plus synthetic input tapes) and asserts solvability through `vm.ts` (zero BFS state-explosion).
2. **Level Builder (`/builder`) — Mario Maker Clear Check:**
   - Supports setting `floors (1..2)`, `lanes (1..5)` or freeform grid/islands, placing Echo Monoliths, Whisper Gates, Eclipse Lamps, Shard Pickups, and up to 3 `oracleCases`.
   - Enforces the **2-floor isometric visibility rule** (no completely hidden walkable tiles underneath upper slabs).
   - Publishing/sharing uses **Mario Maker Clear Check**: the author proves solvability by passing their own level + all `oracleCases` inside `vm.ts` (auto-computing verified `parCommands` & `parSteps`).
3. **CI Verification Suite (Zero Regressions):**
   - Every one of the **40 shipped levels** declares `sampleSolutions: { tier: SealTier; program: LevelProgram }[]` executed in Vitest across all `oracleCases`.
   - **Anti-Hardcoding Negative Tests:** Every Oracle level carries a naive hardcoded program asserted in CI to **fail** at least one Oracle case.

---

## 8. Concrete Engineering & Schema Changes (Breaking Clean Cut)

| File / Subsystem                                         | Concrete Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| :------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`shared/schemas/world.zod.ts` & `app/data/worlds.ts`** | Expand to **6 campaign worlds + Master's Sanctum (`masters-sanctum`)** (40 levels total). Keep floor runes (`○ △ ◇ ⬡`) visually separate from Memory Crystals (`[A]`, `[B]`, `[E]`).                                                                                                                                                                                                                                                                                                                                                                   |
| **`shared/schemas/level.zod.ts`**                        | Add `topology` metadata (`archetype`, `lanes: 1..5`, `floors: 1..2`), `floor: 0 \| 1` on tiles; replace `sealRule` → `sealRules[]` (runtime-evaluated `Swift`, `Compact`, `Architect`, plus Oracle-scaled `O(1)`/`O(n)`/`O(log n)`). Upgrade `goals` → `GoalLamp[]` (`initialLit`, `targetLit`, `optional`) + `winCondition` + `oracleCases[]` + `inputSpec` + `sampleSolutions[]`. Add new block types (`IF_ELSE`, `IF_WORD`, `WHILE`, `VAR_READ`, `VAR_SET`, `VAR_CHANGE`, `VAR_DIV2`, `INPUT_ASK`, `INPUT_LISTEN`, `OUTPUT_SAY`, `PROC_CALL(arg)`). |
| **`shared/engine/vm.ts`**                                | Pure **Input-Tape Replay** `runProgram(level, main, proc1, inputTape)` returning `WAITING_FOR_INPUT` when tape ends. Support `floor: 0 \| 1` transitions + explicit `FailReason`s (`INFINITE_LOOP`, `INPUT_LIMIT`, `ORACLE_INPUT_EXHAUSTED`). Make `vm.ts` the single source of truth for all 7 win modes (remove `store.isWin` check in `useExecution.ts`).                                                                                                                                                                                           |
| **`shared/engine/ast.ts` & `codegen.ts`**                | Update all 8 AST tree walkers (`countBlocks`, `findBlock`, `insertBlock`, `removeBlock`, `updateBlock`, `cloneProgram`, `flatten`, `codegen`) for `elseChildren`, `WHILE`, `IF_WORD`, variable expressions, and `PROC 1(n)`.                                                                                                                                                                                                                                                                                                                           |
| **`shared/engine/scoring.ts`**                           | Evaluate multi-path seals from runtime metrics (`steps`, `commands`, `optionalLampsLit`, `bigOTier`) rather than static AST presence; ensure `hybrid` bonus lamps reward stars rather than being penalized by `steps`.                                                                                                                                                                                                                                                                                                                                 |
| **`modules/stage-renderer`**                             | Support 2-floor isometric elevation rendering (`floor: 0 \| 1` with translucent cutaway arches where bridges cross) and responsive SVG `viewBox` auto-fitting for 1–5 lane & `8×8` open-field arenas.                                                                                                                                                                                                                                                                                                                                                  |
| **`modules/audio-engine` & `server/api/tts.post.ts`**    | Static Gemini SFX/Ambience pack + pre-baked Voipi phrasebook (`0–20` + rune words) + cached/rate-limited `/api/tts` route + local FR/EN phonetic normalizer for opt-in `LISTEN`.                                                                                                                                                                                                                                                                                                                                                                       |
