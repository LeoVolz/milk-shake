<script setup>
import { RouterLink, RouterView } from 'vue-router'
import { LayoutDashboard, IceCreamCone, ShoppingCart, BarChart3 } from 'lucide-vue-next'
import { routes } from './router'

const icons = { LayoutDashboard, IceCreamCone, ShoppingCart, BarChart3 }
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
    </aside>

    <main class="flex-1 p-4 pb-24 md:ml-60 md:p-8 md:pb-8">
      <RouterView />
    </main>

    <!-- Menu inferior (celular) -->
    <nav class="fixed inset-x-0 bottom-0 z-10 flex border-t bg-white md:hidden">
      <RouterLink
        v-for="r in routes" :key="r.name" :to="r.path"
        class="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] text-slate-500"
        active-class="!text-brand-600"
      >
        <component :is="icons[r.meta.icon]" class="h-6 w-6" /> {{ r.meta.label }}
      </RouterLink>
    </nav>
  </div>
</template>