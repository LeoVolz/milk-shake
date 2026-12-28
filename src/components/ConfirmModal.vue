<script setup>
import { TriangleAlert } from 'lucide-vue-next'

defineProps({
  title: String,
  message: String,
  confirmLabel: { type: String, default: 'Confirmar' },
  busy: Boolean,
})
defineEmits(['confirm', 'cancel'])
</script>

<template>
  <div class="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 md:items-center" @click.self="$emit('cancel')" @keydown.esc="$emit('cancel')">
    <div class="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" role="alertdialog" aria-modal="true">
      <div class="flex items-start gap-3">
        <span class="rounded-full bg-red-100 p-2 text-red-600"><TriangleAlert class="h-5 w-5" /></span>
        <div>
          <h2 class="font-semibold">{{ title }}</h2>
          <p class="mt-1 text-sm text-slate-500">{{ message }}</p>
        </div>
      </div>
      <div class="mt-5 flex gap-3">
        <button class="flex-1 rounded-xl border py-3 text-sm font-medium text-slate-600" @click="$emit('cancel')">Cancelar</button>
        <button :disabled="busy" class="flex-1 rounded-xl bg-red-600 py-3 text-sm font-medium text-white disabled:opacity-50" @click="$emit('confirm')">{{ confirmLabel }}</button>
      </div>
    </div>
  </div>
</template>
