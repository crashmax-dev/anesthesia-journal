<template>
  <header class="page-head">
    <ol v-if="parents?.length">
      <li
        v-for="parent in parents"
        :key="parent.label"
      >
        <router-link :to="parent.to">
          {{ parent.label }}
        </router-link>
        <chevron-right
          :size="22"
          aria-hidden="true"
        />
      </li>
      <li>
        <h1>{{ title }}</h1>
      </li>
    </ol>
    <h1 v-else>
      {{ title }}
    </h1>
  </header>
</template>

<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { ChevronRight } from '@lucide/vue'
import type { RouteLocationRaw } from 'vue-router'

defineProps<{
  title: string
  parents?: { label: string, to: RouteLocationRaw }[]
}>()
</script>
