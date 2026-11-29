<template>
  <section>
    <page-header title="Настройки" />
    <div
      class="stack link-list"
      style="margin-top: 18px"
    >
      <router-link :to="{ name: 'services' }">
        <stethoscope :size="18" />
        <span>Услуги</span>
        <chevron-right :size="18" />
      </router-link>
      <router-link :to="{ name: 'shift-types' }">
        <clock :size="18" />
        <span>Типы смен</span>
        <chevron-right :size="18" />
      </router-link>
      <router-link :to="{ name: 'backup' }">
        <download :size="18" />
        <span>Копия и экспорт</span>
        <chevron-right :size="18" />
      </router-link>
      <button
        type="button"
        @click="pinOpen = true"
      >
        <lock-keyhole :size="18" />
        <span>Настройка PIN</span>
        <span class="muted">{{ pinStatus }}</span>
        <chevron-right :size="18" />
      </button>
      <button
        type="button"
        :aria-label="journal.theme === 'dark' ? 'Тема, тёмная' : 'Тема, светлая'"
        @click="toggleTheme"
      >
        <sun-moon :size="18" />
        <span>Тема</span>
        <moon
          v-if="journal.theme === 'dark'"
          class="link-status"
          :size="18"
        />
        <sun
          v-else
          class="link-status"
          :size="18"
        />
      </button>
    </div>
    <p
      v-if="pinNotice"
      class="muted"
    >
      {{ pinNotice }}
    </p>
    <pin-drawer
      v-model:open="pinOpen"
      @done="pinNotice = $event"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { ChevronRight, Clock, Download, LockKeyhole, Moon, Stethoscope, Sun, SunMoon } from '@lucide/vue'

import PageHeader from '@/shared/ui/page-header.vue'
import PinDrawer from '@/features/pin/pin-drawer.vue'
import { setTheme, useJournal } from '@/shared/state/journal'

const journal = useJournal()
const pinOpen = ref(false)
const pinNotice = ref('')
const pinStatus = computed(() => {
  if (!journal.pinEnabled) return 'Выключена'
  return journal.pinLength === 6
    ? '6 цифр'
    : '4 цифры'
})

function toggleTheme() {
  pinNotice.value = ''
  void setTheme(journal.theme === 'dark'
    ? 'light'
    : 'dark')
}
</script>
