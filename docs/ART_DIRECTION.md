# LogicBot — Art Direction & Universe Bible

> **Locked Visual Identity:** *Mystic Bioluminescent Monolith Ruins* — Hand-inked dark outlines, cel-shaded ancient carved stone, glowing bioluminescent energy veins, crystal beacons, and an expressive minimalist **Sprite Bot** protagonist (*Hollow Knight × Monument Valley × Hyper Light Drifter*).

---

## 1. Universe & Narrative Framing

LogicBot takes place across forgotten **Ancient Algorithmic Sanctums** — isometric monolith ruins powered by dormant carved runes. You guide a nimble **Sprite Bot** (faceted midnight-cobalt chassis, glowing seafoam-mint eyes, flowing seafoam-mint scarf) by inscribing sequences of **Algorithmic Runes**. Every level solved channels bioluminescent energy through the ruins, awakening crystal goals, stone gates, and ancient trails one concept at a time.

---

## 2. Mascot: The Sprite Bot

- **Silhouette**: Angular, minimalist midnight-cobalt armor (`#252E4C`) with pointed helmet ears, expressive glowing seafoam-mint eyes (`#8CE5C6`), and a flowing seafoam-mint scarf that trails motion on jumps, turns, and teleports.
- **Linework & Shading**: Crisp hand-inked dark outlines with clean 2–3 tone cel-shading (no glossy plastic 3D gradients or harsh neon bloom).
- **Unlockable Cosmetics**: Milestone chests every 5 levels unlock scarf hues, eye-glow colors, and rune-trail particles without altering gameplay fairness.

---

## 3. The Four Ruin Worlds

Each world is a distinct ancient ruin civilization built in the exact same hand-inked cel-shaded style, differentiated by **stone material**, **bioluminescent hue**, and **dominant Algorithmic Rune family**.

### World 1 — Abyssal Sanctum / Sanctuaire d'Ardoise (`abyssal-sanctum`)
- **Theme & Material**: Hand-chiseled abyssal indigo slate monoliths, glowing seafoam-mint floor veins, crystal goal lanterns, arcane energy barrier gates.
- **Core Concept**: Sequences, spatial orientation, elevation (`JUMP`).
- **Palette**: `#0E111B` (Bg) · `#252E4C` (Slate Dark) · `#3E4C6E` (Slate Mid) · `#8CE5C6` (Mint Glow) · `#C084FC` (Arcane Accent).

![World 1 — Abyssal Sanctum](./assets/art-direction/world1_abyssal_sanctum.png)

### World 2 — Ember Forge Ruins / Forge Solaire (`ember-forge`)
- **Theme & Material**: Volcanic basalt and sun-baked sandstone terraces, molten amber-gold loop-rune channels, amber crystal braziers, solar barrier gates.
- **Core Concept**: Repetition (`REPEAT` loops), switches & gates, `O(n)` vs `O(n²)` awareness.
- **Palette**: `#161110` (Bg) · `#38251E` (Basalt) · `#6E4B3A` (Sandstone) · `#F59E0B` (Molten Amber) · `#FDE047` (Solar Core).

![World 2 — Ember Forge Ruins](./assets/art-direction/world2_ember_forge.png)

### World 3 — Astral Observatory Ruins / Observatoire Astral (`astral-observatory`)
- **Theme & Material**: Deep obsidian-plum monoliths with frosted marble trim, violet/cyan geometric sensor prism tiles, paired astral teleporter rings, amethyst prism goals, split-rune gates.
- **Core Concept**: Conditionals (`IF`), colorblind-safe sensor runes, teleporter shortcuts (`O(log n)` proficiency).
- **Palette**: `#110D1C` (Bg) · `#2B2046` (Obsidian Plum) · `#4C3B73` (Stone Violet) · `#C084FC` (Astral Violet) · `#38BDF8` (Prism Cyan).

![World 3 — Astral Observatory Ruins](./assets/art-direction/world3_astral_observatory.png)

### World 4 — Sunken Jade Temple / Temple de Jade (`sunken-jade`)
- **Theme & Material**: Overgrown mossy dark-jade basalt, delicate pale-gold floor veins, crumbling cracked stone slabs, jade lotus spire goals, vine-wrapped spirit gates.
- **Core Concept**: Procedures (`P1`), recursion, one-way cracked pathing, Big-O capstone mastery.
- **Palette**: `#0B1613` (Bg) · `#19342C` (Deep Jade) · `#2F5C4E` (Moss Stone) · `#34D399` (Emerald Glow) · `#E9C46A` (Ancient Gold).

