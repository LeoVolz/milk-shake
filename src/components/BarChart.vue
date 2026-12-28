<script setup>
import { Bar } from 'vue-chartjs'
import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js'

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip)
// colors: cor única (string) ou uma cor por barra (array)
defineProps({ labels: Array, values: Array, label: String, colors: { type: [String, Array], default: '#ec4899' } })
const options = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
</script>

<template>
  <div class="h-56">
    <Bar :data="{ labels, datasets: [{ label, data: values, backgroundColor: colors, borderRadius: 6, maxBarThickness: 48 }] }" :options="options" />
  </div>
</template>
