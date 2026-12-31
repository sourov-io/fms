export const money = n => `${n < 0 ? '-' : ''}৳${Math.abs(n).toLocaleString('en-US')}`

const date = iso => new Date(`${iso}T00:00:00`)
export const monthName = iso => date(iso).toLocaleDateString('en-GB', { month: 'long' })
export const monthShort = iso => date(iso).toLocaleDateString('en-GB', { month: 'long' }).slice(0, 3)
export const monthYear = iso => date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
export const dayMonth = iso => date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })
export const phoneText = p => p.replace(/^\+880(\d{4})(\d{3})(\d{3})$/, '0$1 $2 $3')
export const ordinal = n => n + (['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th')

export const addMonths = (iso, n) => {
  const [y, m] = iso.split('-').map(Number)
  const i = y * 12 + m - 1 + n
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-01`
}
export const monthParam = iso => iso.slice(0, 7)
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
export const methodName = m => (m === 'bank' ? 'Bank' : 'Cash')
