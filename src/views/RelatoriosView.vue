<script setup>
import { computed, onMounted, ref } from 'vue'
import { Download, Copy, Check, Plus } from 'lucide-vue-next'
import PaymentSummary from '../components/PaymentSummary.vue'
import OldSaleModal from '../components/OldSaleModal.vue'
import SalesList from '../components/SalesList.vue'
import { useSalesStore } from '../stores/sales'
import { brl, PERIODS, filterPeriod, byProduct, totals, toCsv, summaryText } from '../lib/calc'

const store = useSalesStore()
onMounted(() => { store.fetchAll(); store.subscribe() })

const period = ref('7')
const oldOpen = ref(false)
const sales = computed(() => filterPeriod(store.history, period.value))
const rows = computed(() => byProduct(sales.value))
const sum = computed(() => totals(sales.value))
const pct = (v) => `${v.toFixed(1)}%`

const LIST_LIMIT = 30
const showAll = ref(false)
const listed = computed(() => (showAll.value ? sales.value : sales.value.slice(0, LIST_LIMIT)))

function exportCsv() {
  const url = URL.createObjectURL(new Blob([toCsv(sales.value)], { type: 'text/csv;charset=utf-8' }))
  const a = Object.assign(document.createElement('a'), { href: url, download: `vendas-${period.value}-${new Date().toISOString().slice(0, 10)}.csv` })
  a.click()
  URL.revokeObjectURL(url)
}

const copied = ref(false)
async function copySummary() {
  const text = summaryText(sales.value, period.value)
  try {
    await navigator.clipboard.writeText(text)
  } catch { // fallback para contextos sem Clipboard API
    const ta = Object.assign(document.createElement('textarea'), { value: text })
    document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove()
  }
  copied.value = true
  setTimeout(() => (copied.value = false), 2000)
}
</script>

<template>
  <section class="mx-auto max-w-5xl space-y-5">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-bold">Relatórios</h1>
      <div class="flex gap-2">
        <button class="flex items-center gap-1 rounded-lg border border-dashed border-brand-500 bg-white px-3 py-2 text-sm font-medium text-brand-600" @click="oldOpen = true">
          <Plus class="h-4 w-4" /> Lançar venda antiga
        </button>
        <button :disabled="!sales.length" class="flex items-center gap-1 rounded-lg border bg-white px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-40" @click="copySummary">
          <component :is="copied ? Check : Copy" class="h-4 w-4" /> {{ copied ? 'Copiado!' : 'Copiar resumo' }}
        </button>
        <button :disabled="!sales.length" class="flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-40" @click="exportCsv">
          <Download class="h-4 w-4" /> CSV
        </button>
      </div>
    </header>

    <div class="flex gap-2">
      <button v-for="p in PERIODS" :key="p.id" class="flex-1 rounded-lg border py-2.5 text-sm font-medium md:flex-none md:px-5"
        :class="period === p.id ? 'border-brand-600 bg-brand-600 text-white' : 'bg-white text-slate-600'" @click="period = p.id; showAll = false">{{ p.label }}</button>
    </div>

    <p v-if="store.error" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ store.error }}</p>
    <p v-if="!rows.length" class="py-10 text-center text-slate-400">Sem vendas no período.</p>

    <template v-else>
      <PaymentSummary :sales="sales" />

      <div class="overflow-x-auto rounded-xl border bg-white">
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

      <div>
        <h2 class="mb-2 font-semibold">Vendas do período</h2>
        <SalesList :sales="listed" />
        <button v-if="!showAll && sales.length > LIST_LIMIT" class="mt-2 w-full rounded-lg border bg-white py-2 text-sm text-slate-600" @click="showAll = true">
          Ver todas ({{ sales.length }})
        </button>
      </div>
    </template>
    <OldSaleModal v-if="oldOpen" @close="oldOpen = false" />
  </section>
</template>
