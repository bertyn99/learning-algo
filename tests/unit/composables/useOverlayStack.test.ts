import { afterEach, describe, expect, it, vi } from "vitest";
import { useOverlayStack } from "~/composables/useOverlayStack";

describe("useOverlayStack", () => {
  afterEach(() => {
    const { closeAll } = useOverlayStack();
    closeAll();
    document.body.innerHTML = "";
  });

  it("tracks push, pop, isOpen, topOverlay, and deduplicates existing ids by moving to top", () => {
    const overlay = useOverlayStack();
    expect(overlay.stack.value).toEqual([]);
    expect(overlay.topOverlay.value).toBeNull();
    expect(overlay.isOpen("modal-a")).toBe(false);

    overlay.push("modal-a");
    overlay.push("modal-b");
    expect(overlay.isOpen("modal-a")).toBe(true);
    expect(overlay.isOpen("modal-b")).toBe(true);
    expect(overlay.topOverlay.value?.id).toBe("modal-b");
    expect(overlay.stack.value.map((entry) => entry.id)).toEqual(["modal-a", "modal-b"]);

    // Re-pushing modal-a moves it to top without duplicating
    overlay.push("modal-a");
    expect(overlay.stack.value.map((entry) => entry.id)).toEqual(["modal-b", "modal-a"]);
    expect(overlay.topOverlay.value?.id).toBe("modal-a");

    // Pop specific id
    overlay.pop("modal-b");
    expect(overlay.isOpen("modal-b")).toBe(false);
    expect(overlay.stack.value.map((entry) => entry.id)).toEqual(["modal-a"]);

    // Pop top when id omitted
    overlay.pop();
    expect(overlay.stack.value).toEqual([]);
    expect(overlay.topOverlay.value).toBeNull();
  });

  it("closes only the top overlay on Escape via handleKeydown and calls its onClose", () => {
    const overlay = useOverlayStack();
    const onCloseA = vi.fn();
    const onCloseB = vi.fn();

    overlay.push("overlay-a", onCloseA);
    overlay.push("overlay-b", onCloseB);

    // Non-Escape key does nothing
    const enterResult = overlay.handleKeydown(new KeyboardEvent("keydown", { key: "Enter" }));
    expect(enterResult).toBe(false);
    expect(onCloseA).not.toHaveBeenCalled();
    expect(onCloseB).not.toHaveBeenCalled();

    // First Escape closes only overlay-b
    const esc1 = overlay.handleKeydown(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(esc1).toBe(true);
    expect(onCloseB).toHaveBeenCalledTimes(1);
    expect(onCloseA).not.toHaveBeenCalled();
    expect(overlay.isOpen("overlay-b")).toBe(false);
    expect(overlay.isOpen("overlay-a")).toBe(true);

    // Second Escape closes overlay-a
    const esc2 = overlay.handleKeydown(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(esc2).toBe(true);
    expect(onCloseA).toHaveBeenCalledTimes(1);
    expect(overlay.stack.value).toEqual([]);

    // Escape on empty stack returns false
    const esc3 = overlay.handleKeydown(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(esc3).toBe(false);
  });

  it("does not invoke onClose on pop(id) but restores previous focus on both pop and Escape", () => {
    const overlay = useOverlayStack();
    const triggerA = document.createElement("button");
    const triggerB = document.createElement("button");
    document.body.appendChild(triggerA);
    document.body.appendChild(triggerB);

    const onCloseA = vi.fn();
    const onCloseB = vi.fn();

    triggerA.focus();
    expect(document.activeElement).toBe(triggerA);
    overlay.push("drawer-a", onCloseA);

    triggerB.focus();
    expect(document.activeElement).toBe(triggerB);
    overlay.push("drawer-b", onCloseB);

    // Escape closes drawer-b, invokes onCloseB, and restores focus to triggerB
    const handled = overlay.handleKeydown(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(handled).toBe(true);
    expect(onCloseB).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(triggerB);

    // pop('drawer-a') removes drawer-a and restores focus to triggerA WITHOUT calling onCloseA
    overlay.pop("drawer-a");
    expect(onCloseA).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(triggerA);

    // Already-prevented Escape event is ignored so native UModal Escape does not double-fire
    overlay.push("modal-native", onCloseA);
    const preventedEsc = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
    preventedEsc.preventDefault();
    expect(overlay.handleKeydown(preventedEsc)).toBe(false);
    expect(overlay.isOpen("modal-native")).toBe(true);
  });

  it("distinguishes panel vs modal tiers, respects managedByReka, and supports closeAll without focus yank", () => {
    const overlay = useOverlayStack();
    const trigger = document.createElement("button");
    const other = document.createElement("button");
    document.body.appendChild(trigger);
    document.body.appendChild(other);

    const onClosePanel = vi.fn();
    const onCloseReka = vi.fn();

    trigger.focus();
    overlay.push("live-code-drawer", onClosePanel, { tier: "panel" });
    expect(overlay.hasBlockingModal.value).toBe(false);
    expect(overlay.topOverlay.value?.tier).toBe("panel");

    overlay.push("settings-modal", onCloseReka, { tier: "modal", managedByReka: true });
    expect(overlay.hasBlockingModal.value).toBe(true);
    expect(overlay.topOverlay.value?.managedByReka).toBe(true);

    // Escape is deferred to Reka UI's DismissableLayer when top overlay is managedByReka
    const handled = overlay.handleKeydown(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(handled).toBe(false);
    expect(onCloseReka).not.toHaveBeenCalled();
    expect(overlay.isOpen("settings-modal")).toBe(true);

    // closeAll({ restoreFocus: false }) clears stack without stealing focus
    other.focus();
    overlay.closeAll({ restoreFocus: false });
    expect(overlay.stack.value).toEqual([]);
    expect(overlay.hasBlockingModal.value).toBe(false);
    expect(document.activeElement).toBe(other);
  });
});
