<template>
  <div
    class="colors"
    role="listbox"
    aria-label="Цвет"
  >
    <button
      v-for="item in PALETTE"
      :key="item"
      type="button"
      class="color-dot"
      :data-active="color === item"
      :style="{ background: item }"
      :aria-label="item"
      @click="color = item"
    />
  </div>
</template>

<script setup lang="ts">
import { PALETTE } from '@/shared/db/defaults'

const color = defineModel<string>({ required: true })
</script>
