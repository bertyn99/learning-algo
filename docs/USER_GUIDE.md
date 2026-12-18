# Algorune — User Guide

Welcome to **Algorune**! Guide the **Sprite Bot** across isometric ancient monolith ruins by assembling carved algorithmic runes to ignite every crystal beacon.

---

## How to Play

### Objective
Program the Sprite Bot to navigate the isometric ruin tiles, activate switches/teleporters when needed, and ignite all **Crystal Beacons**.

### 1. Understand the Ruin Tiles
- **Ground Slabs (`H0`)**: Walkable carved stone slabs in a 2-tone checkerboard pattern.
- **Elevated Monoliths (`H1–H3`)**: Raised stone blocks. The Sprite Bot can climb or descend `1` height level at a time using **JUMP**.
- **Crystal Beacons (`goal`)**: Pedestals with dormant crystals that ignite with bioluminescent light when you execute **LIGHT** on them.
- **Pressure Switches (`switch`) & Barrier Gates (`door`)**: Stepping onto a switch toggles its linked barrier gate open/closed.
- **Sensor Prisms (`○ △ ◇ ⬡`)**: Glowing geometric floor runes sensed by **IF_RUNE** conditional blocks.
- **Teleporter Pads (`teleport`)**: Paired portal rings that warp the Sprite Bot to the matching linked pad.
- **Cracked Slabs (`cracked`)**: Unstable stone slabs that collapse into the void after the Sprite Bot steps off them.

### 2. Build Your Program
- **Drag & drop** or **click/tap** rune blocks from the **Toolbox** into **MAIN** (or **PROC 1** when unlocked).
- Reorder blocks by dragging, edit **LOOP** iteration counts (`1–9`), or pick a target glyph (`○ △ ◇ ⬡`) on **IF_RUNE** blocks.
- Use **Undo**, **Redo**, or **Clear** in the program header to iterate quickly.

### 3. Execute & Debug
- Click **Exécuter** (Play) — or the central Execute medallion in Fullscreen HUD — to run your program.
- Adjust playback speed (`0.5×`, `1×`, `2×`, `4×`) with the speed selector.
- Toggle the **Time-Travel Debugger** to scrub step-by-step backward and forward through the execution trace.
- Open the **Live Code Drawer (`</>`)** to inspect your visual blocks translated in real time to **Pseudocode (FR/EN)**, **Python**, or **JavaScript**.

### 4. Sanctum Companion & Victory Slab
- **Sanctum Companion** (bottom-left): Displays the level objective, explains execution errors in friendly FR/EN copy, and offers progressive hints after consecutive failed runs.
- **Victory Slab**: Lighting all crystal beacons awards a composite score, **1–3★**, a **Grade (`S/A/B/C`)**, and a curated **Big-O Proficiency Seal** (`O(1)`, `O(log n)`, `O(n)`, or `O(n²)`).

---

## Commands & Runes Explained

### Sequence Runes
- **MOVE (Avancer)**: Moves the Sprite Bot 1 tile forward at the same elevation. Fails if blocked by void, a closed gate, or a different height.
- **TURN_L (Tourner à gauche)**: Rotates 90° counter-clockwise in place.
- **TURN_R (Tourner à droite)**: Rotates 90° clockwise in place.
- **JUMP (Sauter)**: Moves 1 tile forward while stepping up or down `1` height level (`Δh = ±1`).
- **LIGHT (Allumer)**: Ignites the crystal beacon on the current tile.

### Control & Abstraction Runes
- **LOOP (`REPEAT` 1–9)**: Repeats all nested blocks `N` times.
- **IF_RUNE (`○ △ ◇ ⬡`)**: Executes nested blocks only if the tile currently under the Sprite Bot carries the matching sensor rune.
- **PROC 1 (`CALL_P1`)**: Calls the reusable **PROC 1** subroutine (supports recursion up to the engine step/depth guard).

---

## Views & Keyboard Shortcuts

- **Normal View & Fullscreen HUD**: Toggle Fullscreen from the top bar on `/play` for a full-bleed stage with a floating command dock.
- **`Space`**: Play / Pause execution
- **`ArrowLeft` / `ArrowRight`**: Step Back / Step Forward in the execution trace
- **`Escape`**: Exit Fullscreen or close the active drawer/modal

---

## Level Builder & Asset Inspector (`/builder`)

Visit `/builder` to design custom isometric puzzles across all 4 Ruin Worlds, validate solvability, or switch to the **Assets** inspector mode to preview every tile variant, Sprite Bot pose, and Rune Medallion individually.
