import { footTraffic } from './traffic'

const CURITIBA = { lat: -25.4284, lon: -49.2733 }
const BASE = 'https://api.open-meteo.com/v1/forecast'

// Códigos WMO da Open-Meteo -> português
const conditions = [
  [[0], 'Ensolarado'], [[1, 2], 'Parcialmente nublado'], [[3], 'Nublado'], [[45, 48], 'Neblina'],
  [[51, 53, 55, 56, 57], 'Garoa'], [[61, 63, 65, 66, 67, 80, 81, 82], 'Chuva'],
  [[71, 73, 75, 77, 85, 86], 'Neve'], [[95, 96, 99], 'Tempestade'],
]
export const weatherLabel = (code) => conditions.find(([codes]) => codes.includes(code))?.[1] ?? 'Indefinido'

// Chave de ícone por código (o componente mapeia para o ícone lucide)
export function weatherIcon(code) {
  if (code === 0) return 'sun'
  if (code <= 2) return 'sun-cloud'
  if (code === 3) return 'cloud'
  if (code <= 48) return 'fog'
  if (code <= 57) return 'drizzle'
  if (code <= 67 || (code >= 80 && code <= 82)) return 'rain'
  if (code <= 77 || code === 85 || code === 86) return 'snow'
  return 'storm'
}