![World 4 — Sunken Jade Temple](./assets/art-direction/world4_sunken_jade.png)

*(Extensible for Worlds 5–10: Frozen Runestone Vault, Sunken Clockwork Citadel, Obsidian Spire, etc., using the exact same World JSON schema.)*

---

## 4. The Algorithmic Rune System

Runes are **functional visual semiotics**, not mere decoration — uniting wordless onboarding (ages 7+), colorblind safety, and algorithmic literacy (ages 12–20):

![Algorithmic Rune System Grimoire](./assets/art-direction/rune_system_grimoire.png)

### A. Programming Concept Runes (Block Family Identity)
| Rune | Visual Glyph | Programming Family | Pedagogical Cue |
| --- | --- | --- | --- |
| **Sequence Rune** | Mint forward chevron (`>`) | `MOVE`, `TURN_L`, `TURN_R`, `JUMP`, `LIGHT` | Directional flow & ordered steps |
| **Loop Rune** | Amber Ouroboros ring + glowing pip dots | `REPEAT`, `WHILE` | Lit pip count visually mirrors loop iterations |
| **Condition Rune** | Violet forked diamond split | `IF_RUNE` *(v1)* · `ELSE` *(World 5+)* | Visualizes conditional branching paths |
| **Procedure Rune** | Emerald nested sigil-within-sigil | `DEFINE P1`, `CALL P1`, Recursion | Self-similar glyph intuitively teaches encapsulation & recursion |
| **Variable Rune** | Cyan carved vessel | `SET`, `INC` *(World 5+)* | Container holding a mutable value |

### B. Tile & Sensor Runes (Rule Zero: Colorblind-Safe Redundancy)
Every interactive floor sensor tile pairs its color with an unmistakable carved geometric rune so puzzles never depend on color perception alone:
- **Floor Sensor Runes (`sensorRune`)**: **Circle (`○`)** · **Triangle (`△`)** · **Diamond (`◇`)** · **Hexagon (`⬡`)** — sensed exclusively by `IF_RUNE` blocks.
- **Link Runes (`linkRune`)**: Linked `switch ↔ gate` and `teleport` pairs share a matching carved glyph + bioluminescent floor conduit, kept logically distinct from `sensorRune` so `IF_RUNE` never misfires on switches or teleporters.

### C. Proficiency & Difficulty Seals (Curated Big-O Seals & Stage Tiers)
- **Roadmap Difficulty Tiers**: Carved stone rings around each level node (`1 ring` = Onboarding, `2 rings` = Standard, `3 rings + glow` = Boss / Peak).
- **Curated Post-Level Big-O Mastery Seals** *(explicitly defined per level via `sealRule` with a 1-line educational analogy tooltip — never guessed blindly from fixed-grid ASTs)*:
  - **`O(1)` Single Star Seal (Mint)** — Constant / direct optimal path.
  - **`O(log n)` Halving Crescent Seal (Cyan)** — Shortcut / teleporter mastery.
  - **`O(n)` Linear Conduit Seal (Amber)** — Clean loop-compressed traversal.
  - **`O(n²)` Crossed Labyrinth Seal (Coral)** — Redundant or unoptimized sweep (invites refactoring).

---

## 5. UI Chrome & Typography Guidelines

- **Surfaces**: Matte dark stone/slate backgrounds (`#0E111B` canvas, `#181D2E` carved cards, `#252E4C` elevated stone borders) — **never pure `#000000`** and **never glossy mobile-casino gradients**.
- **Programming Blocks**: Sleek carved-stone / tactile hardware chips with crisp borders, subtle physical bottom lip, monospace labels, left vertical bracket rails for containers (`REPEAT`, `IF`, `P1`), and the family's glowing Rune Medallion — **no toyish Scratch jigsaw notches**.
- **Typography**:
  - Display / World Headers: `Space Grotesk` (clean geometric sci-fi/ancient hybrid).
  - UI & Instructions (Ages 7–20, FR/EN): `Outfit` (open counters, high legibility, fluid widths for 15–30% French text expansion).
  - Code, Timers & Big-O: `JetBrains Mono` (`tabular-nums`, distinct `0`/`O` and `1`/`l`).
- **Web-First Asset Rule**: Compress all raster backgrounds to `.webp` (`<= 100 KB`), prefer inline SVG for isometric tiles, runes, and the Sprite Bot so first paint stays sub-second.
