<script setup>
import { computed, onMounted, reactive, watch } from 'vue'
import { ref } from 'vue'
import { CloudSun, CalendarDays, Clock, Trophy, Target, Sun, Cloud, CloudFog, CloudDrizzle, CloudRain, CloudLightning, Snowflake, ThumbsUp, ChevronDown } from 'lucide-vue-next'
import BarChart from '../components/BarChart.vue'
import PaymentSummary from '../components/PaymentSummary.vue'
import { useSalesStore } from '../stores/sales'
import { getWeather, getForecast, weatherIcon, LEVELS } from '../lib/weather'
import { brl, totals, filterPeriod, byProduct, insights, demand, flavorColor } from '../lib/calc'

const store = useSalesStore()
const weather = ref(null)
// Previsão: carrega separada do clima atual para que uma falha não afete o resto
const forecast = ref(null)
// Seta para recolher/expandir a previsão (lembra a escolha neste aparelho)
const openForecast = ref(localStorage.getItem('milk_forecast_open') !== '0')
watch(openForecast, (v) => localStorage.setItem('milk_forecast_open', v ? '1' : '0'))
const forecastState = ref('loading') // loading | ok | error
const icons = { sun: Sun, 'sun-cloud': CloudSun, cloud: Cloud, fog: CloudFog, drizzle: CloudDrizzle, rain: CloudRain, storm: CloudLightning, snow: Snowflake }
const iconFor = (code) => icons[weatherIcon(code)] ?? Cloud
const rankedDays = computed(() => [...(forecast.value?.days ?? [])].sort((a, b) => b.score - a.score || a.date.localeCompare(b.date)))
const badHours = computed(() => (forecast.value?.hours ?? []).filter((h) => h.reason))

onMounted(() => {
  getForecast().then((f) => { forecast.value = f; forecastState.value = 'ok' }).catch(() => (forecastState.value = 'error'))
})
onMounted(() => {
  store.fetchAll(); store.subscribe()
  getWeather().then((w) => (weather.value = w)).catch(() => {})
})

const all = computed(() => totals(store.history))
const todaySales = computed(() => filterPeriod(store.history, 'today'))
const today = computed(() => totals(todaySales.value))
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

