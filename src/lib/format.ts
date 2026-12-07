const soles = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  useGrouping: 'always',
})
const entero = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0, useGrouping: 'always' })
const decimal = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1, useGrouping: 'always' })

export const money = (n: number) => soles.format(Number.isFinite(n) ? n : 0)
export const num = (n: number) => entero.format(Number.isFinite(n) ? n : 0)
export const horas = (h: number) => `${decimal.format(h)} h`

export const plural = (n: number, uno: string, varios: string) => `${num(n)} ${n === 1 ? uno : varios}`

export const fecha = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'

export const fechaHora = (iso?: string) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—'

export const hoyISO = () => new Date().toISOString()

export const sumarDias = (iso: string, dias: number) => {
  const d = new Date(iso)
  d.setDate(d.getDate() + dias)
  return d.toISOString()
}

export const uid = () => crypto.randomUUID().slice(0, 8)

export const codigoOT = (n: number) => `OT-${String(n).padStart(5, '0')}`
export const codigoComprobante = (serie: string, n: number) => `${serie}-${String(n).padStart(6, '0')}`

export const round2 = (n: number) => Math.round(n * 100) / 100
