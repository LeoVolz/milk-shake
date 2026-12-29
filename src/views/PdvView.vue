<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { Minus, Plus, CloudSun, Banknote, QrCode, CreditCard, IceCreamCone, Check } from 'lucide-vue-next'
import CurrencyInput from '../components/CurrencyInput.vue'
import SalesList from '../components/SalesList.vue'
import OldSaleModal from '../components/OldSaleModal.vue'
import { useProductsStore } from '../stores/products'
import { useSalesStore } from '../stores/sales'
import { getWeather } from '../lib/weather'
import { brl, flavorColor } from '../lib/calc'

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

const productId = ref(null)
const saleType = ref('full')
const price = ref(0)
const qty = ref(1)
const payment = ref('pix')
const received = ref('')
const busy = ref(false)

const product = computed(() => products.items.find((p) => p.id === productId.value))
const defaultPrice = () => (saleType.value === 'promo' ? product.value?.price_promo : product.value?.price_full) ?? 0
// Preço exibido no card conforme o modo selecionado (cheio ou promoção)
const cardPrice = (p) => {
  const v = saleType.value === 'promo' ? p.price_promo : p.price_full
  return v == null ? 'Sem promoção' : brl(v)
}
const total = computed(() => (Number(price.value) || 0) * qty.value)
const change = computed(() => (received.value === '' ? null : received.value - total.value))

watch([productId, saleType], () => { price.value = defaultPrice() })
watch(() => products.items, (list) => {
  if (!product.value && list.length) productId.value = list[0].id
}, { immediate: true })

function pickType(t) { if (t === 'full' || product.value?.price_promo != null) saleType.value = t }

// Toast com "Desfazer" por 5 segundos
const toast = ref(null)
let timer
function showToast(text, saleId) {
  clearTimeout(timer)
  toast.value = { text, saleId }
  timer = setTimeout(() => (toast.value = null), 5000)
}
async function undo() {
  const id = toast.value.saleId
  clearTimeout(timer)
  toast.value = null
  await sales.remove(id).catch(() => {})
}

async function register() {
  const p = product.value
  if (!p) return
  busy.value = true
  try {
    const sale = await sales.create({
      product_id: p.id, product_name: p.name, quantity: qty.value, sale_type: saleType.value,
      unit_price: Number(price.value) || 0, unit_cost: p.cost_unit, payment_method: payment.value,
      temperature_c: weather.value?.temperature_c ?? null, weather_condition: weather.value?.weather_condition ?? null,
    })
    showToast(`Venda registrada! +${brl(total.value)}`, sale.id)
    qty.value = 1
    received.value = ''
    price.value = defaultPrice()
  } catch { /* erro exibido via sales.error */ }
  busy.value = false
}

const oldOpen = ref(false)
const onOldSaved = (s) => showToast(`Venda de ${new Date(s.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} lançada`, s.id)

