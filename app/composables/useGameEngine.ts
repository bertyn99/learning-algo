import { useGameStore } from "~/stores/game";
import { useExecution } from "./game/useExecution";
import { useLevelManager } from "./game/useLevelManager";

/**
 * Main Game Engine composable that orchestrates specialized logic units.
 * Acts as a facade for execution, grid, robot, and level management.
 */
export function useGameEngine() {
  const store = useGameStore();
  const execution = useExecution();
  const levelManager = useLevelManager();

  // Change la vitesse
  const setSpeed = (speed: number) => {
    store.setSpeed(speed);
  };

  return {
    // Execution control
    execute: execution.execute,
    pause: execution.pause,
    stop: execution.stop,
    stepForward: execution.stepForward,
    stepBackward: execution.stepBackward,
    seekTrace: execution.seekTrace,
    submitInput: execution.submitInput,
    editInputAt: execution.editInputAt,
    isExecuting: execution.isExecuting,
    executeCommand: execution.executeCommand,

    // Level management
    ...levelManager,

    // Configuration
    setSpeed,
  };
}
