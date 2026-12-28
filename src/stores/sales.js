import { ref } from 'vue'
import { defineStore } from 'pinia'
import { supabase } from '../lib/supabase'

export const useSalesStore = defineStore('sales', () => {
  const items = ref([]) // vendas de hoje, mais recentes primeiro
  const history = ref([]) // todo o histórico
  const loading = ref(false)
  const error = ref(null)
  let historyLoaded = false

  async function run(fn) {
    error.value = null
    const res = await fn()
    if (res.error) { error.value = res.error.message; throw res.error }
    return res.data
  }

  async function fetchToday() {
    loading.value = true
    const start = new Date(); start.setHours(0, 0, 0, 0)
    const { data, error: e } = await supabase.from('sales').select('*')
      .gte('created_at', start.toISOString()).order('created_at', { ascending: false })
    if (e) error.value = e.message
    else items.value = data
    loading.value = false
  }

  // Busca em páginas de 1000 (limite padrão do Supabase)
  async function fetchAll() {
    historyLoaded = true
    const all = []
    for (let from = 0; ; from += 1000) {
      const { data, error: e } = await supabase.from('sales').select('*').order('created_at', { ascending: false }).range(from, from + 999)
      if (e) { error.value = e.message; return }
      all.push(...data)
      if (data.length < 1000) break
    }
    history.value = all
  }

  const refresh = () => Promise.all([fetchToday(), historyLoaded && fetchAll()])

  // Retorna a venda criada (usada pelo "Desfazer")
  async function create(s) {
    const row = await run(() => supabase.from('sales').insert(s).select().single())
    await refresh()
    return row
  }
  const update = async (id, s) => { await run(() => supabase.from('sales').update(s).eq('id', id)); await refresh() }
  const remove = async (id) => { await run(() => supabase.from('sales').delete().eq('id', id)); await refresh() }

  let channel
  function subscribe() {
    if (channel) return
    channel = supabase.channel('sales-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sales' }, refresh)
      .subscribe()
  }

  return { items, history, loading, error, fetchToday, fetchAll, create, update, remove, subscribe }
})
