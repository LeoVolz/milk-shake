<script setup>
import { computed, reactive, ref, watch } from 'vue'
import CurrencyInput from './CurrencyInput.vue'
import { useBaseRecipeStore } from '../stores/baseRecipe'
import { useProductsStore } from '../stores/products'
import { brl } from '../lib/calc'

const base = useBaseRecipeStore()
const products = useProductsStore()
const num = (v) => Number(v) || 0

// Quantidade a comprar de cada item (começa em 1 receita)
const qty = reactive(Object.fromEntries(base.recipe.items.map((i) => [i.key, num(i.perBatch)])))
const fruitTotal = ref('')
const prices = reactive({ full: '', promo: '' })
const productId = ref('')

// Preços de venda vêm do sabor escolhido, mas continuam editáveis
watch([productId, () => products.items], () => {
  const p = products.items.find((x) => x.id === productId.value) ?? products.items[0]
  if (!p) return
  if (!productId.value) productId.value = p.id
  prices.full = p.price_full
  prices.promo = p.price_promo ?? ''
}, { immediate: true })

const yieldCups = computed(() => num(base.recipe.yieldCups))

// Copos limitados pelo ingrediente que acaba primeiro
const yieldInfo = computed(() => {
  const used = base.recipe.items.filter((i) => num(i.perBatch) > 0)
  if (!used.length || yieldCups.value <= 0) return { cups: 0, limiting: null }
  const per = used.map((i) => ({ name: i.name, cups: (num(qty[i.key]) / num(i.perBatch)) * yieldCups.value }))
  const min = per.reduce((a, b) => (b.cups < a.cups ? b : a))
  return { cups: Math.floor(min.cups), limiting: min.name }
})

const cost = computed(() => base.recipe.items.reduce((s, i) => s + num(qty[i.key]) * num(i.price), 0) + num(fruitTotal.value))
const cups = computed(() => yieldInfo.value.cups)
const perCup = computed(() => (cups.value ? cost.value / cups.value : 0))
const scenario = (price) => {
  const revenue = cups.value * num(price)
  return { revenue, profit: revenue - cost.value }
}
const full = computed(() => scenario(prices.full))
const promo = computed(() => (prices.promo === '' ? null : scenario(prices.promo)))

const field = 'w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm'
const tone = (v) => (v < 0 ? 'text-red-600' : 'text-emerald-600')
</script>

<template>
  <div class="rounded-2xl border bg-white p-4">
    <h2 class="font-semibold">Calculadora de Rendimento &amp; Compra</h2>
    <p class="text-xs text-slate-500">Quanto você vai comprar e quanto isso rende.</p>

    <div class="mt-3 grid grid-cols-2 gap-3 text-sm">
      <label v-for="i in base.recipe.items" :key="i.key" class="text-slate-600">{{ i.name }}
        <span class="block text-xs text-slate-400">qtd. de {{ i.unit }}</span>
        <input v-model.number="qty[i.key]" type="number" min="0" step="0.5" :class="field" />
      </label>
      <label class="col-span-2 text-slate-600">Fruta (valor total da compra)
        <CurrencyInput v-model="fruitTotal" :class="field" />
      </label>
    </div>

    <div class="mt-3 grid grid-cols-3 gap-3 text-sm">
      <label class="col-span-3 text-slate-600 md:col-span-1">Preços de venda do sabor
        <select v-model="productId" :class="field">
          <option v-for="p in products.items" :key="p.id" :value="p.id">{{ p.name }}</option>
          <option v-if="!products.items.length" value="">Sem sabores</option>
        </select>
      </label>
      <label class="col-span-3 text-slate-600 sm:col-span-1 md:col-span-1">Preço cheio<CurrencyInput v-model="prices.full" :class="field" /></label>
      <label class="col-span-3 text-slate-600 sm:col-span-1 md:col-span-1">Preço promo<CurrencyInput v-model="prices.promo" :class="field" /></label>
    </div>

    <div class="mt-4 grid grid-cols-3 gap-3 text-center">
      <div class="rounded-xl bg-brand-50 p-3">
        <div class="text-xs text-slate-500">Rende</div>
        <div class="text-xl font-bold text-brand-700">{{ cups }} copos</div>
      </div>
      <div class="rounded-xl bg-slate-50 p-3">
        <div class="text-xs text-slate-500">Custo da compra</div>
        <div class="text-lg font-bold">{{ brl(cost) }}</div>
      </div>
      <div class="rounded-xl bg-slate-50 p-3">
        <div class="text-xs text-slate-500">Custo real por copo</div>
        <div class="text-lg font-bold">{{ brl(perCup) }}</div>
      </div>
    </div>
    <p v-if="yieldInfo.limiting" class="mt-1 text-xs text-slate-400">Ingrediente que limita o rendimento: {{ yieldInfo.limiting }}.</p>

    <table class="mt-3 w-full text-sm">
      <thead class="text-xs text-slate-400"><tr><th></th><th class="text-right font-normal">Faturamento</th><th class="text-right font-normal">Lucro líquido</th></tr></thead>
      <tbody>
        <tr v-for="[label, s] in [['Preço cheio', full], ['Promoção', promo]]" :key="label" class="border-t">
          <td class="py-2 text-slate-500">{{ label }}</td>
          <template v-if="s">
            <td class="text-right">{{ brl(s.revenue) }}</td>
            <td class="text-right font-semibold" :class="tone(s.profit)">{{ brl(s.profit) }}</td>
          </template>
          <td v-else colspan="2" class="text-right text-slate-400">sem preço promocional</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
