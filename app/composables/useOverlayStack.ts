import type { ComputedRef, Ref } from "vue";
import { computed, ref } from "vue";

export interface OverlayEntry {
  id: string;
  onClose?: () => void;
  previousFocus?: HTMLElement | null;
}

const stackRef = ref<OverlayEntry[]>([]);

/**
 * Shared overlay stack for managing Escape handling and focus restoration across modals/drawers.
 *
 * `pop(id?)` removes the entry and restores focus WITHOUT calling `onClose` to prevent recursive
 * close loops when called from reactive `watch(open)` hooks.
 * `handleKeydown(event)` handles `Escape` by popping the top entry, calling `onClose`, and restoring focus.
 */
export function useOverlayStack(): {
  stack: Readonly<Ref<readonly OverlayEntry[]>>;
  topOverlay: ComputedRef<OverlayEntry | null>;
  isOpen: (id: string) => boolean;
  push: (id: string, onClose?: () => void) => void;
  pop: (id?: string) => void;
  closeAll: () => void;
  handleKeydown: (event: KeyboardEvent) => boolean;
} {
  const stack: Readonly<Ref<readonly OverlayEntry[]>> = computed(() => stackRef.value);
  const topOverlay = computed<OverlayEntry | null>(() => {
    return stackRef.value[stackRef.value.length - 1] ?? null;
  });

  const isOpen = (id: string): boolean => {
    return stackRef.value.some((entry) => entry.id === id);
  };

  const push = (id: string, onClose?: () => void): void => {
    const existingIndex = stackRef.value.findIndex((entry) => entry.id === id);
    if (existingIndex !== -1) {
      const [existing] = stackRef.value.splice(existingIndex, 1);
      if (existing) {
        stackRef.value.push({
          id: existing.id,
          onClose: onClose ?? existing.onClose,
          previousFocus: existing.previousFocus,
        });
      }
      return;
    }

    const previousFocus =
      typeof document !== "undefined" ? (document.activeElement as HTMLElement | null) : null;

    stackRef.value.push({
      id,
      onClose,
      previousFocus,
    });
  };

  const pop = (id?: string): void => {
    if (stackRef.value.length === 0) {
      return;
    }

    let removed: OverlayEntry | undefined;
    if (id !== undefined) {
      const index = stackRef.value.findIndex((entry) => entry.id === id);
      if (index === -1) {
        return;
      }
      [removed] = stackRef.value.splice(index, 1);
    } else {
      removed = stackRef.value.pop();
    }

    removed?.previousFocus?.focus?.();
  };

  const closeAll = (): void => {
    stackRef.value = [];
  };

  const handleKeydown = (event: KeyboardEvent): boolean => {
    if (event.defaultPrevented || event.key !== "Escape" || stackRef.value.length === 0) {
      return false;
    }

    const top = stackRef.value.pop();
    if (!top) {
      return false;
    }

    top.onClose?.();
    top.previousFocus?.focus?.();
    return true;
  };

  return {
    stack,
    topOverlay,
    isOpen,
    push,
    pop,
    closeAll,
    handleKeydown,
  };
}
