import { ref } from 'vue'
import { defineStore } from 'pinia'
import { supabase } from '../lib/supabase'

export const useProductsStore = defineStore('products', () => {
  const items = ref([])
  const loading = ref(false)
  const error = ref(null)

  async function run(fn) {
    error.value = null
    const { error: e } = await fn()
    if (e) { error.value = e.message; throw e }
  }

  async function fetchAll() {
    loading.value = true
    const { data, error: e } = await supabase.from('products').select('*').order('created_at')
    if (e) error.value = e.message
    else items.value = data
    loading.value = false
  }

  const create = async (p) => { await run(() => supabase.from('products').insert(p)); await fetchAll() }
  const update = async (id, p) => { await run(() => supabase.from('products').update(p).eq('id', id)); await fetchAll() }
  const remove = async (id) => { await run(() => supabase.from('products').delete().eq('id', id)); await fetchAll() }

  // Sincroniza alterações feitas em outros dispositivos
  let channel
  function subscribe() {
    if (channel) return
    channel = supabase.channel('products-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, fetchAll)
      .subscribe()
  }

  return { items, loading, error, fetchAll, create, update, remove, subscribe }
})