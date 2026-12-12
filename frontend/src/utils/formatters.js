const number = new Intl.NumberFormat('tr-TR', { maximumSignificantDigits: 15 })
const timestamp = new Intl.DateTimeFormat('tr-TR', {
  dateStyle: 'short', timeStyle: 'medium', timeZone: 'Europe/Istanbul',
})

export function formatValue(value) {
  return Number.isFinite(value) ? number.format(value) : 'Henüz ölçüm yok'
}

export function formatUnit(unit) {
  return unit === 'C' ? '°C' : unit
}

export function formatDate(value) {
  const date = typeof value === 'string' ? Date.parse(value) : NaN
  return Number.isFinite(date) ? timestamp.format(date) : 'Bilinmiyor'
}
