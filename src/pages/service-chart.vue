<template>
  <doughnut
    :data="data"
    :options="options"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Doughnut } from 'vue-chartjs'
import { ArcElement, Chart as ChartJS, Tooltip } from 'chart.js'

const props = defineProps<{ labels: string[], values: number[], colors: string[] }>()

ChartJS.register(ArcElement, Tooltip)

const data = computed(() => ({
  labels: props.labels,
  datasets: [
    {
      data: props.values,
      backgroundColor: props.colors,
      borderWidth: 0,
    },
  ],
}))
const options = {
  plugins: {
    legend: { display: false },
    tooltip: { enabled: true },
  },
  cutout: '68%',
}
</script>
