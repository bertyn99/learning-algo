# Animation & Asset Improvement Plans

Generated from commit `1477deb` using `improve-animations` + `animation-vocabulary`.

| #   | Plan                                                                                                                                              | Severity | Status | Dependencies        |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------ | ------------------- |
| 001 | [Add shared motion easing tokens and upgrade stage robot movement](001-motion-tokens-and-stage-easing.md)                                         | MEDIUM   | DONE   | None                |
| 002 | [Fix robot turn physicality and animate ground direction pointer](002-robot-turn-physicality-and-pointer.md)                                      | HIGH     | DONE   | `001`               |
| 003 | [Add anticipation, squash & stretch, MOVE stride, and scarf follow-through](003-robot-jump-move-and-scarf-follow-through.md)                      | MEDIUM   | DONE   | `001`               |
| 004 | [Preserve opacity feedback under reduced motion and pop-in mood badge](004-robot-reduced-motion-and-mood-pop-in.md)                               | HIGH     | DONE   | `001`, `002`, `003` |
| 005 | [Redesign RuneMedallion to match Grimoire art & add active ignition pulse](005-medallion-grimoire-redesign-and-ignition.md)                       | HIGH     | DONE   | `001`               |
| 006 | [Replace transition-all with GPU-safe transitions, tactile press, and gated hover catchlight](006-toolbox-and-block-gpu-transitions-and-press.md) | HIGH     | DONE   | `001`, `005`        |
| 007 | [Add Scale-in block insertion entrance and Loop pip Pop-in feedback](007-block-insertion-scale-in-and-loop-pip-pop.md)                            | LOW      | DONE   | `001`, `006`        |
| 008 | [Layer Robot behind Crystal Goal Lamp on goal tiles](008-robot-behind-goal-lamp-layering.md)                                                      | HIGH     | DONE   | `001`               |
| 009 | [Remove duplicate execution WIN/FAIL toasts replaced by SanctumCompanion](009-remove-duplicate-execution-toasts.md)                               | HIGH     | DONE   | None                |

## Recommended Execution Order

### Batch 1 — Sprite Bot & Stage (Completed)

1. `001-motion-tokens-and-stage-easing.md` (introduces `--ease-out`, `--ease-in-out`, `--ease-drawer` in `main.css`)
2. `002-robot-turn-physicality-and-pointer.md` (removes `scaleX(0)` flip bug, adds smooth ground pointer rotation)
3. `003-robot-jump-move-and-scarf-follow-through.md` (adds `MOVE` stride, 5-keyframe `JUMP` physics, scarf follow-through)
4. `004-robot-reduced-motion-and-mood-pop-in.md` (adds mood badge pop-in and proper opacity-preserving reduced motion)

### Batch 2 — Rune Medallions, Editor Motion & Play Polish (Pending)

5. `005-medallion-grimoire-redesign-and-ignition.md` (3D carved slate coin redesign, radial dish lighting, grimoire glyphs, `:active` ignition pulse)
6. `006-toolbox-and-block-gpu-transitions-and-press.md` (remove `transition-all`, add `scale(0.97)` press feedback, gate hover medallion catchlight, reduced motion)
7. `007-block-insertion-scale-in-and-loop-pip-pop.md` (`@starting-style` scale-in for blocks and pop-in for loop ember pips)
8. `008-robot-behind-goal-lamp-layering.md` (render `TileGoalBeacon` in a foreground layer above the robot on the same tile + subtle `-6px` stance offset so the robot stands cleanly behind the crystal lamp)
9. `009-remove-duplicate-execution-toasts.md` (remove legacy WIN/FAIL `toast.add` calls in `useExecution.ts` so `SanctumCompanion` is the single feedback surface)
