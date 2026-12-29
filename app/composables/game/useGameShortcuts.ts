import { onMounted, onUnmounted } from "vue";
import { useGameEngine } from "~/composables/useGameEngine";
import { useOverlayStack } from "~/composables/useOverlayStack";
import { useGameStore } from "~/stores/game";

export interface GameShortcutOptions {
  onEscape?: () => void;
}

function isInteractiveOrEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) {
    return true;
  }
  return Boolean(
    target.closest('button, a, [role="button"], [role="tab"], [role="slider"], [role="menuitem"]'),
  );
}

/**
 * Registers global keyboard shortcuts (Space, ArrowLeft, ArrowRight, Escape)
 * guarded against open overlays and focused interactive/editable elements.
 */
export function useGameShortcuts(options?: GameShortcutOptions) {
  const store = useGameStore();
  const engine = useGameEngine();
  const overlayStack = useOverlayStack();

  function handleKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if (overlayStack.handleKeydown(event)) {
      event.preventDefault();
      return;
    }
    if (event.key === "Escape") {
      if (overlayStack.topOverlay.value?.managedByReka) {
        return;
      }
      options?.onEscape?.();
      return;
    }
    if (overlayStack.hasBlockingModal.value) {
      return;
    }
    if (isInteractiveOrEditableTarget(event.target)) {
      return;
    }

    if (event.code === "Space" || event.key === " ") {
      if (store.program.length > 0) {
        event.preventDefault();
        if (engine.isExecuting.value) {
          engine.pause();
        } else if (store.canExecute) {
          void engine.execute();
        }
      }
      return;
    }

    if (event.key === "ArrowLeft") {
      if (store.traceFrames.length > 0) {
        event.preventDefault();
        engine.stepBackward();
      }
      return;
    }

    if (event.key === "ArrowRight") {
      if (store.program.length > 0) {
        event.preventDefault();
        engine.stepForward();
      }
    }
  }

  onMounted(() => {
    window.addEventListener("keydown", handleKeydown);
  });

  onUnmounted(() => {
    window.removeEventListener("keydown", handleKeydown);
  });
}
