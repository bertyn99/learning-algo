<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, shallowRef, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useOverlayStack } from "~/composables/useOverlayStack";
import { useProgressStore } from "~/stores/progress";

const props = withDefaults(
  defineProps<{
    compact?: boolean;
  }>(),
  {
    compact: false,
  },
);

const { locale, setLocale, t } = useI18n();
const progressStore = useProgressStore();
const overlayStack = useOverlayStack();
const toast = useToast();

const isModalOpen = shallowRef(false);
const username = shallowRef("");
const pin = shallowRef("");
const errorMessage = shallowRef<string | null>(null);
const isSubmitting = shallowRef(false);

watch(isModalOpen, (open) => {
  if (open) {
    overlayStack.push(
      "cloud-profile-modal",
      () => {
        isModalOpen.value = false;
      },
      { tier: "modal", managedByReka: true },
    );
  } else {
    overlayStack.pop("cloud-profile-modal");
  }
});

onBeforeUnmount(() => {
  overlayStack.pop("cloud-profile-modal");
});

const cloudUser = computed(() => progressStore.cloudUser);
const isSyncing = computed(() => progressStore.cloudSyncStatus === "syncing");

onMounted(() => {
  if (!progressStore.cloudChecked) {
    void progressStore.checkCloudSession();
  }
});

function openModal(): void {
  errorMessage.value = null;
  isModalOpen.value = true;
}

async function handleConnect(): Promise<void> {
  errorMessage.value = null;
  const cleanUsername = username.value.trim();
  const cleanPin = pin.value.trim();

  if (!/^[a-zA-Z0-9_-]{2,20}$/.test(cleanUsername) || !/^\d{4}$/.test(cleanPin)) {
    errorMessage.value = t("cloud.errorInvalidCredentials");
    return;
  }

  isSubmitting.value = true;
  const result = await progressStore.connectCloud(cleanUsername, cleanPin);
  isSubmitting.value = false;

  if (!result.ok) {
    if (result.errorCode === "INVALID_PIN") {
      errorMessage.value = t("cloud.errorInvalidPin");
    } else if (result.errorCode === "INVALID_CREDENTIALS") {
      errorMessage.value = t("cloud.errorInvalidCredentials");
    } else {
      errorMessage.value = t("cloud.errorNetwork");
    }
    return;
  }

  pin.value = "";
  isModalOpen.value = false;
  toast.add({
    title: `@${result.user.username}`,
    description: result.created ? t("cloud.welcomeNew") : t("cloud.welcomeBack"),
    color: "success",
    icon: "i-ph-cloud-check-bold",
  });
}

async function handleSyncNow(): Promise<void> {
  const ok = await progressStore.syncCloud();
  if (ok) {
    toast.add({
      title: t("cloud.synced"),
      color: "success",
      icon: "i-ph-cloud-check-bold",
    });
  } else {
    errorMessage.value = t("cloud.errorNetwork");
  }
}

async function handleDisconnect(): Promise<void> {
  await progressStore.disconnectCloud();
  isModalOpen.value = false;
}
</script>

