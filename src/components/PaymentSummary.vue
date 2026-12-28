<script setup>
import { computed } from 'vue'
import { PAYMENT_META, byPayment, brl } from '../lib/calc'

const props = defineProps({ sales: Array })
const pay = computed(() => byPayment(props.sales))
</script>

<template>
  <div class="grid grid-cols-3 gap-3">
    <div v-for="(m, k) in PAYMENT_META" :key="k" class="rounded-xl border bg-white p-3">
      <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="m.badge">{{ m.label }}</span>
      <div class="mt-2 text-base font-bold md:text-xl">{{ brl(pay[k].total) }}</div>
      <div class="text-xs text-slate-400">{{ pay[k].count }} {{ pay[k].count === 1 ? 'venda' : 'vendas' }}</div>
    </div>
  </div>
</template>
