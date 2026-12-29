import type { NarrativeLiveContext } from "#shared/engine/dialogue";
import type {
  BarkRule,
  BarkSurface,
  CodexEntry,
  DialogueScene,
  NarrativeMood,
} from "#shared/schemas/narrative.zod";
import { defineStore } from "pinia";
import { BARK_RULES } from "#shared/data/narrative/barks";
import { CODEX_ENTRIES } from "#shared/data/narrative/codex";
import { getEpilogueForLevel, getPrologueForLevel } from "#shared/data/narrative/scenes";
import { selectBark } from "#shared/engine/barks";
import {
  advanceDialogue,
  deriveNarrativeFacts,
  evaluateCondition,
  getAvailableChoices,
  getDialogueNode,
} from "#shared/engine/dialogue";
import {
  createDefaultNarrativeProgress,
  MAX_NARRATIVE_CODEX_READ,
  MAX_NARRATIVE_SEEN_BARKS,
  MAX_NARRATIVE_SEEN_SCENES,
} from "#shared/schemas/narrative.zod";
import { useProgressStore } from "./progress";

export interface CodexEntryView {
  entry: CodexEntry;
  unlocked: boolean;
  architectUnlocked: boolean;
  isRead: boolean;
}

export interface EpilogueRibbon {
  sceneId: string;
  mood: NarrativeMood;
  title: { fr: string; en: string };
  text: { fr: string; en: string };
}

