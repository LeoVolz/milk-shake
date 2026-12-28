<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { Minus, Plus, Pencil, Trash2, X, CloudSun, Banknote, QrCode, CreditCard } from 'lucide-vue-next'
import { useProductsStore } from '../stores/products'
import { useSalesStore } from '../stores/sales'
import { getWeather } from '../lib/weather'
import { brl } from '../lib/calc'

const products = useProductsStore()
const sales = useSalesStore()

const weather = ref(null)
onMounted(() => {
  products.fetchAll(); products.subscribe(); sales.fetchToday(); sales.subscribe()
  getWeather().then((w) => (weather.value = w)).catch(() => {})
})

const payments = [
  { id: 'pix', label: 'Pix', icon: QrCode },
  { id: 'dinheiro', label: 'Dinheiro', icon: Banknote },
  { id: 'cartao', label: 'Cartão', icon: CreditCard },
]
const payLabel = (id) => payments.find((p) => p.id === id)?.label ?? '—'

const productId = ref(null)
const saleType = ref('full')
const price = ref(0)
const qty = ref(1)
const payment = ref('pix')
const busy = ref(false)

const product = computed(() => products.items.find((p) => p.id === productId.value))
const defaultPrice = () => (saleType.value === 'promo' ? product.value?.price_promo : product.value?.price_full) ?? 0

watch([productId, saleType], () => { price.value = defaultPrice() })
watch(() => products.items, (list) => {
  if (!product.value && list.length) productId.value = list[0].id
}, { immediate: true })

function pickType(t) { if (t === 'full' || product.value?.price_promo != null) saleType.value = t }

async function register() {
  const p = product.value
  if (!p) return
  busy.value = true
  try {
    await sales.create({
      product_id: p.id, product_name: p.name, quantity: qty.value, sale_type: saleType.value,
      unit_price: Number(price.value) || 0, unit_cost: p.cost_unit, payment_method: payment.value,
      temperature_c: weather.value?.temperature_c ?? null, weather_condition: weather.value?.weather_condition ?? null,
    })
    qty.value = 1
    price.value = defaultPrice()
  } catch { /* erro exibido via sales.error */ }
  busy.value = false
}

const total = computed(() => sales.items.reduce((s, v) => s + v.unit_price * v.quantity, 0))

// Edição de venda
const edit = reactive({ id: null, name: '', quantity: 1, unit_price: 0, payment_method: 'pix' })
const editing = ref(false)
function startEdit(s) {
  Object.assign(edit, { id: s.id, name: s.product_name, quantity: s.quantity, unit_price: s.unit_price, payment_method: s.payment_method })
  editing.value = true
}
async function saveEdit() {
  await sales.update(edit.id, { quantity: Number(edit.quantity) || 1, unit_price: Number(edit.unit_price) || 0, payment_method: edit.payment_method })
    .then(() => (editing.value = false)).catch(() => {})
}
const del = (s) => confirm(`Excluir venda de ${s.product_name}?`) && sales.remove(s.id).catch(() => {})

