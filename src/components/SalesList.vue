<script setup>
import { onMounted, ref } from 'vue'
import { Pencil, Trash2 } from 'lucide-vue-next'
import ConfirmModal from './ConfirmModal.vue'
import SaleEditModal from './SaleEditModal.vue'
import { useProductsStore } from '../stores/products'
import { useSalesStore } from '../stores/sales'
import { PAYMENT_META, brl } from '../lib/calc'

defineProps({ sales: Array })
const products = useProductsStore()
const store = useSalesStore()
onMounted(() => { if (!products.items.length) products.fetchAll() })

const editing = ref(null)
const toDelete = ref(null)
const busy = ref(false)

async function confirmDelete() {
  busy.value = true
  await store.remove(toDelete.value.id).catch(() => {})
  busy.value = false
  toDelete.value = null
}

const summary = (s) => `Remover venda de ${s.quantity}x ${s.product_name} (${brl(s.unit_price * s.quantity)} - ${PAYMENT_META[s.payment_method]?.label ?? 'sem pagamento'})?`
const when = (d) => {
  const date = new Date(d)
  const time = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === new Date().toDateString() ? time : `${date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} ${time}`
}
</script>

<template>
  <p v-if="!sales.length" class="py-4 text-center text-sm text-slate-400">Nenhuma venda.</p>
  <ul v-else class="divide-y rounded-xl border bg-white">
    <li v-for="s in sales" :key="s.id" class="flex items-center gap-2 px-3 py-2.5 text-sm">
      <span class="w-12 shrink-0 text-xs text-slate-400">{{ when(s.created_at) }}</span>
      <div class="min-w-0 flex-1">
        <div class="truncate font-medium">
          {{ s.quantity }}× {{ s.product_name }}
          <span v-if="s.sale_type === 'promo'" class="ml-1 rounded bg-brand-50 px-1.5 text-xs text-brand-700">promo</span>
        </div>
        <div class="flex items-center gap-2 text-xs text-slate-500">
          <span v-if="PAYMENT_META[s.payment_method]" class="rounded-full px-2 py-0.5 font-medium" :class="PAYMENT_META[s.payment_method].badge">{{ PAYMENT_META[s.payment_method].label }}</span>
          lucro {{ brl(s.profit) }}
        </div>
      </div>
      <span class="font-semibold">{{ brl(s.unit_price * s.quantity) }}</span>
      <button class="p-2 text-slate-500" aria-label="Editar" @click="editing = s"><Pencil class="h-4 w-4" /></button>
      <button class="p-2 text-red-500" aria-label="Excluir" @click="toDelete = s"><Trash2 class="h-4 w-4" /></button>
    </li>
  </ul>

  <SaleEditModal v-if="editing" :sale="editing" @close="editing = null" />
  <ConfirmModal v-if="toDelete" title="Remover venda?" :message="summary(toDelete)" confirm-label="Sim, remover" :busy="busy" @confirm="confirmDelete" @cancel="toDelete = null" />
</template>