export const useNarrativeStore = defineStore("narrative", {
  state: () => ({
    activeScene: null as DialogueScene | null,
    activeNodeId: null as string | null,
    runCount: 0,
    lastBarkRunById: {} as Record<string, number>,
    dismissedPrologueLevelIds: [] as number[],
  }),

  getters: {
    activeNode(state) {
      if (!state.activeScene || !state.activeNodeId) return undefined;
      return getDialogueNode(state.activeScene, state.activeNodeId);
    },

    activeChoices(): ReturnType<typeof getAvailableChoices> {
      const node = this.activeNode;
      if (!node) return [];
      const progressStore = useProgressStore();
      const facts = deriveNarrativeFacts(progressStore.saveData);
      return getAvailableChoices(node, facts);
    },

    codexViews(): CodexEntryView[] {
      const progressStore = useProgressStore();
      const facts = deriveNarrativeFacts(progressStore.saveData);
      const readSet = new Set(progressStore.saveData.narrative?.codexRead ?? []);

      return CODEX_ENTRIES.map((entry) => {
        const unlocked = evaluateCondition(entry.unlockWhen, facts);
        const architectUnlocked = unlocked && evaluateCondition(entry.architectWhen, facts);
        return {
          entry,
          unlocked,
          architectUnlocked,
          isRead: readSet.has(entry.id),
        };
      });
    },

    unreadCodexCount(): number {
      return this.codexViews.filter((view) => view.unlocked && !view.isRead).length;
    },
  },

  actions: {
    ensureNarrativeBucket() {
      const progressStore = useProgressStore();
      if (!progressStore.saveData.narrative) {
        progressStore.saveData.narrative = createDefaultNarrativeProgress();
      }
      return progressStore.saveData.narrative;
    },

    /**
     * Checks and opens a non-blocking W2–W7 anchored World Prologue if eligible.
     * Single-surface rule: never opens on L1.1 (which is owned by `useOpeningTutorial`).
     */
    maybeStartPrologueForLevel(levelId: number, suppress = false): boolean {
      if (suppress || levelId === 1) return false;
      if (this.dismissedPrologueLevelIds.includes(levelId)) return false;

      const scene = getPrologueForLevel(levelId);
      if (!scene) return false;

      const progressStore = useProgressStore();
      const facts = deriveNarrativeFacts(progressStore.saveData, { levelId });
      if (!evaluateCondition(scene.trigger, facts)) {
        return false;
      }

      this.activeScene = scene;
      this.activeNodeId = scene.startNodeId;
      return true;
    },

    async advanceActiveScene(choiceId?: string): Promise<void> {
      const scene = this.activeScene;
      const nodeId = this.activeNodeId;
      if (!scene || !nodeId) return;

      const progressStore = useProgressStore();
      const facts = deriveNarrativeFacts(progressStore.saveData);
      const res = advanceDialogue(scene, nodeId, facts, choiceId);

      if (res.effect) {
        const bucket = this.ensureNarrativeBucket();
        bucket.choices[res.effect.key] = {
          value: res.effect.value,
          updatedAt: new Date().toISOString(),
        };
      }

      if (res.ended || !res.nextNodeId) {
        await this.markSceneSeen(scene.id);
        this.activeScene = null;
        this.activeNodeId = null;
        return;
      }

      this.activeNodeId = res.nextNodeId;
      if (res.effect) {
        await progressStore.persistAndSync();
      }
    },

    async dismissActiveScene(): Promise<void> {
      const scene = this.activeScene;
      if (!scene) return;
      if (scene.levelId !== undefined && !this.dismissedPrologueLevelIds.includes(scene.levelId)) {
        this.dismissedPrologueLevelIds.push(scene.levelId);
      }
      await this.markSceneSeen(scene.id);
      this.activeScene = null;
      this.activeNodeId = null;
    },

    async markSceneSeen(sceneId: string): Promise<void> {
      const progressStore = useProgressStore();
      const bucket = this.ensureNarrativeBucket();
      if (!bucket.seenScenes.includes(sceneId)) {
        bucket.seenScenes = Array.from(new Set([...bucket.seenScenes, sceneId]))
          .sort()
          .slice(0, MAX_NARRATIVE_SEEN_SCENES);
        await progressStore.persistAndSync();
      }
    },

    /**
     * Resolves an inline Boss Epilogue Ribbon for VictorySlabModal on boss levels.
     */
    getBossEpilogueRibbon(levelId?: number): EpilogueRibbon | null {
      if (levelId === undefined) return null;
      const scene = getEpilogueForLevel(levelId);
      if (!scene) return null;
      const node = scene.nodes[scene.startNodeId];
      if (!node) return null;
      return {
        sceneId: scene.id,
        mood: node.mood,
        title: scene.title,
        text: node.text,
      };
    },

    recordRunComplete(): void {
      this.runCount += 1;
    },

    /**
     * Selects the highest-priority eligible bark for a surface.
     * Optionally records cooldown/once flags when `commit` is true.
     */
    pickBark(
      surface: BarkSurface,
      live: NarrativeLiveContext = {},
      commit = false,
    ): BarkRule | null {
      const progressStore = useProgressStore();
      const facts = deriveNarrativeFacts(progressStore.saveData, live);
      const seenBarks = new Set(progressStore.saveData.narrative?.seenBarks ?? []);

      const bark = selectBark(BARK_RULES, {
        surface,
        facts,
        seenBarks,
        runCount: this.runCount,
        lastShownRunById: this.lastBarkRunById,
      });

      if (bark && commit) {
        this.lastBarkRunById[bark.id] = this.runCount;
        if (bark.once && !seenBarks.has(bark.id)) {
          const bucket = this.ensureNarrativeBucket();
          bucket.seenBarks = Array.from(new Set([...bucket.seenBarks, bark.id]))
            .sort()
            .slice(0, MAX_NARRATIVE_SEEN_BARKS);
          void progressStore.persistAndSync();
        }
      }

      return bark;
    },

    async markCodexRead(entryId: string): Promise<void> {
      const progressStore = useProgressStore();
      const bucket = this.ensureNarrativeBucket();
      if (!bucket.codexRead.includes(entryId)) {
        bucket.codexRead = Array.from(new Set([...bucket.codexRead, entryId]))
          .sort()
          .slice(0, MAX_NARRATIVE_CODEX_READ);
        await progressStore.persistAndSync();
      }
    },
  },
});
