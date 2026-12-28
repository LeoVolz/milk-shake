const CURITIBA = { lat: -25.4284, lon: -49.2733 }

// Códigos WMO da Open-Meteo -> português
const conditions = [
  [[0], 'Ensolarado'], [[1, 2], 'Parcialmente nublado'], [[3], 'Nublado'], [[45, 48], 'Neblina'],
  [[51, 53, 55, 56, 57], 'Garoa'], [[61, 63, 65, 66, 67, 80, 81, 82], 'Chuva'],
  [[71, 73, 75, 77, 85, 86], 'Neve'], [[95, 96, 99], 'Tempestade'],
]
export const weatherLabel = (code) => conditions.find(([codes]) => codes.includes(code))?.[1] ?? 'Indefinido'

export async function getWeather({ lat, lon } = CURITIBA) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=auto`
  const res = await fetch(url)
  if (!res.ok) throw new Error('Falha ao consultar o clima')
  const { current } = await res.json()
  return { temperature_c: current.temperature_2m, weather_condition: weatherLabel(current.weather_code) }
}