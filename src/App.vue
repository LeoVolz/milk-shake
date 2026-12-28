<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { RouterLink, RouterView } from 'vue-router'
import { LayoutDashboard, IceCreamCone, ShoppingCart, BarChart3 } from 'lucide-vue-next'
import { routes } from './router'
import { supabase } from './lib/supabase'

const icons = { LayoutDashboard, IceCreamCone, ShoppingCart, BarChart3 }

// Status real: testa a conexão com o Supabase
const status = ref('checking')
const statusUi = {
  checking: { dot: 'bg-slate-300', text: 'Verificando...' },
  online: { dot: 'bg-emerald-500', text: 'Online · Supabase' },
  error: { dot: 'bg-amber-500', text: 'Supabase indisponível' },
  offline: { dot: 'bg-red-500', text: 'Sem internet' },
}
async function ping() {
  if (!navigator.onLine) return (status.value = 'offline')
  const { error } = await supabase.from('products').select('id', { head: true }).limit(1)
  status.value = error ? 'error' : 'online'
}
let timer
onMounted(() => {
  ping()
  timer = setInterval(ping, 60000)
  addEventListener('online', ping); addEventListener('offline', ping)
})
onUnmounted(() => { clearInterval(timer); removeEventListener('online', ping); removeEventListener('offline', ping) })
</script>

<template>
  <div class="min-h-screen bg-slate-50 text-slate-800 md:flex">
    <!-- Sidebar (desktop) -->
    <aside class="hidden md:flex md:w-60 md:flex-col md:fixed md:inset-y-0 border-r bg-white">
      <div class="px-6 py-5 text-xl font-bold text-brand-600">🥤 Milk Shake</div>
      <nav class="flex flex-col gap-1 px-3">
        <RouterLink
          v-for="r in routes" :key="r.name" :to="r.path"
          class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
          active-class="!bg-brand-50 !text-brand-700"
        >
          <component :is="icons[r.meta.icon]" class="h-5 w-5" /> {{ r.meta.label }}
        </RouterLink>
      </nav>
      <div class="mt-auto flex items-center gap-2 border-t px-6 py-4 text-xs text-slate-500">
        <span class="h-2 w-2 rounded-full" :class="statusUi[status].dot" /> {{ statusUi[status].text }}
      </div>
    </aside>

    <main class="flex-1 p-4 pb-28 md:ml-60 md:p-8 md:pb-8">
      <RouterView />
    </main>

    <!-- Bottom Tab Bar (celular) -->
    <nav class="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_10px_rgba(0,0,0,.05)] md:hidden">
      <RouterLink
        v-for="r in routes" :key="r.name" :to="r.path"
        class="flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-slate-500 active:bg-slate-50"
        active-class="!text-brand-600"
      >
        <component :is="icons[r.meta.icon]" class="h-6 w-6" /> {{ r.meta.label }}
      </RouterLink>
    </nav>
  </div>
</template>
