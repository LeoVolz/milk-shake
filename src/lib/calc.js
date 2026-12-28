export const brl = (v) => Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const sumCost = (items) => items.reduce((s, i) => s + (Number(i.cost) || 0), 0)

// Métricas de um preço: lucro, margem % e lucro por hora trabalhada
export function metrics(price, cost, prepMin) {
  if (price == null || price === '') return null
  const profit = Number(price) - Number(cost)
  return {
    profit,
    margin: price > 0 ? (profit / price) * 100 : 0,
    perHour: prepMin > 0 ? (profit * 60) / prepMin : null,
  }
}

// ---------- Análises de vendas ----------
export const revenue = (s) => s.unit_price * s.quantity
export const cost = (s) => s.unit_cost * s.quantity

export const PERIODS = [
  { id: 'today', label: 'Hoje', days: 0 },
  { id: '7', label: '7 dias', days: 6 },
  { id: '30', label: '30 dias', days: 29 },
  { id: 'all', label: 'Tudo', days: null },
]

export function filterPeriod(sales, periodId) {
  const days = PERIODS.find((p) => p.id === periodId)?.days
  if (days == null) return sales
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - days)
  return sales.filter((s) => new Date(s.created_at) >= start)
}

export function totals(sales) {
  const t = sales.reduce((a, s) => {
    a.revenue += revenue(s); a.cost += cost(s); a.profit += Number(s.profit); a.cups += s.quantity
    return a
  }, { revenue: 0, cost: 0, profit: 0, cups: 0 })
  t.margin = t.revenue ? (t.profit / t.revenue) * 100 : 0
  t.ticket = sales.length ? t.revenue / sales.length : 0 // por venda registrada
  return t
}

export function groupBy(sales, keyFn) {
  const map = new Map()
  for (const s of sales) {
    const k = keyFn(s)
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(s)
  }
  return map
}

// Comparativo por sabor, ordenado por lucro
export function byProduct(sales) {
  return [...groupBy(sales, (s) => s.product_name)].map(([name, list]) => {
    const promoCups = list.filter((s) => s.sale_type === 'promo').reduce((n, s) => n + s.quantity, 0)
    const t = totals(list)
    return { name, ...t, promoPct: t.cups ? (promoCups / t.cups) * 100 : 0 }
  }).sort((a, b) => b.profit - a.profit)
}

export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

const top = (entries) => entries.sort((a, b) => b[1] - a[1])[0]

export function insights(sales) {
  if (!sales.length) return null
  const sum = (keyFn, valFn) => {
    const m = new Map()
    for (const s of sales) m.set(keyFn(s), (m.get(keyFn(s)) ?? 0) + valFn(s))
    return [...m]
  }
  const day = top(sum((s) => new Date(s.created_at).getDay(), revenue))
  const hour = top(sum((s) => new Date(s.created_at).getHours(), (s) => s.quantity))
  const flavor = top(sum((s) => s.product_name, (s) => s.quantity))
  return { day: WEEKDAYS[day[0]], hour: `${String(hour[0]).padStart(2, '0')}h`, flavor: flavor[0], flavorCups: flavor[1] }
}

export function demand(temp) {
  if (temp == null) return null
  if (temp > 25) return { text: 'Dia quente: boa chance de alta procura', color: 'bg-red-100 text-red-700' }
  if (temp >= 18) return { text: 'Temperatura agradável: procura moderada', color: 'bg-amber-100 text-amber-700' }
  return { text: 'Dia ameno: procura tende a ser menor', color: 'bg-sky-100 text-sky-700' }
}

// ---------- Pagamento ----------
export const PAYMENT_META = {
  pix: { label: 'Pix', badge: 'bg-teal-100 text-teal-700' },
  dinheiro: { label: 'Dinheiro', badge: 'bg-emerald-100 text-emerald-700' },
  cartao: { label: 'Cartão', badge: 'bg-indigo-100 text-indigo-700' },
}

export function byPayment(sales) {
  const out = Object.fromEntries(Object.keys(PAYMENT_META).map((k) => [k, { total: 0, count: 0 }]))
  for (const s of sales) {
    const o = out[s.payment_method]
    if (o) { o.total += revenue(s); o.count += 1 }
  }
  return out
}

// ---------- Cores por sabor ----------
const FLAVOR_COLORS = [
  [/morango/i, '#ec4899'], [/maracuj/i, '#f59e0b'], [/chocolate|cacau/i, '#92400e'], [/lim[aã]o/i, '#84cc16'],
  [/uva/i, '#8b5cf6'], [/coco/i, '#94a3b8'], [/baunilha/i, '#fcd34d'], [/ovomaltine|doce de leite/i, '#b45309'],
  [/menta/i, '#14b8a6'], [/abacaxi/i, '#eab308'], [/banana/i, '#facc15'], [/manga/i, '#fb923c'],
]
const PALETTE = ['#ec4899', '#f59e0b', '#8b5cf6', '#14b8a6', '#3b82f6', '#84cc16', '#ef4444', '#06b6d4']
export const flavorColor = (name, i = 0) => FLAVOR_COLORS.find(([re]) => re.test(name))?.[1] ?? PALETTE[i % PALETTE.length]

// ---------- Exportações ----------
const fmtDate = (d) => d.toLocaleDateString('pt-BR')

export function periodRange(periodId, sales) {
  const end = new Date()
  const days = PERIODS.find((p) => p.id === periodId)?.days
  if (days === 0) return fmtDate(end)
  let start
  if (days == null) {
    if (!sales.length) return fmtDate(end)
    start = new Date(Math.min(...sales.map((s) => new Date(s.created_at))))
  } else {
    start = new Date(); start.setDate(start.getDate() - days)
  }
  return `${fmtDate(start)} a ${fmtDate(end)}`
}

export function summaryText(sales, periodId) {
  const t = totals(sales)
  const pay = byPayment(sales)
  return [
    '🥤 *Milk Shake - Fechamento*',
    `📅 ${periodRange(periodId, sales)}`,
    '',
    `🥛 Copos vendidos: ${t.cups}`,
    `💰 Faturamento: ${brl(t.revenue)}`,
    `🧾 Custo: ${brl(t.cost)}`,
    `📈 Lucro líquido: ${brl(t.profit)}`,
    '',
    '*Recebido por forma de pagamento*',
    ...Object.entries(PAYMENT_META).map(([k, m]) => `${m.label}: ${brl(pay[k].total)}`),
  ].join('\n')
}

export function toCsv(sales) {
  const cols = ['created_at', 'product_name', 'quantity', 'sale_type', 'unit_price', 'unit_cost', 'profit', 'payment_method', 'temperature_c', 'weather_condition']
  const cell = (v) => {
    v = v == null ? '' : typeof v === 'number' ? String(v).replace('.', ',') : String(v)
    return /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
  }
  return '\uFEFF' + [cols.join(';'), ...sales.map((s) => cols.map((c) => cell(s[c])).join(';'))].join('\r\n')
}
