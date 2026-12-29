<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { X } from 'lucide-vue-next'
import CurrencyInput from './CurrencyInput.vue'
import { useProductsStore } from '../stores/products'
import { useSalesStore } from '../stores/sales'
import { PAYMENT_META, brl } from '../lib/calc'

const emit = defineEmits(['close', 'saved'])
const products = useProductsStore()
const sales = useSalesStore()

// Valor de <input type="datetime-local"> no horário local
const toLocalInput = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const nowInput = toLocalInput(new Date())

const f = reactive({ when: nowInput, product_id: '', sale_type: 'full', unit_price: '', quantity: 1, payment_method: 'pix' })
const saving = ref(false)

onMounted(() => { if (!products.items.length) products.fetchAll() })

const product = computed(() => products.items.find((p) => p.id === f.product_id))
const hasPromo = computed(() => product.value?.price_promo != null)
const profit = computed(() => ((Number(f.unit_price) || 0) - (product.value?.cost_unit ?? 0)) * (Number(f.quantity) || 0))

function reprice() {
  const p = product.value
  if (!p) return
  if (f.sale_type === 'promo' && p.price_promo == null) f.sale_type = 'full'
  f.unit_price = f.sale_type === 'promo' ? p.price_promo : p.price_full
}
const setType = (t) => { f.sale_type = t; reprice() }

// Pré-seleciona o primeiro sabor quando a lista carregar
watch(() => products.items, (list) => {
  if (!product.value && list.length) { f.product_id = list[0].id; reprice() }
}, { immediate: true })

const future = computed(() => new Date(f.when) > new Date())
const valid = computed(() => product.value && f.when && !future.value && Number(f.unit_price) >= 0 && f.unit_price !== '')

async function save() {
  const p = product.value
  saving.value = true
  try {
    const sale = await sales.create({
      product_id: p.id, product_name: p.name, quantity: Math.max(1, Number(f.quantity) || 1), sale_type: f.sale_type,
      unit_price: Number(f.unit_price) || 0, unit_cost: p.cost_unit, payment_method: f.payment_method,
      created_at: new Date(f.when).toISOString(),
    })
    emit('saved', sale)
    emit('close')
  } catch { /* erro exibido via sales.error */ }
  saving.value = false
}

const field = 'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm'
const seg = (on) => ['flex-1 rounded-lg border-2 py-2.5 text-sm font-medium', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 text-slate-600']
</script>

<template>
  <div class="fixed inset-0 z-30 flex items-end justify-center bg-black/40 md:items-center" @click.self="emit('close')">
    <form class="max-h-[92vh] w-full space-y-3 overflow-y-auto rounded-t-2xl bg-white p-5 md:max-w-md md:rounded-2xl" @submit.prevent="save">
      <div class="flex items-center justify-between">
        <h2 class="text-lg font-semibold">Lançar venda antiga</h2>
        <button type="button" aria-label="Fechar" @click="emit('close')"><X class="h-5 w-5" /></button>
      </div>

      <label class="block text-sm">Data e hora da venda
        <input v-model="f.when" type="datetime-local" :max="nowInput" required :class="field" />
        <span v-if="future" class="text-xs text-red-600">A data não pode ser no futuro.</span>
      </label>

      <label class="block text-sm">Sabor
        <select v-model="f.product_id" required :class="field" @change="reprice">
          <option v-for="p in products.items" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
      </label>

      <div class="flex gap-2">
        <button type="button" :class="seg(f.sale_type === 'full')" @click="setType('full')">Preço Cheio</button>
        <button type="button" :disabled="!hasPromo" :class="seg(f.sale_type === 'promo')" class="disabled:opacity-40" @click="setType('promo')">Promoção</button>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <label class="block text-sm">Valor unitário<CurrencyInput v-model="f.unit_price" :class="field" /></label>
        <label class="block text-sm">Quantidade<input v-model="f.quantity" type="number" min="1" required :class="field" /></label>
      </div>

      <div class="text-sm">Pagamento
        <div class="mt-1 flex gap-2">
          <button v-for="(m, k) in PAYMENT_META" :key="k" type="button" :class="seg(f.payment_method === k)" @click="f.payment_method = k">{{ m.label }}</button>
        </div>
      </div>

      <p class="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
        Total {{ brl((Number(f.unit_price) || 0) * (Number(f.quantity) || 0)) }} · Lucro
        <strong :class="profit < 0 ? 'text-red-600' : 'text-emerald-600'">{{ brl(profit) }}</strong>
      </p>
      <p v-if="sales.error" class="text-sm text-red-600">{{ sales.error }}</p>

      <button :disabled="saving || !valid" class="w-full rounded-xl bg-brand-600 py-3 font-medium text-white disabled:opacity-50">{{ saving ? 'Salvando...' : 'Lançar venda' }}</button>
    </form>
  </div>
</template>
