<template>
  <div
    v-if="needRefresh"
    class="pwa-banner"
    role="status"
  >
    <p style="margin: 0">
      Доступна новая версия журнала.
    </p>
    <button
      class="btn btn-primary"
      type="button"
      style="width: auto"
      @click="updateServiceWorker(true)"
    >
      Обновить
    </button>
  </div>
</template>

<script setup lang="ts">
import { useRegisterSW } from 'virtual:pwa-register/vue'

const { needRefresh, updateServiceWorker } = useRegisterSW()
</script>