async function request(params, { lat, lon } = CURITIBA) {
  const res = await fetch(`${BASE}?latitude=${lat}&longitude=${lon}&timezone=auto&${params}`, { signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error('Falha ao consultar o clima')
  return res.json()
}

export async function getWeather(coords) {
  const { current } = await request('current=temperature_2m,weather_code', coords)
  return { temperature_c: current.temperature_2m, weather_condition: weatherLabel(current.weather_code) }
}

// ---------- Pontuação de venda ----------
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const isStorm = (code) => code >= 95
const isRain = (code) => (code >= 61 && code <= 67) || (code >= 80 && code <= 82)
const isDrizzle = (code) => code >= 51 && code <= 57
// Horário "molhado": chuva, garoa, tempestade ou chance alta de chuva
const isWet = (h) => isStorm(h.code) || isRain(h.code) || isDrizzle(h.code) || h.rain >= 50

// Quanto o tipo de céu ajuda (+) ou atrapalha (-) a venda
function skyScore(code) {
  if (code === 0) return 30
  if (code === 1) return 25
  if (code === 2) return 15
  if (code === 3) return 5
  if (code === 45 || code === 48) return 0
  if (isDrizzle(code)) return -10
  if (isRain(code)) return -25
  if (isStorm(code)) return -50
  return -15 // neve e outros
}

// Calor domina a nota: 14 °C = 0 pontos, 30 °C ou mais = 60 pontos
const heatScore = (temp) => clamp((temp - 14) / 16, 0, 1) * 60

// Nota de um horário: calor + céu - risco de chuva
export function salesScore({ temp, code, rain = 0 }) {
  return Math.round(heatScore(temp) + skyScore(code) - rain * 0.4)
}

// Nota de um dia: máxima do dia + céu nas horas secas - proporção de horas molhadas.
// Uma pancada isolada pesa pouco; chuva o dia todo pesa muito.
export function dayScore({ tmax, hours }) {
  const wet = hours.filter(isWet)
  const dry = hours.filter((h) => !isWet(h))
  const wetShare = hours.length ? wet.length / hours.length : 0
  const stormShare = hours.length ? hours.filter((h) => isStorm(h.code)).length / hours.length : 0
  const sky = dry.length ? (dry.reduce((s, h) => s + Math.max(0, skyScore(h.code)), 0) / dry.length) * (25 / 30) : 0
  return Math.round(heatScore(tmax) + sky - wetShare * 45 - stormShare * 10)
}

export const LEVELS = {
  excelente: { label: 'Excelente', badge: 'bg-emerald-100 text-emerald-700' },
  bom: { label: 'Bom', badge: 'bg-sky-100 text-sky-700' },
  regular: { label: 'Regular', badge: 'bg-amber-100 text-amber-700' },
  evitar: { label: 'Evitar', badge: 'bg-red-100 text-red-700' },
}

// Dia bom com risco de chuva vira "Bom (atenção à chuva)" em vez de Excelente
function dayLevel(score, hasWet) {
  if (score >= 60 && !hasWet) return 'excelente'
  if (score >= 40) return 'bom'
  if (score >= 20) return 'regular'
  return 'evitar'
}

// Aviso discreto, ex.: "Calor forte · possível pancada às 18h"
function dayNote(tmax, wet, total) {
  const heat = tmax >= 30 ? 'Calor forte' : tmax >= 26 ? 'Calor' : tmax >= 20 ? 'Agradável' : 'Frio'
  if (!wet.length) return `${heat} · sem chuva nos horários de venda`
  const rain = wet.length / total >= 0.5 ? 'chuva em boa parte do dia' : `possível pancada às ${wet[0].hour}h`
  return `${heat} · ${rain}`
}

// ---------- Previsão ----------
export const SALES_HOURS = [10, 22] // janela de vendas (inclusive)
const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

// Motivo pelo qual um horário é ruim (ou null se estiver ok)
function badReason({ code, rain, cloud }) {
  if (isStorm(code)) return 'Tempestade'
  if (isRain(code) || rain >= 50) return `Chuva (${rain}%)`
  if (isDrizzle(code)) return `Garoa (${rain}%)`
  if (cloud >= 90) return 'Céu muito nublado'
  return null
}

export async function getForecast(coords) {
  const data = await request(
    'daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max' +
    '&hourly=temperature_2m,precipitation_probability,weather_code,cloud_cover&forecast_days=7',
    coords,
  )
  const d = data.daily, h = data.hourly
  const nowHour = new Date().getHours()
  const today = d.time[0]

  // Horas da janela de vendas agrupadas por data
  const byDate = {}
  h.time.forEach((t, i) => {
    const [date, time] = t.split('T')
    const hour = Number(time.slice(0, 2))
    if (hour < SALES_HOURS[0] || hour > SALES_HOURS[1]) return
    const item = {
      hour, temp: Math.round(h.temperature_2m[i]), rain: h.precipitation_probability[i] ?? 0,
      cloud: h.cloud_cover[i] ?? 0, code: h.weather_code[i], condition: weatherLabel(h.weather_code[i]),
    }
    item.score = salesScore(item)
    item.reason = badReason(item)
    ;(byDate[date] ??= []).push(item)
  })

  const days = d.time.map((date, i) => {
    const [y, m, dd] = date.split('-').map(Number)
    const dt = new Date(y, m - 1, dd)
    const isToday = date === today
    const all = byDate[date] ?? []
    // Hoje: só as horas que ainda faltam (se acabou o expediente, usa a janela toda)
    const pool = isToday && all.some((x) => x.hour >= nowHour) ? all.filter((x) => x.hour >= nowHour) : all
    const tmax = d.temperature_2m_max[i]
    const wet = pool.filter(isWet)
    const score = pool.length
      ? dayScore({ tmax, hours: pool })
      : salesScore({ temp: tmax, code: d.weather_code[i], rain: d.precipitation_probability_max[i] ?? 0 })
    const level = dayLevel(score, wet.length > 0)
    return {
      date, isToday,
      label: `${WEEKDAYS[dt.getDay()]} ${String(dd).padStart(2, '0')}/${String(m).padStart(2, '0')}`,
      tmax: Math.round(tmax),
      tmin: Math.round(d.temperature_2m_min[i]),
      rain: d.precipitation_probability_max[i] ?? 0,
      code: d.weather_code[i],
      condition: weatherLabel(d.weather_code[i]),
      score, level,
      levelLabel: level === 'bom' && wet.length ? 'Bom (atenção à chuva)' : LEVELS[level].label,
      note: pool.length ? dayNote(tmax, wet, pool.length) : '',
    }
  })

  const hours = (byDate[today] ?? []).filter((x) => x.hour >= nowHour)
  return { days, hours }
}

// Top horários de hoje: clima (calor, céu, chuva) + fluxo estimado de pessoas.
// Horários com chuva, tempestade ou céu encoberto ficam de fora (aparecem nos alertas).
export function bestHours(hours, ctx, n = 4) {
  const peak = Math.max(...hours.map((h) => h.temp))
  const heatBoost = ctx.isSpecial ? 1.25 : 1 // feriado/férias: calor pesa mais
  return hours
    .filter((h) => !h.reason)
    .map((h) => {
      const traffic = footTraffic(h.hour, ctx)
      const score = Math.round(heatScore(h.temp) * heatBoost + skyScore(h.code) - h.rain * 0.4 + traffic.score)
      const heat = h.temp >= 28 && h.temp >= peak ? 'Pico de calor' : h.temp >= 26 ? 'Calor' : ''
      const reasons = [heat, ...traffic.labels].filter(Boolean)
      return { ...h, score, text: (reasons.join(' + ') || 'Tempo firme') + (ctx.tag ? ` (${ctx.tag})` : '') }
    })
    .sort((a, b) => b.score - a.score || a.hour - b.hour)
    .slice(0, n)
}
