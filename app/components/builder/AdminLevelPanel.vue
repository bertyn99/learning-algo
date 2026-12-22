<script setup lang="ts">
import type { DailyRollResult } from "#shared/engine/daily";
import type { LevelValidationReport } from "#shared/engine/levelValidator";
import type { Level } from "#shared/schemas/level.zod";
import { generateDailyTrial, toLocalDateKey } from "#shared/engine/daily";
import { computed, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useLocalize } from "~/composables/useLocalize";
import { WORLD_LIST } from "~/data/worlds";

const props = defineProps<{
  levels: readonly Level[];
  currentLevelId: number;
  report: LevelValidationReport | null;
}>();

const emit = defineEmits<{
  (e: "select-level", level: Level): void;
  (e: "validate"): void;
}>();

const { locale } = useI18n();
const { localize } = useLocalize();

const isEn = computed(() => locale.value.startsWith("en"));
const selectedId = shallowRef<number>(props.levels[0]?.id ?? props.currentLevelId);

// Daily / Black-Box admin previewer (env-gated with AdminLevelPanel)
const dailyDate = shallowRef<string>(toLocalDateKey());
const dailySalt = shallowRef<string>("admin-preview");
const dailyRoll = shallowRef<DailyRollResult | null>(null);

watch(
  () => props.currentLevelId,
  (id) => {
    if (props.levels.some((l) => l.id === id)) {
      selectedId.value = id;
    }
    if (id < 900) {
      dailyRoll.value = null;
    }
  },
);

function handleLoadDailyPreview() {
  const { level, roll } = generateDailyTrial(dailyDate.value, dailySalt.value || "default");
  dailyRoll.value = roll;
  emit("select-level", level);
}

function handleRerollSalt() {
  dailySalt.value = `salt-${Math.random().toString(36).slice(2, 8)}`;
  handleLoadDailyPreview();
}

const levelsByWorld = computed(() => {
  return WORLD_LIST.map((world) => ({
    world,
    levels: props.levels.filter((l) => l.worldId === world.id),
  })).filter((group) => group.levels.length > 0);
});

const selectedCampaignLevel = computed(() => {
  return props.levels.find((l) => l.id === selectedId.value);
});

function handleSelectChange(event: Event) {
  const target = event.target as HTMLSelectElement;
  const nextId = Number(target.value);
  selectedId.value = nextId;
  const found = props.levels.find((l) => l.id === nextId);
  if (found) {
    emit("select-level", found);
  }
}

function handleReloadSelected() {
  if (selectedCampaignLevel.value) {
    emit("select-level", selectedCampaignLevel.value);
  }
}

const errorCount = computed(
  () => props.report?.issues.filter((i) => i.severity === "error").length ?? 0,
);
const warningCount = computed(
  () => props.report?.issues.filter((i) => i.severity === "warning").length ?? 0,
);
</script>