const hour = (d) => new Date(d).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
const field = 'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm'
const seg = (on) => ['flex-1 rounded-xl border-2 py-3 font-medium transition', on ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-600']
</script>

<template>
  <section class="mx-auto max-w-2xl space-y-5">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold">PDV Rápido</h1>
      <div class="flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs text-slate-500 shadow-sm">
        <CloudSun class="h-4 w-4" />
        <template v-if="weather">{{ Math.round(weather.temperature_c) }}°C · {{ weather.weather_condition }}</template>
        <template v-else>clima indisponível</template>
      </div>
    </div>

    <p v-if="sales.error || products.error" class="rounded-lg bg-red-50 p-3 text-sm text-red-700">{{ sales.error || products.error }}</p>
    <p v-if="!products.items.length" class="py-8 text-center text-slate-400">Cadastre sabores em Produtos para vender.</p>

    <template v-else>
      <!-- Sabores -->
      <div class="grid grid-cols-2 gap-3">
        <button v-for="p in products.items" :key="p.id" :class="seg(p.id === productId)" class="!py-5 text-lg" @click="productId = p.id">{{ p.name }}</button>
      </div>

      <!-- Tipo + preço -->
      <div class="flex gap-3">
        <button :class="seg(saleType === 'full')" @click="pickType('full')">Preço Cheio</button>
        <button :class="seg(saleType === 'promo')" :disabled="product?.price_promo == null" class="disabled:opacity-40" @click="pickType('promo')">Promoção</button>
      </div>

      <div class="flex items-center gap-4">
        <label class="flex-1 text-sm text-slate-500">Valor unitário (R$)
          <input v-model="price" type="number" step="0.01" min="0" class="mt-1 w-full rounded-xl border-2 border-slate-200 px-3 py-3 text-xl font-semibold text-slate-800" />
        </label>
        <div class="text-sm text-slate-500">Quantidade
          <div class="mt-1 flex items-center gap-3">
            <button class="rounded-xl bg-slate-200 p-3" aria-label="Menos" @click="qty = Math.max(1, qty - 1)"><Minus class="h-5 w-5" /></button>
            <span class="w-8 text-center text-2xl font-bold text-slate-800">{{ qty }}</span>
            <button class="rounded-xl bg-slate-200 p-3" aria-label="Mais" @click="qty++"><Plus class="h-5 w-5" /></button>
          </div>
        </div>
      </div>

      <!-- Pagamento -->
      <div class="flex gap-3">
        <button v-for="m in payments" :key="m.id" :class="seg(payment === m.id)" class="flex items-center justify-center gap-2" @click="payment = m.id">
          <component :is="m.icon" class="h-5 w-5" /> {{ m.label }}
        </button>
      </div>

      <button :disabled="busy" class="w-full rounded-2xl bg-emerald-600 py-5 text-xl font-bold text-white shadow hover:bg-emerald-700 active:scale-[.99] disabled:opacity-50" @click="register">
        {{ busy ? 'Salvando...' : `Registrar Venda · ${brl((Number(price) || 0) * qty)}` }}
      </button>
    </template>

    <!-- Vendas do dia -->
    <div>
      <div class="mb-2 flex items-baseline justify-between">
        <h2 class="font-semibold">Vendas de hoje</h2>
        <span class="text-sm text-slate-500">{{ sales.items.length }} · {{ brl(total) }}</span>
      </div>
      <p v-if="!sales.items.length" class="py-4 text-center text-sm text-slate-400">Nenhuma venda hoje.</p>
      <ul class="divide-y rounded-xl border bg-white">
        <li v-for="s in sales.items" :key="s.id" class="flex items-center gap-3 px-3 py-2.5 text-sm">
          <span class="w-11 text-xs text-slate-400">{{ hour(s.created_at) }}</span>
          <div class="flex-1">
            <div class="font-medium">{{ s.quantity }}× {{ s.product_name }} <span v-if="s.sale_type === 'promo'" class="ml-1 rounded bg-brand-50 px-1.5 text-xs text-brand-700">promo</span></div>
            <div class="text-xs text-slate-500">{{ payLabel(s.payment_method) }} · lucro {{ brl(s.profit) }}</div>
          </div>
          <span class="font-semibold">{{ brl(s.unit_price * s.quantity) }}</span>
          <button class="p-1.5 text-slate-500" aria-label="Editar" @click="startEdit(s)"><Pencil class="h-4 w-4" /></button>
          <button class="p-1.5 text-red-500" aria-label="Excluir" @click="del(s)"><Trash2 class="h-4 w-4" /></button>
        </li>
      </ul>
    </div>

    <!-- Modal de edição -->
    <div v-if="editing" class="fixed inset-0 z-20 flex items-end justify-center bg-black/40 md:items-center" @click.self="editing = false">
      <form class="w-full space-y-3 rounded-t-2xl bg-white p-5 md:max-w-sm md:rounded-2xl" @submit.prevent="saveEdit">
        <div class="flex items-center justify-between">
          <h2 class="font-semibold">Editar venda · {{ edit.name }}</h2>
          <button type="button" aria-label="Fechar" @click="editing = false"><X class="h-5 w-5" /></button>
        </div>
        <label class="block text-sm">Quantidade<input v-model="edit.quantity" type="number" min="1" required :class="field" /></label>
        <label class="block text-sm">Valor unitário (R$)<input v-model="edit.unit_price" type="number" step="0.01" min="0" required :class="field" /></label>
        <label class="block text-sm">Pagamento
          <select v-model="edit.payment_method" :class="field"><option v-for="m in payments" :key="m.id" :value="m.id">{{ m.label }}</option></select>
        </label>
        <button class="w-full rounded-lg bg-brand-600 py-2.5 font-medium text-white">Salvar</button>
      </form>
    </div>
  </section>
</template>