// Meta diária (salva no navegador)
const saved = JSON.parse(localStorage.getItem('milk_goal') ?? 'null')
const goal = reactive(saved ?? { mode: 'revenue', value: 200 })
watch(goal, (g) => localStorage.setItem('milk_goal', JSON.stringify(g)), { deep: true })
const done = computed(() => (goal.mode === 'revenue' ? today.value.revenue : today.value.cups))
const progress = computed(() => (goal.value > 0 ? Math.min(100, (done.value / goal.value) * 100) : 0))
const fmtGoal = (v) => (goal.mode === 'revenue' ? brl(v) : `${v} copos`)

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

    <div class="flex flex-wrap items-center gap-3 rounded-xl border bg-white p-4">
      <CloudSun class="h-8 w-8 text-amber-500" />
      <div v-if="weather">
        <div class="text-2xl font-bold">{{ Math.round(weather.temperature_c) }}°C</div>
        <div class="text-sm text-slate-500">{{ weather.weather_condition }} · Curitiba</div>
      </div>
      <div v-else class="text-sm text-slate-400">Clima indisponível</div>
      <span v-if="heat" class="ml-auto rounded-full px-3 py-1 text-sm font-medium" :class="heat.color">{{ heat.text }}</span>
    </div>

    <!-- Previsão para vendas -->
    <div class="rounded-2xl border bg-white p-4">
      <button class="flex w-full items-center justify-between text-left" :class="openForecast && 'mb-3'" :aria-expanded="openForecast" @click="openForecast = !openForecast">
        <h2 class="text-sm font-semibold">Previsão para Vendas</h2>
        <ChevronDown class="h-5 w-5 text-slate-400 transition-transform" :class="openForecast && 'rotate-180'" />
      </button>

      <div v-show="openForecast">
      <div v-if="forecastState === 'loading'" class="grid animate-pulse gap-4 md:grid-cols-2">
        <div class="h-40 rounded-xl bg-slate-100" /><div class="h-40 rounded-xl bg-slate-100" />
      </div>
      <p v-else-if="forecastState === 'error'" class="py-4 text-center text-sm text-slate-400">Previsão indisponível no momento.</p>

      <div v-else class="grid gap-5 md:grid-cols-2">
        <div>
          <h3 class="mb-2 text-xs font-medium text-slate-500">Melhores dias para vender (próximos 7 dias)</h3>
          <ol class="space-y-1.5">
            <li v-for="(d, i) in rankedDays" :key="d.date" class="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-xl bg-slate-50 px-3 py-2 text-sm">
              <span class="w-6 text-xs font-bold text-slate-400">{{ i + 1 }}º</span>
              <span class="w-[4.5rem] font-medium">{{ d.isToday ? 'Hoje' : d.label }}</span>
              <component :is="iconFor(d.code)" class="h-5 w-5 shrink-0 text-slate-500" :title="d.condition" />
              <span class="w-10 font-semibold">{{ d.tmax }}°</span>
              <span class="flex-1 text-xs text-slate-500">💧 {{ d.rain }}%</span>
              <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="LEVELS[d.level].badge">{{ d.levelLabel }}</span>
              <span v-if="d.note" class="w-full pl-8 text-xs text-slate-500">{{ d.note }}</span>
            </li>
          </ol>
        </div>

        <div>
          <h3 class="mb-2 text-xs font-medium text-slate-500">Horários ruins / Alerta de hoje</h3>
          <ul v-if="badHours.length" class="space-y-1.5">
            <li v-for="h in badHours" :key="h.hour" class="flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
              <component :is="iconFor(h.code)" class="h-5 w-5 shrink-0" />
              <span class="font-semibold">{{ h.hour }}h</span>
              <span class="flex-1">{{ h.reason }}</span>
              <span class="text-xs">{{ h.temp }}°</span>
            </li>
          </ul>
          <div v-else class="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-4 text-sm text-emerald-800">
            <ThumbsUp class="h-5 w-5 shrink-0" />
            {{ forecast.hours.length ? 'Sem previsão de chuva ou tempestade nos horários de venda hoje!' : 'Fora do horário de vendas por hoje.' }}
          </div>
        </div>
      </div>
      </div>
    </div>

    <!-- Meta do dia -->
    <div class="rounded-xl border bg-white p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 class="flex items-center gap-2 text-sm font-semibold"><Target class="h-4 w-4 text-brand-600" /> Meta do dia</h2>
        <div class="flex items-center gap-2 text-sm">
          <select v-model="goal.mode" class="rounded-lg border px-2 py-1"><option value="revenue">Faturamento (R$)</option><option value="cups">Copos</option></select>
          <input v-model.number="goal.value" type="number" min="1" class="w-24 rounded-lg border px-2 py-1" aria-label="Valor da meta" />
        </div>
      </div>
      <div class="mt-3 h-3 overflow-hidden rounded-full bg-slate-100">
        <div class="h-full rounded-full transition-all" :class="progress >= 100 ? 'bg-emerald-500' : 'bg-brand-500'" :style="{ width: progress + '%' }" />
      </div>
      <div class="mt-1.5 flex justify-between text-xs text-slate-500">
        <span>{{ fmtGoal(done) }} de {{ fmtGoal(goal.value || 0) }}</span>
        <span class="font-medium" :class="progress >= 100 && 'text-emerald-600'">{{ progress >= 100 ? 'Meta batida! 🎉' : Math.round(progress) + '%' }}</span>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <div v-for="k in kpis" :key="k.label" class="rounded-xl border bg-white p-4">
        <div class="text-xs text-slate-500">{{ k.label }} <span class="text-slate-400">({{ k.hint }})</span></div>
        <div class="mt-1 text-xl font-bold md:text-2xl">{{ k.main }}</div>
        <div class="text-xs text-slate-400">{{ k.sub }}</div>
      </div>
    </div>

    <div>
      <h2 class="mb-2 text-sm font-semibold">Recebido hoje por forma de pagamento</h2>
      <PaymentSummary :sales="todaySales" />
    </div>

    <p v-if="!store.history.length" class="py-8 text-center text-slate-400">Registre vendas no PDV para ver os insights.</p>
    <template v-else>
      <div v-if="tips" class="grid gap-3 md:grid-cols-3">
        <div class="flex items-center gap-3 rounded-xl bg-brand-50 p-4"><CalendarDays class="h-6 w-6 text-brand-600" /><div><div class="text-xs text-slate-500">Melhor dia da semana</div><div class="font-semibold">{{ tips.day }}</div></div></div>
        <div class="flex items-center gap-3 rounded-xl bg-brand-50 p-4"><Clock class="h-6 w-6 text-brand-600" /><div><div class="text-xs text-slate-500">Horário de pico</div><div class="font-semibold">{{ tips.hour }}</div></div></div>
        <div class="flex items-center gap-3 rounded-xl bg-brand-50 p-4"><Trophy class="h-6 w-6 text-brand-600" /><div><div class="text-xs text-slate-500">Sabor campeão</div><div class="font-semibold">{{ tips.flavor }} · {{ tips.flavorCups }} copos</div></div></div>
      </div>

      <div class="grid gap-4 md:grid-cols-2">
        <div class="rounded-xl border bg-white p-4"><h2 class="mb-2 text-sm font-semibold">Faturamento por sabor (R$)</h2>
          <BarChart :labels="flavors.map((f) => f.name)" :values="flavors.map((f) => +f.revenue.toFixed(2))" :colors="flavors.map((f, i) => flavorColor(f.name, i))" label="R$" /></div>
        <div class="rounded-xl border bg-white p-4"><h2 class="mb-2 text-sm font-semibold">Copos por horário</h2>
          <BarChart :labels="hours.labels" :values="hours.values" label="Copos" /></div>
      </div>
    </template>
  </section>
</template>
