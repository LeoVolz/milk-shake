import { computed, reactive, watch } from 'vue'
import { defineStore } from 'pinia'

const KEY = 'milk_base_recipe'

// price = preço de 1 unidade comprada; perBatch = quantas unidades entram em 1 receita
const defaults = () => ({
  yieldCups: 10,
  items: [
    { key: 'condensed', name: 'Leite condensado', unit: 'caixa (395g)', price: 0, perBatch: 1 },
    { key: 'cream', name: 'Creme de leite', unit: 'caixa (200g)', price: 0, perBatch: 1 },
    { key: 'milk', name: 'Leite', unit: 'caixa (1L)', price: 0, perBatch: 1 },
    { key: 'tang', name: 'Suco em pó Tang', unit: 'saquinho', price: 0, perBatch: 1 },
  ],
})

// Ingredientes padrão salvos neste dispositivo (localStorage)
export const useBaseRecipeStore = defineStore('baseRecipe', () => {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
  const recipe = reactive(saved ?? defaults())
  watch(recipe, (v) => localStorage.setItem(KEY, JSON.stringify(v)), { deep: true })

  const num = (v) => Number(v) || 0
  const batchCost = computed(() => recipe.items.reduce((s, i) => s + num(i.price) * num(i.perBatch), 0))
  const costPerCup = computed(() => (num(recipe.yieldCups) > 0 ? batchCost.value / num(recipe.yieldCups) : 0))

  return { recipe, batchCost, costPerCup }
})
