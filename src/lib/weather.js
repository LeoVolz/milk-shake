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

// Score de 0 a ~80: calor (até 50) + céu (até 30) - risco de chuva (até 40)
export function salesScore({ temp, code, rain = 0 }) {
  const heat = clamp((temp - 15) / 15, 0, 1) * 50
  return Math.round(heat + skyScore(code) - rain * 0.4)
}

export const LEVELS = {
  excelente: { label: 'Excelente', badge: 'bg-emerald-100 text-emerald-700' },
  bom: { label: 'Bom', badge: 'bg-sky-100 text-sky-700' },
  regular: { label: 'Regular', badge: 'bg-amber-100 text-amber-700' },
  evitar: { label: 'Evitar', badge: 'bg-red-100 text-red-700' },
}
export const scoreLevel = (s) => (s >= 60 ? 'excelente' : s >= 40 ? 'bom' : s >= 20 ? 'regular' : 'evitar')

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

  const days = d.time.map((date, i) => {
    const [y, m, dd] = date.split('-').map(Number)
    const dt = new Date(y, m - 1, dd)
    const score = salesScore({ temp: d.temperature_2m_max[i], code: d.weather_code[i], rain: d.precipitation_probability_max[i] ?? 0 })
    return {
      date,
      isToday: i === 0,
      label: `${WEEKDAYS[dt.getDay()]} ${String(dd).padStart(2, '0')}/${String(m).padStart(2, '0')}`,
      tmax: Math.round(d.temperature_2m_max[i]),
      tmin: Math.round(d.temperature_2m_min[i]),
      rain: d.precipitation_probability_max[i] ?? 0,
      code: d.weather_code[i],
      condition: weatherLabel(d.weather_code[i]),
      score,
      level: scoreLevel(score),
    }
  })

  // Horas de hoje dentro da janela de vendas, a partir da hora atual
  const today = d.time[0]
  const nowHour = new Date().getHours()
  const hours = []
  h.time.forEach((t, i) => {
    const [date, time] = t.split('T')
    const hour = Number(time.slice(0, 2))
    if (date !== today || hour < SALES_HOURS[0] || hour > SALES_HOURS[1] || hour < nowHour) return
    const item = {
      hour, temp: Math.round(h.temperature_2m[i]), rain: h.precipitation_probability[i] ?? 0,
      cloud: h.cloud_cover[i] ?? 0, code: h.weather_code[i], condition: weatherLabel(h.weather_code[i]),
    }
    item.score = salesScore({ temp: item.temp, code: item.code, rain: item.rain })
    item.reason = badReason(item)
    hours.push(item)
  })

  return { days, hours }
}
