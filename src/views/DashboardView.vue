<script setup>
import { computed, onMounted, ref } from 'vue'
import { CloudSun, CalendarDays, Clock, Trophy } from 'lucide-vue-next'
import BarChart from '../components/BarChart.vue'
import { useSalesStore } from '../stores/sales'
import { getWeather } from '../lib/weather'
import { brl, totals, filterPeriod, byProduct, insights, demand } from '../lib/calc'

const store = useSalesStore()
const weather = ref(null)
onMounted(() => {
  store.fetchAll(); store.subscribe()
  getWeather().then((w) => (weather.value = w)).catch(() => {})
})

const all = computed(() => totals(store.history))
const today = computed(() => totals(filterPeriod(store.history, 'today')))
const tips = computed(() => insights(store.history))
const heat = computed(() => demand(weather.value?.temperature_c))

const flavors = computed(() => byProduct(store.history).sort((a, b) => b.revenue - a.revenue))
const hours = computed(() => {
  const qty = Array(24).fill(0)
  for (const s of store.history) qty[new Date(s.created_at).getHours()] += s.quantity
  const first = qty.findIndex(Boolean), last = qty.findLastIndex(Boolean)
  return first < 0 ? { labels: [], values: [] } : {
    labels: qty.slice(first, last + 1).map((_, i) => `${first + i}h`), values: qty.slice(first, last + 1),
  }
})

const kpis = computed(() => [
  { label: 'Faturamento', main: brl(today.value.revenue), sub: `Total: ${brl(all.value.revenue)}`, hint: 'hoje' },
  { label: 'Lucro líquido', main: brl(today.value.profit), sub: `Total: ${brl(all.value.profit)}`, hint: 'hoje' },
  { label: 'Copos vendidos', main: today.value.cups, sub: `Total: ${all.value.cups}`, hint: 'hoje' },
  { label: 'Ticket médio', main: brl(all.value.ticket), sub: 'por venda registrada', hint: 'geral' },
])
</script>

<template>
  <section class="mx-auto max-w-5xl space-y-5">
    <h1 class="text-2xl font-bold">Dashboard</h1>
    <p v-if="store.error" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ store.error }}</p>

    <!-- Clima -->
    <div class="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-4">
      <CloudSun class="h-8 w-8 text-amber-500" />
      <div v-if="weather">
        <div class="text-2xl font-bold">{{ Math.round(weather.temperature_c) }}°C</div>
        <div class="text-sm text-slate-500">{{ weather.weather_condition }} · Curitiba</div>
      </div>
      <div v-else class="text-sm text-slate-400">Clima indisponível</div>
      <span v-if="heat" class="ml-auto rounded-full px-3 py-1 text-sm font-medium" :class="heat.color">{{ heat.text }}</span>
    </div>

    <!-- KPIs -->
    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div v-for="k in kpis" :key="k.label" class="rounded-xl border bg-white p-4">
        <div class="text-xs text-slate-500">{{ k.label }} <span class="text-slate-400">({{ k.hint }})</span></div>
        <div class="mt-1 text-xl font-bold md:text-2xl">{{ k.main }}</div>
        <div class="text-xs text-slate-400">{{ k.sub }}</div>
      </div>
    </div>

    <p v-if="!store.history.length" class="py-8 text-center text-slate-400">Registre vendas no PDV para ver os insights.</p>
    <template v-else>
      <!-- Insights -->
      <div v-if="tips" class="grid gap-3 md:grid-cols-3">
        <div class="flex items-center gap-3 rounded-xl bg-brand-50 p-4"><CalendarDays class="h-6 w-6 text-brand-600" /><div><div class="text-xs text-slate-500">Melhor dia da semana</div><div class="font-semibold">{{ tips.day }}</div></div></div>
        <div class="flex items-center gap-3 rounded-xl bg-brand-50 p-4"><Clock class="h-6 w-6 text-brand-600" /><div><div class="text-xs text-slate-500">Horário de pico</div><div class="font-semibold">{{ tips.hour }}</div></div></div>
        <div class="flex items-center gap-3 rounded-xl bg-brand-50 p-4"><Trophy class="h-6 w-6 text-brand-600" /><div><div class="text-xs text-slate-500">Sabor campeão</div><div class="font-semibold">{{ tips.flavor }} · {{ tips.flavorCups }} copos</div></div></div>
      </div>

      <!-- Gráficos -->
      <div class="grid gap-4 md:grid-cols-2">
        <div class="rounded-xl border bg-white p-4"><h2 class="mb-2 text-sm font-semibold">Faturamento por sabor (R$)</h2>
          <BarChart :labels="flavors.map((f) => f.name)" :values="flavors.map((f) => +f.revenue.toFixed(2))" label="R$" /></div>
        <div class="rounded-xl border bg-white p-4"><h2 class="mb-2 text-sm font-semibold">Copos por horário</h2>
          <BarChart :labels="hours.labels" :values="hours.values" label="Copos" /></div>
      </div>
    </template>
  </section>
</template>