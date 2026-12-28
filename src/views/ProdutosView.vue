<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Plus, Trash2, Pencil, X, Trophy, Clock } from 'lucide-vue-next'
import { useProductsStore } from '../stores/products'
import ConfirmModal from '../components/ConfirmModal.vue'
import BaseIngredients from '../components/BaseIngredients.vue'
import PurchaseCalculator from '../components/PurchaseCalculator.vue'
import { useBaseRecipeStore } from '../stores/baseRecipe'
import { brl, sumCost, metrics } from '../lib/calc'

const store = useProductsStore()
onMounted(() => { store.fetchAll(); store.subscribe() })

const tab = ref('flavors') // flavors | supplies
const recipe = useBaseRecipeStore()

// Custo = ingredientes base (padrão) + fruta + extras (copo, canudo...)
const blank = () => ({
  id: null, name: '', prep: 5, full: 20, promo: 15,
  useBase: true, baseCost: recipe.costPerCup,
  fruitCost: '', fruitMode: 'cup', // 'cup' = por copo, 'batch' = por receita
  extras: [],
})
const form = reactive(blank())
const open = ref(false)
const saving = ref(false)

const num = (v) => Number(v) || 0
const fruitPerCup = computed(() => {
  const v = num(form.fruitCost)
  return form.fruitMode === 'batch' ? (num(recipe.recipe.yieldCups) > 0 ? v / num(recipe.recipe.yieldCups) : 0) : v
})
const formCost = computed(() => (form.useBase ? num(form.baseCost) : 0) + fruitPerCup.value + sumCost(form.extras))
const round = (v, d) => Math.round(v * 10 ** d) / 10 ** d

function startNew() { Object.assign(form, blank()); open.value = true }
function startEdit(p) {
  const list = p.ingredients_json ?? []
  const base = list.find((i) => i.base)
  const fruit = list.find((i) => i.fruit)
  Object.assign(form, {
    id: p.id, name: p.name, prep: p.prep_time_minutes, full: p.price_full, promo: p.price_promo ?? '',
    useBase: !!base, baseCost: base?.cost ?? recipe.costPerCup,
    fruitCost: fruit?.raw ?? '', fruitMode: fruit?.mode ?? 'cup',
    // Produtos antigos (sem marcação) mantêm todos os itens como custos extras
    extras: list.filter((i) => !i.base && !i.fruit).map((i) => ({ name: i.name, cost: i.cost })),
  })
  open.value = true
}

async function save() {
  saving.value = true
  const payload = {
    name: form.name.trim(),
    ingredients_json: [
      form.useBase && { name: 'Ingredientes base', cost: round(num(form.baseCost), 4), base: true },
      num(form.fruitCost) > 0 && { name: 'Fruta', cost: round(fruitPerCup.value, 4), fruit: true, raw: num(form.fruitCost), mode: form.fruitMode },
      ...form.extras.filter((i) => i.name.trim() || i.cost).map((i) => ({ name: i.name.trim(), cost: num(i.cost) })),
    ].filter(Boolean),
    prep_time_minutes: Number(form.prep) || 0,
    price_full: Number(form.full) || 0,
    price_promo: form.promo === '' || form.promo == null ? null : Number(form.promo),
    cost_unit: round(formCost.value, 2),
  }
  try {
    form.id ? await store.update(form.id, payload) : await store.create(payload)
    open.value = false
  } catch { /* erro exibido via store.error */ }
  saving.value = false
}

const toDelete = ref(null)
async function confirmDelete() {
  await store.remove(toDelete.value.id).catch(() => {})
  toDelete.value = null
}

// Cálculos em tempo real por produto
const rows = computed(() => store.items.map((p) => {
  const full = metrics(p.price_full, p.cost_unit, p.prep_time_minutes)
  const promo = metrics(p.price_promo, p.cost_unit, p.prep_time_minutes)
  return { ...p, full, promo }
}))
const bestId = computed(() => {
  const ranked = rows.value.filter((r) => r.full?.perHour != null).sort((a, b) => b.full.perHour - a.full.perHour)
  return ranked.length > 1 ? ranked[0].id : ranked[0]?.id
})

// Simulador: copos na promoção para igualar o lucro de N copos no preço cheio
const simQty = ref(10)
const simId = ref('')
// Pré-seleciona o primeiro sabor com promoção
watch(rows, (list) => {
  const withPromo = list.filter((r) => r.promo)
  if (!withPromo.some((r) => r.id === simId.value)) simId.value = withPromo[0]?.id ?? ''
}, { immediate: true })
const sim = computed(() => {
  const r = rows.value.find((x) => x.id === simId.value) ?? rows.value.find((x) => x.promo)
  if (!r || !r.promo) return null
  const target = r.full.profit * simQty.value
  return { name: r.name, needed: r.promo.profit > 0 ? Math.ceil(target / r.promo.profit) : null }
})

