<script setup>
import { computed, onMounted, ref } from 'vue'
import { Download } from 'lucide-vue-next'
import { useSalesStore } from '../stores/sales'
import { brl, PERIODS, filterPeriod, byProduct, totals, toCsv } from '../lib/calc'

const store = useSalesStore()
onMounted(() => { store.fetchAll(); store.subscribe() })

const period = ref('7')
const sales = computed(() => filterPeriod(store.history, period.value))
const rows = computed(() => byProduct(sales.value))
const sum = computed(() => totals(sales.value))
const pct = (v) => `${v.toFixed(1)}%`

function exportCsv() {
  const url = URL.createObjectURL(new Blob([toCsv(sales.value)], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `vendas-${period.value}-${new Date().toISOString().slice(0, 10)}.csv` })
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <section class="mx-auto max-w-5xl space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold">Relatórios</h1>
      <button :disabled="!sales.length" class="flex items-center gap-1 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-40" @click="exportCsv">
        <Download class="h-4 w-4" /> Exportar CSV
      </button>
    </header>

    <div class="flex gap-2">
      <button v-for="p in PERIODS" :key="p.id" class="flex-1 rounded-lg border py-2 text-sm font-medium md:flex-none md:px-5"
        :class="period === p.id ? 'border-brand-600 bg-brand-600 text-white' : 'bg-white text-slate-600'" @click="period = p.id">{{ p.label }}</button>
    </div>

    <p v-if="store.error" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ store.error }}</p>
    <p v-if="!rows.length" class="py-10 text-center text-slate-400">Sem vendas no período.</p>

    <div v-else class="overflow-x-auto rounded-xl border bg-white">
      <table class="w-full min-w-[640px] text-sm">
        <thead class="bg-slate-50 text-xs text-slate-500">
          <tr>
            <th class="p-3 text-left font-medium">Sabor</th><th class="p-3 text-right font-medium">Copos</th>
            <th class="p-3 text-right font-medium">Receita</th><th class="p-3 text-right font-medium">Custo</th>
            <th class="p-3 text-right font-medium">Lucro</th><th class="p-3 text-right font-medium">Margem</th>
            <th class="p-3 text-right font-medium">Promo / Cheio</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.name" class="border-t">
            <td class="p-3 font-medium">{{ r.name }}</td><td class="p-3 text-right">{{ r.cups }}</td>
            <td class="p-3 text-right">{{ brl(r.revenue) }}</td><td class="p-3 text-right">{{ brl(r.cost) }}</td>
            <td class="p-3 text-right font-semibold" :class="r.profit < 0 ? 'text-red-600' : 'text-emerald-600'">{{ brl(r.profit) }}</td>
            <td class="p-3 text-right">{{ pct(r.margin) }}</td>
            <td class="p-3 text-right">{{ pct(r.promoPct) }} / {{ pct(100 - r.promoPct) }}</td>
          </tr>
        </tbody>
        <tfoot class="border-t-2 bg-slate-50 font-semibold">
          <tr>
            <td class="p-3">Total</td><td class="p-3 text-right">{{ sum.cups }}</td>
            <td class="p-3 text-right">{{ brl(sum.revenue) }}</td><td class="p-3 text-right">{{ brl(sum.cost) }}</td>
            <td class="p-3 text-right">{{ brl(sum.profit) }}</td><td class="p-3 text-right">{{ pct(sum.margin) }}</td><td></td>
          </tr>
        </tfoot>
      </table>
    </div>
  </section>
</template>