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
      :aria-label="colorName(item)"
      :aria-pressed="color === item"
      @click="color = item"
    />
  </div>
</template>

<script setup lang="ts">
import { PALETTE } from '@/shared/ui/palette'

const color = defineModel<string>({ required: true })

const COLOR_NAMES: Record<string, string> = {
  '#7c5cff': 'Фиолетовый',
  '#5b8cff': 'Синий',
  '#3dbea0': 'Бирюзовый',
  '#e0a15a': 'Песочный',
  '#e06b8a': 'Розовый',
  '#c4b5fd': 'Сиреневый',
  '#f0d36a': 'Желтый',
  '#8fd3ff': 'Голубой',
  '#ff7a59': 'Коралловый',
  '#67c15e': 'Зеленый',
  '#d98bff': 'Лиловый',
  '#4c6ef5': 'Васильковый',
  '#f25f5c': 'Красный',
  '#2bbbad': 'Морской',
  '#f4a4c0': 'Пудровый',
  '#c08457': 'Медный',
}

function colorName(hex: string) {
  return COLOR_NAMES[hex.toLowerCase()] ?? hex
}
</script>
