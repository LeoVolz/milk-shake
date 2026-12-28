<script setup>
import { storeToRefs } from 'pinia'
import CurrencyInput from './CurrencyInput.vue'
import { useBaseRecipeStore } from '../stores/baseRecipe'
import { brl } from '../lib/calc'

const store = useBaseRecipeStore()
const { recipe, batchCost, costPerCup } = storeToRefs(store)
const field = 'w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm'
</script>

<template>
  <div class="rounded-2xl border bg-white p-4">
    <h2 class="font-semibold">Ingredientes Base (Padrão)</h2>
    <p class="text-xs text-slate-500">Os 4 itens que entram em todo sabor. Salvos neste aparelho.</p>

    <label class="mt-3 flex items-center justify-between gap-3 text-sm">
      <span>Rendimento de 1 receita (copos)</span>
      <input v-model.number="recipe.yieldCups" type="number" min="1" class="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-right" />
    </label>

    <div class="mt-3 divide-y text-sm">
      <div class="hidden grid-cols-[1fr_7rem_5rem_5rem] gap-2 pb-1 text-xs text-slate-400 md:grid">
        <span>Item</span><span>Preço da unidade</span><span>Por receita</span><span class="text-right">Custo</span>
      </div>
      <div v-for="i in recipe.items" :key="i.key" class="grid grid-cols-2 items-center gap-2 py-2 md:grid-cols-[1fr_7rem_5rem_5rem]">
        <div class="col-span-2 md:col-span-1">
          <div class="font-medium">{{ i.name }}</div>
          <div class="text-xs text-slate-400">1 {{ i.unit }}</div>
        </div>
        <label class="text-xs text-slate-500 md:text-[0px]">Preço<CurrencyInput v-model="i.price" :class="field" /></label>
        <label class="text-xs text-slate-500 md:text-[0px]">Qtd. por receita<input v-model.number="i.perBatch" type="number" min="0" step="0.01" :class="field" /></label>
        <span class="col-span-2 text-right font-medium md:col-span-1">{{ brl((Number(i.price) || 0) * (Number(i.perBatch) || 0)) }}</span>
      </div>
    </div>

    <div class="mt-2 flex items-center justify-between rounded-xl bg-brand-50 px-3 py-2 text-sm">
      <span>Custo de 1 receita <strong>{{ brl(batchCost) }}</strong></span>
      <span>Base por copo <strong class="text-brand-700">{{ brl(costPerCup) }}</strong></span>
    </div>
  </div>
</template>
