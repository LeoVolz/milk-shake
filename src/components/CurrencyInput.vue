<script setup>
import { computed, ref } from 'vue'
import { brl } from '../lib/calc'

// Mostra "R$ 20,00" quando fora de foco e o número cru ao digitar
const model = defineModel()
const focused = ref(false)
const text = ref('')
const empty = (v) => v === '' || v == null

const shown = computed(() => (focused.value ? text.value : empty(model.value) ? '' : brl(model.value)))

function onFocus(e) {
  text.value = empty(model.value) ? '' : String(model.value).replace('.', ',')
  focused.value = true
  e.target.select()
}
function onInput(e) {
  text.value = e.target.value
  const n = parseFloat(text.value.replace(/[^\d,.-]/g, '').replace(',', '.'))
  model.value = Number.isNaN(n) ? '' : n
}
</script>

<template>
  <input :value="shown" inputmode="decimal" placeholder="R$ 0,00" @focus="onFocus" @input="onInput" @blur="focused = false" />
</template>