const dayTotal = computed(() => sales.items.reduce((s, v) => s + v.unit_price * v.quantity, 0))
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
      <div class="grid grid-cols-2 gap-3">
        <button
          v-for="(p, i) in products.items" :key="p.id" type="button"
          class="relative flex items-center gap-3 rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:shadow-md active:scale-[.98]"
          :class="p.id === productId ? 'border-2 shadow-md' : 'border-slate-200 hover:border-slate-300'"
          :style="p.id === productId ? { borderColor: flavorColor(p.name, i), backgroundColor: flavorColor(p.name, i) + '1A' } : null"
          @click="productId = p.id"
        >
          <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full" :style="{ backgroundColor: flavorColor(p.name, i) + '2E', color: flavorColor(p.name, i) }">
            <IceCreamCone class="h-6 w-6" />
          </span>
          <span class="min-w-0">
            <span class="block truncate text-base font-semibold text-slate-800">{{ p.name }}</span>
            <span class="block text-xs text-slate-500">{{ cardPrice(p) }}</span>
          </span>
          <span v-if="p.id === productId" class="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full text-white" :style="{ backgroundColor: flavorColor(p.name, i) }">
            <Check class="h-3.5 w-3.5" stroke-width="3" />
          </span>
        </button>
      </div>

      <div class="flex gap-3">
        <button :class="seg(saleType === 'full')" @click="pickType('full')">Preço Cheio</button>
        <button :class="seg(saleType === 'promo')" :disabled="product?.price_promo == null" class="disabled:opacity-40" @click="pickType('promo')">Promoção</button>
      </div>

      <div class="flex items-end gap-4">
        <label class="flex-1 text-sm text-slate-500">Valor unitário
          <CurrencyInput v-model="price" class="mt-1 w-full rounded-xl border-2 border-slate-200 px-3 py-3 text-xl font-semibold text-slate-800" />
        </label>
        <div class="text-sm text-slate-500">Quantidade
          <div class="mt-1 flex items-center gap-2">
            <button class="rounded-xl bg-slate-200 p-3.5" aria-label="Menos" @click="qty = Math.max(1, qty - 1)"><Minus class="h-5 w-5" /></button>
            <span class="w-8 text-center text-2xl font-bold text-slate-800">{{ qty }}</span>
            <button class="rounded-xl bg-slate-200 p-3.5" aria-label="Mais" @click="qty++"><Plus class="h-5 w-5" /></button>
          </div>
        </div>
      </div>

      <div class="flex gap-3">
        <button v-for="m in payments" :key="m.id" :class="seg(payment === m.id)" class="flex items-center justify-center gap-2" @click="payment = m.id">
          <component :is="m.icon" class="h-5 w-5" /> {{ m.label }}
        </button>
      </div>

      <!-- Troco -->
      <div v-if="payment === 'dinheiro'" class="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
        <div class="flex items-center gap-2">
          <label class="flex-1 text-sm text-slate-600">Valor recebido (opcional)
            <CurrencyInput v-model="received" class="mt-1 w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-lg font-semibold" />
          </label>
        </div>
        <div class="flex gap-2">
          <button v-for="v in [20, 50, 100]" :key="v" class="flex-1 rounded-lg bg-white py-2 text-sm font-medium text-emerald-700 shadow-sm" @click="received = v">R$ {{ v }}</button>
        </div>
        <p v-if="change !== null" class="text-center font-semibold" :class="change < 0 ? 'text-red-600' : 'text-emerald-700'">
          {{ change < 0 ? `Faltam ${brl(-change)}` : `Troco: ${brl(change)}` }}
        </p>
      </div>

      <button :disabled="busy" class="w-full rounded-2xl bg-emerald-600 py-5 text-xl font-bold text-white shadow hover:bg-emerald-700 active:scale-[.99] disabled:opacity-50" @click="register">
        {{ busy ? 'Salvando...' : `Registrar Venda · ${brl(total)}` }}
      </button>
    </template>

    <div>
      <div class="mb-2 flex items-center justify-between gap-2">
        <h2 class="font-semibold">Vendas de hoje</h2>
        <span class="text-sm text-slate-500">{{ sales.items.length }} · {{ brl(dayTotal) }}</span>
      </div>
      <button class="mb-2 w-full rounded-xl border border-dashed py-2 text-sm font-medium text-brand-600 hover:bg-brand-50" @click="oldOpen = true">+ Lançar venda antiga</button>
      <SalesList :sales="sales.items" />
    </div>
    <OldSaleModal v-if="oldOpen" @close="oldOpen = false" @saved="onOldSaved" />

    <!-- Toast -->
    <Transition enter-active-class="transition duration-200" enter-from-class="translate-y-2 opacity-0" leave-active-class="transition duration-150" leave-to-class="opacity-0">
      <div v-if="toast" class="fixed bottom-24 left-1/2 z-30 flex -translate-x-1/2 items-center gap-4 rounded-full bg-slate-900 py-2 pl-5 pr-2 text-sm text-white shadow-lg md:bottom-8">
        <span>{{ toast.text }}</span>
        <button class="rounded-full bg-white/15 px-3 py-1.5 font-medium" @click="undo">Desfazer</button>
      </div>
    </Transition>
  </section>
</template>