<template>
  <div class="inline-flex items-center">
    <UButton
      data-testid="cloud-profile-btn"
      :icon="cloudUser ? 'i-ph-user-check-bold' : 'i-ph-user-circle-bold'"
      variant="ghost"
      color="neutral"
      size="xs"
      :aria-label="
        cloudUser ? `@${cloudUser.username} (${cloudUser.totalPoints} pts)` : t('cloud.connect')
      "
      :title="
        cloudUser ? `@${cloudUser.username} · ${cloudUser.totalPoints} pts` : t('cloud.connect')
      "
      class="relative justify-center cursor-pointer shrink-0 p-0"
      :class="
        props.compact
          ? 'w-7 h-7 rounded-md border border-[#3E4C6E] bg-[#0E111B] text-stone-200 hover:border-[var(--world-accent)] hover:text-[var(--world-accent)] hover:bg-[#0E111B] active:bg-[#0E111B] tap-target-expand'
          : 'w-9 h-9 rounded-full bg-white/5 text-stone-100 ring-1 ring-white/15 hover:bg-white/10 hover:ring-mint-300/40 active:bg-white/5'
      "
      :ui="{
        leadingIcon: [
          props.compact ? 'w-3.5 h-3.5' : 'w-4 h-4',
          cloudUser ? 'text-mint-300' : 'text-stone-200',
        ],
      }"
      @click="openModal"
    >
      <span
        v-if="cloudUser"
        class="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#0E111B]"
        :class="isSyncing ? 'animate-pulse' : ''"
      />
    </UButton>

    <UModal
      v-model:open="isModalOpen"
      :title="cloudUser ? `@${cloudUser.username}` : t('cloud.modalTitle')"
      :description="cloudUser ? t('cloud.synced') : t('cloud.modalDesc')"
      :ui="{
        overlay: 'bg-[#070A12]/80 backdrop-blur-sm',
        content: 'bg-[#181D2E] text-stone-100 ring-1 ring-[#3E4C6E]',
        title: 'text-stone-100 font-display',
        description: 'text-stone-400',
      }"
    >
      <template #body>
        <!-- Connected State -->
        <div v-if="cloudUser" data-testid="cloud-profile-connected" class="flex flex-col gap-4">
          <div class="grid grid-cols-2 gap-2.5">
            <div class="rounded-lg bg-[#0E111B] border border-[#252E4C] p-3">
              <div class="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                {{ t("cloud.points") }}
              </div>
              <div
                data-testid="cloud-stat-points"
                class="mt-1 text-lg font-mono font-bold text-mint-300 tabular-nums"
              >
                {{ cloudUser.totalPoints }}
              </div>
            </div>

            <div class="rounded-lg bg-[#0E111B] border border-[#252E4C] p-3">
              <div class="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                {{ t("cloud.stars") }}
              </div>
              <div
                data-testid="cloud-stat-stars"
                class="mt-1 text-lg font-mono font-bold text-amber-300 tabular-nums"
              >
                ★ {{ cloudUser.totalStars }}
              </div>
            </div>

            <div class="rounded-lg bg-[#0E111B] border border-[#252E4C] p-3">
              <div class="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                {{ t("cloud.levels") }}
              </div>
              <div class="mt-1 text-lg font-mono font-bold text-stone-100 tabular-nums">
                {{ cloudUser.completedLevels }}/40
              </div>
            </div>

            <div class="rounded-lg bg-[#0E111B] border border-[#252E4C] p-3">
              <div class="text-[10px] font-mono uppercase tracking-wider text-stone-400">
                {{ t("cloud.runes") }}
              </div>
              <div class="mt-1 text-lg font-mono font-bold text-violet-300 tabular-nums">
                {{ cloudUser.runicSealsCount }}
              </div>
            </div>
          </div>

          <p v-if="errorMessage" role="alert" class="text-xs text-rose-400">
            {{ errorMessage }}
          </p>

          <div class="flex items-center justify-between gap-2 pt-1">
            <UButton
              data-testid="cloud-sync-now-btn"
              icon="i-ph-arrows-clockwise-bold"
              color="primary"
              variant="soft"
              :loading="isSyncing"
              class="cursor-pointer"
              @click="handleSyncNow"
            >
              {{ t("cloud.syncNow") }}
            </UButton>

            <UButton
              data-testid="cloud-disconnect-btn"
              icon="i-ph-sign-out-bold"
              color="neutral"
              variant="outline"
              class="cursor-pointer"
              @click="handleDisconnect"
            >
              {{ t("cloud.disconnect") }}
            </UButton>
          </div>
        </div>

        <!-- Sign-in / Register Form -->
        <form v-else class="flex flex-col gap-3.5" @submit.prevent="handleConnect">
          <div class="flex flex-col gap-1.5">
            <label for="cloud-username" class="text-xs font-mono font-bold text-stone-300">
              {{ t("cloud.usernameLabel") }}
            </label>
            <UInput
              id="cloud-username"
              v-model="username"
              data-testid="cloud-username-input"
              :placeholder="t('cloud.usernamePlaceholder')"
              autocomplete="username"
              maxlength="20"
            />
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="cloud-pin" class="text-xs font-mono font-bold text-stone-300">
              {{ t("cloud.pinLabel") }}
            </label>
            <UInput
              id="cloud-pin"
              v-model="pin"
              data-testid="cloud-pin-input"
              type="password"
              inputmode="numeric"
              :placeholder="t('cloud.pinPlaceholder')"
              autocomplete="current-password"
              maxlength="4"
            />
          </div>

          <p class="text-[11px] text-stone-400 leading-relaxed">
            {{ t("cloud.mergeNote") }}
          </p>

          <p
            v-if="errorMessage"
            data-testid="cloud-error-msg"
            role="alert"
            class="text-xs text-rose-400 font-medium"
          >
            {{ errorMessage }}
          </p>

          <UButton
            type="submit"
            data-testid="cloud-submit-btn"
            color="primary"
            block
            icon="i-ph-cloud-arrow-up-bold"
            :loading="isSubmitting"
            class="cursor-pointer font-display font-bold"
          >
            {{ t("cloud.submit") }}
          </UButton>
        </form>

        <!-- Profile Preferences: Language Switcher -->
        <div class="mt-4 pt-3 border-t border-[#252E4C] flex items-center justify-between gap-2">
          <span class="flex items-center gap-1.5 text-xs font-mono text-stone-300">
            <UIcon name="i-ph-translate-bold" class="w-3.5 h-3.5 text-mint-300" />
            {{ t("cloud.language") }}
          </span>
          <div class="inline-flex rounded-lg border border-[#2C3757] bg-[#0E111B] p-0.5">
            <button
              type="button"
              data-testid="profile-lang-fr"
              class="px-2.5 py-1 rounded-md font-mono text-[11px] font-bold transition-colors cursor-pointer"
              :class="
                locale.startsWith('fr')
                  ? 'bg-mint-300 text-[#0B0E17]'
                  : 'text-stone-400 hover:text-stone-200'
              "
              @click="setLocale('fr')"
            >
              FR
            </button>
            <button
              type="button"
              data-testid="profile-lang-en"
              class="px-2.5 py-1 rounded-md font-mono text-[11px] font-bold transition-colors cursor-pointer"
              :class="
                locale.startsWith('en')
                  ? 'bg-mint-300 text-[#0B0E17]'
                  : 'text-stone-400 hover:text-stone-200'
              "
              @click="setLocale('en')"
            >
              EN
            </button>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
