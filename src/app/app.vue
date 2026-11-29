<template>
  <div class="atmosphere">
    <div
      v-if="!journal.ready"
      class="boot"
    >
      <p class="page-title">
        Журнал
      </p>
    </div>
    <lock-screen v-else-if="journal.locked" />
    <div
      v-else
      class="app-frame"
    >
      <main class="app-main">
        <p
          v-if="journal.error"
          class="error"
        >
          {{ journal.error }}
        </p>
        <router-view />
      </main>
      <tab-bar />
      <pwa-prompt />
    </div>
  </div>
</template>

<script setup lang="ts">
import { RouterView } from 'vue-router'

import TabBar from '@/shared/ui/tab-bar.vue'
import PwaPrompt from '@/shared/ui/pwa-prompt.vue'
import LockScreen from '@/features/pin/lock-screen.vue'
import { useJournal } from '@/shared/state/journal'

const journal = useJournal()
</script>
