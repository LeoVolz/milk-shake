<script setup>
import { Bar } from 'vue-chartjs'
import { Chart as ChartJS, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js'

ChartJS.register(BarElement, CategoryScale, LinearScale, Tooltip)
defineProps({ labels: Array, values: Array, label: String })
const options = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true } } }
</script>

<template>
  <div class="h-56">
    <Bar :data="{ labels, datasets: [{ label, data: values, backgroundColor: '#ec4899', borderRadius: 6 }] }" :options="options" />
  </div>
</template>