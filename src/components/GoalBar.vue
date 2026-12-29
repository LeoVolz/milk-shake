<script setup>
import { computed, nextTick, ref } from 'vue'
import { Pencil } from 'lucide-vue-next'
import { brl } from '../lib/calc'

// Barra de meta com valor editável ao clicar (v-model = meta)
const props = defineProps({ title: String, done: { type: Number, default: 0 }, money: Boolean })
const target = defineModel({ type: Number, required: true })

const editing = ref(false)
const draft = ref('')
const input = ref(null)

const fmt = (v) => (props.money ? brl(v) : `${v} ${v === 1 ? 'copo' : 'copos'}`)
const progress = computed(() => (target.value > 0 ? Math.min(100, (props.done / target.value) * 100) : 0))
const hit = computed(() => progress.value >= 100)

async function edit() {
  draft.value = target.value
  editing.value = true
  await nextTick()
  input.value?.focus(); input.value?.select()
}
function commit() {
  const n = Number(draft.value)
  if (n > 0) target.value = n
  editing.value = false
}
</script>

<template>
  <div class="rounded-xl bg-slate-50 p-3">
    <div class="flex items-center justify-between text-sm">
      <span class="font-medium">{{ title }}</span>
      <span class="text-xs font-semibold" :class="hit ? 'text-emerald-600' : 'text-slate-500'">{{ hit ? 'Meta batida! 🎉' : Math.round(progress) + '%' }}</span>
    </div>
    <div class="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-200">
      <div class="h-full rounded-full transition-all" :class="hit ? 'bg-emerald-500' : 'bg-brand-500'" :style="{ width: progress + '%' }" />
    </div>
    <div class="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
      <span>{{ fmt(done) }} de</span>
      <input v-if="editing" ref="input" v-model="draft" type="number" min="1" step="any" class="w-24 rounded border px-1.5 py-0.5 text-xs" aria-label="Valor da meta" @blur="commit" @keyup.enter="commit" @keyup.esc="editing = false" />
      <button v-else type="button" class="flex items-center gap-1 rounded px-1 font-medium text-slate-700 hover:bg-slate-200" aria-label="Editar meta" @click="edit">
        {{ fmt(target) }} <Pencil class="h-3 w-3 text-slate-400" />
      </button>
    </div>
  </div>
</template>