const input = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none'
const pct = (v) => `${v.toFixed(1)}%`
const tone = (v) => (v < 0 ? 'text-red-600' : 'text-emerald-600')
</script>

<template>
  <section class="mx-auto max-w-5xl space-y-6">
    <header class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">Produtos</h1>
      <button class="flex items-center gap-1 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700" @click="startNew">
        <Plus class="h-4 w-4" /> Novo sabor
      </button>
    </header>

    <p v-if="store.error" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ store.error }}</p>

    <div class="flex gap-2">
      <button v-for="[id, label] in [['flavors', 'Sabores'], ['supplies', 'Insumos & Calculadora']]" :key="id"
        class="flex-1 rounded-lg border py-2.5 text-sm font-medium md:flex-none md:px-5"
        :class="tab === id ? 'border-brand-600 bg-brand-600 text-white' : 'bg-white text-slate-600'" @click="tab = id">{{ label }}</button>
    </div>

    <div v-if="tab === 'supplies'" class="grid items-start gap-4 lg:grid-cols-2">
      <BaseIngredients />
      <PurchaseCalculator />
    </div>

    <template v-else>
    <!-- Simulador -->
    <div v-if="sim" class="rounded-xl border border-brand-500/30 bg-brand-50 p-4 text-sm">
      <div class="flex flex-wrap items-center gap-2">
        <span>Para igualar o lucro de</span>
        <input v-model.number="simQty" type="number" min="1" class="w-20 rounded-lg border px-2 py-1" />
        <span>copos de</span>
        <select v-model="simId" class="rounded-lg border px-2 py-1">
          <option v-for="r in rows.filter((x) => x.promo)" :key="r.id" :value="r.id">{{ r.name }}</option>
        </select>
        <span>no preço cheio, venda</span>
        <strong class="text-lg text-brand-700">{{ sim.needed ?? '∞' }}</strong>
        <span>copos na promoção.</span>
      </div>
      <p v-if="sim.needed === null" class="mt-1 text-red-600">A promoção não dá lucro: impossível igualar.</p>
    </div>

    <p v-if="!store.loading && !rows.length" class="py-12 text-center text-slate-400">Nenhum sabor cadastrado ainda.</p>

    <!-- Cards -->
    <div class="grid gap-4 md:grid-cols-2">
      <article v-for="p in rows" :key="p.id" class="relative rounded-xl border bg-white p-4 shadow-sm" :class="p.id === bestId && 'ring-2 ring-amber-400'">
        <span v-if="p.id === bestId" class="absolute -top-3 left-4 flex items-center gap-1 rounded-full bg-amber-400 px-3 py-0.5 text-xs font-bold text-amber-950">
          <Trophy class="h-3.5 w-3.5" /> Melhor Custo-Benefício
        </span>
        <div class="flex items-start justify-between">
          <div>
            <h2 class="text-lg font-semibold">{{ p.name }}</h2>
            <p class="flex items-center gap-1 text-xs text-slate-500"><Clock class="h-3 w-3" /> {{ p.prep_time_minutes }} min · custo {{ brl(p.cost_unit) }}</p>
          </div>
          <div class="flex gap-1">
            <button class="rounded p-1.5 text-slate-500 hover:bg-slate-100" aria-label="Editar" @click="startEdit(p)"><Pencil class="h-4 w-4" /></button>
            <button class="rounded p-1.5 text-red-500 hover:bg-red-50" aria-label="Excluir" @click="toDelete = p"><Trash2 class="h-4 w-4" /></button>
          </div>
        </div>

        <table class="mt-3 w-full text-sm">
          <thead class="text-xs text-slate-400">
            <tr><th class="text-left font-normal"></th><th class="text-right font-normal">Preço</th><th class="text-right font-normal">Lucro</th><th class="text-right font-normal">Margem</th><th class="text-right font-normal">R$/hora</th></tr>
          </thead>
          <tbody>
            <tr v-for="[label, price, m] in [['Cheio', p.price_full, p.full], ['Promo', p.price_promo, p.promo]]" :key="label" class="border-t">
              <td class="py-1.5 text-slate-500">{{ label }}</td>
              <template v-if="m">
                <td class="text-right">{{ brl(price) }}</td>
                <td class="text-right font-medium" :class="tone(m.profit)">{{ brl(m.profit) }}</td>
                <td class="text-right" :class="tone(m.margin)">{{ pct(m.margin) }}</td>
                <td class="text-right">{{ m.perHour == null ? '—' : brl(m.perHour) }}</td>
              </template>
              <td v-else colspan="4" class="text-right text-slate-400">sem promoção</td>
            </tr>
          </tbody>
        </table>
      </article>
    </div>
    </template>

    <!-- Modal -->
    <div v-if="open" class="fixed inset-0 z-20 flex items-end justify-center bg-black/40 md:items-center" @click.self="open = false">
      <form class="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white p-5 md:max-w-lg md:rounded-2xl" @submit.prevent="save">
        <div class="mb-4 flex items-center justify-between">
          <h2 class="text-lg font-semibold">{{ form.id ? 'Editar sabor' : 'Novo sabor' }}</h2>
          <button type="button" aria-label="Fechar" @click="open = false"><X class="h-5 w-5" /></button>
        </div>

        <label class="block text-sm">Nome do sabor
          <input v-model="form.name" required placeholder="Ex: Morango" :class="input" />
        </label>

        <div class="mt-4 space-y-3 text-sm">
          <!-- Ingredientes base -->
          <div class="rounded-xl bg-slate-50 p-3">
            <label class="flex items-center justify-between gap-2">
              <span class="flex items-center gap-2"><input v-model="form.useBase" type="checkbox" class="h-4 w-4" /> Ingredientes base (padrão)</span>
              <strong>{{ form.useBase ? brl(form.baseCost) : '—' }}</strong>
            </label>
            <p class="mt-1 text-xs text-slate-500">Leite condensado, creme de leite, leite e Tang, por copo.</p>
            <p v-if="form.useBase && !recipe.costPerCup" class="mt-1 text-xs text-amber-600">Defina os preços na aba "Insumos & Calculadora".</p>
            <button v-if="form.useBase && round(num(form.baseCost), 2) !== round(recipe.costPerCup, 2)" type="button" class="mt-1 text-xs text-brand-600 underline" @click="form.baseCost = recipe.costPerCup">
              Atualizar para o valor atual ({{ brl(recipe.costPerCup) }})
            </button>
          </div>

          <!-- Fruta -->
          <div>
            <span>Custo da fruta</span>
            <div class="mt-1 flex gap-2">
              <input v-model="form.fruitCost" type="number" step="0.01" min="0" placeholder="R$" :class="input" />
              <select v-model="form.fruitMode" class="shrink-0 rounded-lg border border-slate-300 px-2 text-sm">
                <option value="cup">por copo</option>
                <option value="batch">por receita ({{ recipe.recipe.yieldCups }} copos)</option>
              </select>
            </div>
          </div>

          <!-- Extras -->
          <div v-if="form.extras.length">
            <div v-for="(ing, i) in form.extras" :key="i" class="mb-2 flex gap-2">
              <input v-model="ing.name" placeholder="Custo extra (ex: copo)" :class="input" />
              <input v-model="ing.cost" type="number" step="0.01" min="0" placeholder="R$" class="w-24 shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              <button type="button" class="text-red-500" aria-label="Remover" @click="form.extras.splice(i, 1)"><Trash2 class="h-4 w-4" /></button>
            </div>
          </div>
          <button type="button" class="flex items-center gap-1 text-brand-600" @click="form.extras.push({ name: '', cost: '' })"><Plus class="h-4 w-4" /> Adicionar custo extra</button>

          <div class="flex items-center justify-between rounded-xl bg-brand-50 px-3 py-2">
            <span>Custo total por copo</span>
            <strong class="text-brand-700">{{ brl(formCost) }}</strong>
          </div>
        </div>

        <div class="mt-4 grid grid-cols-3 gap-3 text-sm">
          <label>Preparo (min)<input v-model="form.prep" type="number" min="1" required :class="input" /></label>
          <label>Preço cheio<input v-model="form.full" type="number" step="0.01" min="0" required :class="input" /></label>
          <label>Preço promo<input v-model="form.promo" type="number" step="0.01" min="0" :class="input" /></label>
        </div>

        <button :disabled="saving" class="mt-5 w-full rounded-lg bg-brand-600 py-2.5 font-medium text-white hover:bg-brand-700 disabled:opacity-50">
          {{ saving ? 'Salvando...' : 'Salvar' }}
        </button>
      </form>
    </div>
    <ConfirmModal
      v-if="toDelete" title="Excluir sabor?" confirm-label="Sim, excluir"
      :message="`Tem certeza que deseja remover '${toDelete.name}' do cardápio? Essa ação não poderá ser desfeita.`"
      @confirm="confirmDelete" @cancel="toDelete = null"
    />
  </section>
</template>