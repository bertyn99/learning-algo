import type { Level, PrimitiveCommand } from "../schemas/level.zod";
import type { SimulationState } from "./vm";
import { applyCommand, evaluateWinCondition, initSimulationState } from "./vm";

export interface ReachabilityResult {
  reachable: boolean;
  minSteps?: number;
  statesExplored: number;
  truncated: boolean;
}

const PRIMITIVE_COMMANDS: readonly PrimitiveCommand[] = [
  "MOVE",
  "TURN_L",
  "TURN_R",
  "JUMP",
  "LIGHT",
];

function serializeState(level: Level, state: SimulationState): string {
  const goalMask = level.goals
    .map((goal) => (state.litLampIds.includes(goal.id) ? "1" : "0"))
    .join("");

  const interactiveKeys = Object.keys(state.interactiveState).sort();
  const interactivePart = interactiveKeys
    .map((key) => `${key}:${state.interactiveState[key] ? "1" : "0"}`)
    .join(",");

  return `${state.robot.x},${state.robot.y},${state.robot.floor},${state.robot.dir}|${goalMask}|${interactivePart}`;
}

/**
 * @deprecated Legacy bounded BFS over primitive commands for simple spatial-only levels.
 * Levels using variables, input, or Oracle cases are verified via `sampleSolutions` + `runOracleSuite`.
 */
export function checkLevelReachability(
  level: Level,
  maxStates = 25_000,
  options?: { respectAvailableBlocks?: boolean },
): ReachabilityResult {
  const respectAvailableBlocks = options?.respectAvailableBlocks ?? true;
  const allowedCommands = respectAvailableBlocks
    ? PRIMITIVE_COMMANDS.filter((cmd) => level.availableBlocks.includes(cmd))
    : PRIMITIVE_COMMANDS;

  const initialState = initSimulationState(level);
  if (evaluateWinCondition(level, initialState, []).ok) {
    return {
      reachable: true,
      minSteps: 0,
      statesExplored: 1,
      truncated: false,
    };
  }

  if (maxStates <= 1) {
    return {
      reachable: false,
      statesExplored: 1,
      truncated: true,
    };
  }

  const visited = new Set<string>([serializeState(level, initialState)]);
  const queue: Array<{ state: SimulationState; steps: number }> = [
    { state: initialState, steps: 0 },
  ];

  let head = 0;
  let statesExplored = 1;

  while (head < queue.length) {
    const current = queue[head];
    head += 1;
    if (!current) {
      break;
    }

    for (const command of allowedCommands) {
      const outcome = applyCommand(level, current.state, command);
      if (!outcome.ok) {
        continue;
      }

      const nextSteps = current.steps + 1;
      if (evaluateWinCondition(level, outcome.state, []).ok) {
        return {
          reachable: true,
          minSteps: nextSteps,
          statesExplored: statesExplored + 1,
          truncated: false,
        };
      }

      const key = serializeState(level, outcome.state);
      if (!visited.has(key)) {
        if (statesExplored >= maxStates) {
          return {
            reachable: false,
            statesExplored,
            truncated: true,
          };
        }
        visited.add(key);
        statesExplored += 1;
        queue.push({ state: outcome.state, steps: nextSteps });
      }
    }
  }

  return {
    reachable: false,
    statesExplored,
    truncated: false,
  };
}
