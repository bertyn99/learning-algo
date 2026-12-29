import type { ComputedRef, Ref, ShallowRef } from "vue";
import { computed, shallowRef } from "vue";
import { getClientScopeKey } from "~/utils/appScope";

export type OverlayTier = "modal" | "panel";

export interface OverlayPushOptions {
  tier?: OverlayTier;
  managedByReka?: boolean;
}

export interface OverlayEntry {
  id: string;
  tier: OverlayTier;
  managedByReka?: boolean;
  onClose?: () => void;
  previousFocus?: HTMLElement | null;
}

const stacksByScope = new WeakMap<object, ShallowRef<OverlayEntry[]>>();

function getStackRef(): ShallowRef<OverlayEntry[]> {
  const key = getClientScopeKey();
  let stack = stacksByScope.get(key);
  if (!stack) {
    stack = shallowRef<OverlayEntry[]>([]);
    stacksByScope.set(key, stack);
  }
  return stack;
}

/**
 * Shared overlay stack for managing Escape handling and focus restoration across modals/drawers.
 *
 * Scoped per runtime instance via `getClientScopeKey()` (NuxtApp / Pinia / test fallback) and
 * backed by `shallowRef` so DOM nodes and callbacks are never deep-proxied or leaked across SSR.
 *
 * `pop(id?)` removes the entry and restores focus WITHOUT calling `onClose` to prevent recursive
 * close loops when called from reactive `watch(open)` hooks.
 * `handleKeydown(event)` handles `Escape` by popping the top entry, calling `onClose`, and restoring focus.
 */
export function useOverlayStack(): {
  stack: Readonly<Ref<readonly OverlayEntry[]>>;
  topOverlay: ComputedRef<OverlayEntry | null>;
  hasBlockingModal: ComputedRef<boolean>;
  isOpen: (id: string) => boolean;
  push: (id: string, onClose?: () => void, options?: OverlayPushOptions) => void;
  pop: (id?: string) => void;
  closeAll: (options?: { restoreFocus?: boolean }) => void;
  handleKeydown: (event: KeyboardEvent) => boolean;
} {
  const stackRef = getStackRef();
  const stack: Readonly<Ref<readonly OverlayEntry[]>> = computed(() => stackRef.value);
  const topOverlay = computed<OverlayEntry | null>(() => {
    const items = stackRef.value;
    return items[items.length - 1] ?? null;
  });
  const hasBlockingModal = computed<boolean>(() =>
    stackRef.value.some((entry) => entry.tier === "modal"),
  );

  const isOpen = (id: string): boolean => {
    return stackRef.value.some((entry) => entry.id === id);
  };

  const push = (id: string, onClose?: () => void, options?: OverlayPushOptions): void => {
    if (typeof document === "undefined") {
      return;
    }

    const tier: OverlayTier = options?.tier ?? "modal";
    const managedByReka = options?.managedByReka ?? false;

    const current = stackRef.value;
    const existingIndex = current.findIndex((entry) => entry.id === id);
    if (existingIndex !== -1) {
      const existing = current[existingIndex];
      if (existing) {
        stackRef.value = [
          ...current.slice(0, existingIndex),
          ...current.slice(existingIndex + 1),
          {
            id: existing.id,
            tier: options?.tier ?? existing.tier,
            managedByReka: options?.managedByReka ?? existing.managedByReka,
            onClose: onClose ?? existing.onClose,
            previousFocus: existing.previousFocus,
          },
        ];
      }
      return;
    }

    const previousFocus = document.activeElement as HTMLElement | null;
    stackRef.value = [
      ...current,
      {
        id,
        tier,
        managedByReka,
        onClose,
        previousFocus,
      },
    ];
  };

  const pop = (id?: string): void => {
    const current = stackRef.value;
    if (current.length === 0) {
      return;
    }

    let removed: OverlayEntry | undefined;
    if (id !== undefined) {
      const index = current.findIndex((entry) => entry.id === id);
      if (index === -1) {
        return;
      }
      removed = current[index];
      stackRef.value = [...current.slice(0, index), ...current.slice(index + 1)];
    } else {
      removed = current[current.length - 1];
      stackRef.value = current.slice(0, -1);
    }

    if (removed?.previousFocus?.isConnected) {
      removed.previousFocus.focus();
    }
  };

  const closeAll = (options?: { restoreFocus?: boolean }): void => {
    const current = stackRef.value;
    if (current.length === 0) {
      return;
    }
    const bottom = current[0];
    stackRef.value = [];
    if (options?.restoreFocus !== false && bottom?.previousFocus?.isConnected) {
      bottom.previousFocus.focus();
    }
  };

  const handleKeydown = (event: KeyboardEvent): boolean => {
    const current = stackRef.value;
    if (event.defaultPrevented || event.key !== "Escape" || current.length === 0) {
      return false;
    }

    const top = current[current.length - 1];
    if (!top) {
      return false;
    }
    if (top.managedByReka) {
      // Let Reka UI's native DismissableLayer handle Escape and focus restoration
      return false;
    }
    stackRef.value = current.slice(0, -1);

    // Restore focus before invoking onClose so a follow-up modal opened by onClose keeps focus
    if (top.previousFocus?.isConnected) {
      top.previousFocus.focus();
    }
    top.onClose?.();
    return true;
  };

  return {
    stack,
    topOverlay,
    hasBlockingModal,
    isOpen,
    push,
    pop,
    closeAll,
    handleKeydown,
  };
}