<template>
  <div
    class="p-3 rounded-xl bg-[#181D2E] border border-amber-400/40 space-y-3"
    data-testid="admin-level-panel"
  >
    <!-- Header -->
    <div class="flex items-center justify-between gap-2">
      <div class="flex items-center gap-1.5">
        <UIcon name="i-ph-shield-check-bold" class="w-4 h-4 text-amber-300" />
        <span class="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-amber-300">
          {{ isEn ? "Admin · Campaign Levels" : "Admin · Niveaux Campagne" }}
        </span>
      </div>
      <span
        v-if="report"
        class="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded border"
        :class="
          report.valid
            ? warningCount > 0
              ? 'bg-amber-400/15 border-amber-400/50 text-amber-200'
              : 'bg-emerald-400/15 border-emerald-400/50 text-emerald-200'
            : 'bg-rose-500/15 border-rose-500/50 text-rose-200'
        "
        data-testid="admin-validation-status"
      >
        {{
          report.valid
            ? warningCount > 0
              ? `${warningCount} warn`
              : isEn
                ? "VALID"
                : "VALIDE"
            : `${errorCount} err`
        }}
      </span>
    </div>

    <!-- Campaign Level Select -->
    <div class="flex items-center gap-2">
      <select
        :value="selectedId"
        data-testid="admin-level-select"
        class="flex-1 min-w-0 bg-[#0E111B] border border-[#252E4C] rounded-lg px-2.5 py-1.5 text-xs text-stone-100 focus:outline-none focus:border-amber-300 max-sm:min-h-11 max-sm:text-base"
        @change="handleSelectChange"
      >
        <optgroup
          v-for="group in levelsByWorld"
          :key="group.world.id"
          :label="localize(group.world.name)"
        >
          <option v-for="lvl in group.levels" :key="lvl.id" :value="lvl.id">
            {{ lvl.code }} · {{ localize(lvl.title) }} (#{{ lvl.id }})
          </option>
        </optgroup>
      </select>

      <UButton
        icon="i-ph-arrow-counter-clockwise-bold"
        size="xs"
        variant="outline"
        color="neutral"
        class="border-[#252E4C] bg-[#0E111B] text-stone-200 hover:border-amber-300 cursor-pointer shrink-0 max-sm:min-h-11 max-sm:min-w-11"
        :title="isEn ? 'Reset to saved campaign level' : 'Réinitialiser depuis la campagne'"
        @click="handleReloadSelected"
      />
      <UButton
        icon="i-ph-check-circle-bold"
        size="xs"
        class="bg-amber-400 hover:bg-amber-300 text-[#0E111B] font-display font-bold uppercase tracking-wider cursor-pointer shrink-0 max-sm:min-h-11"
        data-testid="admin-validate-btn"
        @click="emit('validate')"
      >
        {{ isEn ? "Check" : "Vérifier" }}
      </UButton>
    </div>

    <!-- Complexity & Rules Summary -->
    <template v-if="report">
      <div class="grid grid-cols-3 gap-1.5 text-[10px] font-mono">
        <div class="p-2 rounded-lg bg-[#0E111B] border border-[#252E4C]">
          <div class="text-stone-400 uppercase">{{ isEn ? "Grid" : "Grille" }}</div>
          <div class="text-stone-100 font-bold">
            {{ report.complexity.gridWidth }}×{{ report.complexity.gridHeight }} · F{{
              report.complexity.floors
            }}
          </div>
          <div class="text-stone-400 truncate">{{ report.complexity.archetype }}</div>
        </div>
        <div class="p-2 rounded-lg bg-[#0E111B] border border-[#252E4C]">
          <div class="text-stone-400 uppercase">{{ isEn ? "Surface" : "Surface" }}</div>
          <div class="text-mint-300 font-bold">
            {{ Math.round(report.complexity.activeSurfaceRatio * 100) }}%
          </div>
          <div class="text-stone-400">
            {{ report.complexity.walkableTiles }}w / {{ report.complexity.decorativeTiles }}d
          </div>
        </div>
        <div class="p-2 rounded-lg bg-[#0E111B] border border-[#252E4C]">
          <div class="text-stone-400 uppercase">{{ isEn ? "Budget" : "Budget" }}</div>
          <div class="text-stone-100 font-bold">
            {{ report.complexity.parCommands ?? "—" }} / {{ report.complexity.maxCommands }}
          </div>
          <div class="text-stone-400">
            {{ isEn ? "steps" : "pas" }}: {{ report.complexity.parSteps ?? "—" }}
          </div>
        </div>
      </div>

      <!-- Badges Row -->
      <div class="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
        <span class="px-1.5 py-0.5 rounded bg-[#0E111B] border border-[#252E4C] text-stone-300">
          {{ isEn ? "Goals" : "Balises" }}: {{ report.complexity.requiredGoals }}
          <template v-if="report.complexity.optionalGoals > 0">
            +{{ report.complexity.optionalGoals }} opt
          </template>
        </span>
        <span
          v-if="report.complexity.oracleCases > 0"
          class="px-1.5 py-0.5 rounded bg-violet-500/15 border border-violet-400/40 text-violet-200"
        >
          Oracle: {{ report.complexity.oracleCases }}
        </span>
        <span
          v-if="report.complexity.hasCutaway"
          class="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-200"
        >
          Cutaway
        </span>
        <span
          v-if="report.antiHardcodePassed !== undefined"
          class="px-1.5 py-0.5 rounded border"
          :class="
            report.antiHardcodePassed
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
          "
        >
          Anti-hardcode: {{ report.antiHardcodePassed ? "OK" : "FAIL" }}
        </span>
        <span
          v-for="seal in report.complexity.sealRules"
          :key="`${seal.kind}-${seal.bigOBadge ?? ''}`"
          class="px-1.5 py-0.5 rounded bg-amber-400/10 border border-amber-400/30 text-amber-200"
        >
          {{ seal.kind }}
          <template v-if="seal.maxCommands !== undefined"> ≤{{ seal.maxCommands }}b</template>
          <template v-if="seal.maxSteps !== undefined"> ≤{{ seal.maxSteps }}s</template>
          <template v-if="seal.bigOBadge"> · {{ seal.bigOBadge }}</template>
        </span>
      </div>

      <!-- Sample Solutions Complexity -->
      <div v-if="report.solutions.length > 0" class="space-y-1">
        <span class="text-[10px] font-display font-bold uppercase tracking-wider text-stone-400">
          {{ isEn ? "Sample Solutions" : "Solutions de référence" }} ({{ report.solutions.length }})
        </span>
        <div class="space-y-1">
          <div
            v-for="sol in report.solutions"
            :key="sol.index"
            class="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg bg-[#0E111B] border text-[10px] font-mono"
            :class="
              sol.issues.length === 0
                ? 'border-[#252E4C] text-stone-200'
                : 'border-rose-500/50 text-rose-200'
            "
          >
            <div class="flex items-center gap-1.5 min-w-0">
              <span
                class="uppercase font-bold"
                :class="sol.issues.length === 0 ? 'text-mint-300' : 'text-rose-300'"
              >
                {{ sol.tier }}
              </span>
              <span class="text-stone-400">{{ sol.blocks }}/{{ sol.maxCommands }}b</span>
              <span class="text-stone-400">{{ sol.steps }}p</span>
              <span v-if="sol.earnedBigO || sol.expectedBigO" class="text-violet-300">
                {{ sol.earnedBigO ?? sol.expectedBigO }}
              </span>
            </div>
            <div class="flex items-center gap-1 shrink-0">
              <span class="text-amber-300">{{ "★".repeat(sol.stars) }}</span>
              <span class="text-stone-300">{{ sol.rank }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Validation Issues -->
      <div v-if="report.issues.length > 0" class="space-y-1 max-h-40 overflow-y-auto">
        <span class="text-[10px] font-display font-bold uppercase tracking-wider text-stone-400">
          {{ isEn ? "Rule Checks" : "Règles en échec" }} ({{ report.issues.length }})
        </span>
        <div
          v-for="(issue, idx) in report.issues"
          :key="idx"
          class="px-2 py-1.5 rounded-lg border text-[10px] font-mono leading-snug"
          :class="
            issue.severity === 'error'
              ? 'bg-rose-500/10 border-rose-500/40 text-rose-200'
              : 'bg-amber-400/10 border-amber-400/40 text-amber-200'
          "
        >
          <span class="font-bold uppercase">{{ issue.code }}</span>
          <span v-if="issue.context" class="text-stone-400"> [{{ issue.context }}]</span>:
          {{ issue.message }}
        </div>
      </div>
    </template>

    <!-- Admin Daily / Black-Box Previewer -->
    <div class="pt-2 border-t border-[#252E4C] space-y-2" data-testid="admin-daily-previewer">
      <div class="flex items-center justify-between">
        <span class="text-[10px] font-display font-bold uppercase tracking-wider text-violet-300">
          {{ isEn ? "Daily · Black-Box Preview" : "Daily · Aperçu Boîte Noire" }}
        </span>
      </div>
      <div class="flex items-center gap-1.5">
        <input
          v-model="dailyDate"
          type="date"
          class="flex-1 min-w-0 bg-[#0E111B] border border-[#252E4C] rounded px-2 py-1 text-[10px] font-mono text-stone-100"
        />
        <input
          v-model="dailySalt"
          type="text"
          placeholder="salt"
          class="w-24 bg-[#0E111B] border border-[#252E4C] rounded px-2 py-1 text-[10px] font-mono text-stone-100"
        />
        <UButton
          icon="i-ph-shuffle-bold"
          size="xs"
          variant="outline"
          color="neutral"
          class="border-[#252E4C] bg-[#0E111B] text-stone-200 cursor-pointer shrink-0"
          :title="isEn ? 'Random salt' : 'Seed aléatoire'"
          @click="handleRerollSalt"
        />
        <UButton
          size="xs"
          class="bg-violet-400 hover:bg-violet-300 text-[#0E111B] font-display font-bold uppercase cursor-pointer shrink-0"
          data-testid="admin-load-daily-btn"
          @click="handleLoadDailyPreview"
        >
          {{ isEn ? "Load" : "Voir" }}
        </UButton>
      </div>
      <div v-if="dailyRoll" class="flex flex-wrap gap-1 text-[9px] font-mono">
        <span
          v-for="w in dailyRoll.weights"
          :key="w.mode"
          class="px-1.5 py-0.5 rounded border"
          :class="
            w.mode === dailyRoll.mode
              ? 'border-violet-300 bg-violet-400/20 text-violet-100 font-bold'
              : 'border-[#252E4C] bg-[#0E111B] text-stone-400'
          "
        >
          {{ w.mode }}: {{ Math.round(w.probability * 100) }}%
        </span>
      </div>
    </div>
  </div>
</template>
