// Fluxo estimado de pessoas na rua + calendário (feriados e férias)

// Domingo de Páscoa (algoritmo gregoriano anônimo)
function easter(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day)
}

const key = (d) => `${d.getMonth() + 1}-${d.getDate()}`
const shift = (d, days) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)

// Feriados nacionais (inclui Carnaval, Sexta Santa e Corpus Christi, que param a cidade)
export function isHoliday(date) {
  const y = date.getFullYear(), e = easter(y)
  const fixed = ['1-1', '4-21', '5-1', '9-7', '10-12', '11-2', '11-15', '11-20', '12-25']
  const movable = [shift(e, -48), shift(e, -47), shift(e, -2), shift(e, 60)].map(key)
  return [...fixed, ...movable].includes(key(date))
}

// Férias escolares comuns: janeiro, julho e a segunda quinzena de dezembro
export function isVacation(date) {
  const m = date.getMonth()
  return m === 0 || m === 6 || (m === 11 && date.getDate() >= 15)
}

// special: null = automático, true/false = escolha manual no card
export function dayContext(date = new Date(), special = null) {
  const weekend = [0, 6].includes(date.getDay())
  const holiday = isHoliday(date)
  const vacation = isVacation(date)
  const auto = holiday || vacation
  const isSpecial = special ?? auto
  const tag = isSpecial ? (holiday ? 'feriado' : vacation ? 'férias' : 'feriado/férias') : weekend ? 'fim de semana' : ''
  return { weekend, holiday, vacation, auto, isSpecial, leisure: weekend || isSpecial, tag }
}

// Janelas de movimento: [início, fim, peso, rótulo] em horas decimais
const SCHOOL_DAY = [
  [11.5, 12.5, 14, 'Saída de colégio'],
  [12, 13.5, 22, 'Almoço'],
  [17, 18.5, 14, 'Saída de colégio'],
  [17.5, 19.5, 24, 'Saída de trabalho'],
]
const LEISURE = [
  [14, 20, 24, 'Lazer na rua'],
  [20, 22, 12, 'Lazer à noite'],
  [10, 14, 6, ''],
]

// Fluxo estimado (0 a 30) para o horário [hour, hour + 1)
export function footTraffic(hour, ctx) {
  const windows = ctx.leisure ? LEISURE : SCHOOL_DAY
  const hits = windows
    .map(([from, to, weight, label]) => ({ label, value: weight * Math.max(0, Math.min(hour + 1, to) - Math.max(hour, from)) }))
    .filter((w) => w.value > 0)
  const score = Math.min(30, hits.reduce((s, w) => s + w.value, 0))
  const labels = [...new Set(hits.filter((w) => w.label && w.value >= 8).sort((a, b) => b.value - a.value).map((w) => w.label))]
  return { score, labels: labels.slice(0, 2) }
}
