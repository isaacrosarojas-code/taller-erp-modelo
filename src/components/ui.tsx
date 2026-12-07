import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X } from 'lucide-react'
import type { Estado } from '../types'
import { ETIQUETA } from '../lib/calc'

export function PageHeader({ titulo, detalle, acciones }: { titulo: ReactNode; detalle?: ReactNode; acciones?: ReactNode }) {
  return (
    <header className="page-header">
      <div>
        <h1>{titulo}</h1>
        {detalle && <p className="page-detalle">{detalle}</p>}
      </div>
      {acciones && <div className="page-acciones">{acciones}</div>}
    </header>
  )
}

type Variante = 'principal' | 'secundario' | 'peligro' | 'texto'

export function Boton({
  variante = 'secundario',
  icono,
  children,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante; icono?: ReactNode }) {
  return (
    <button type="button" className={`btn btn-${variante} ${className}`} {...rest}>
      {icono}
      {children && <span>{children}</span>}
    </button>
  )
}

export function Campo({ etiqueta, ayuda, children, ancho }: { etiqueta: string; ayuda?: string; children: ReactNode; ancho?: 'completo' }) {
  return (
    <label className={`campo ${ancho === 'completo' ? 'campo-completo' : ''}`}>
      <span className="campo-etiqueta">{etiqueta}</span>
      {children}
      {ayuda && <span className="campo-ayuda">{ayuda}</span>}
    </label>
  )
}

export function Seccion({ titulo, acciones, children, id }: { titulo?: ReactNode; acciones?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="seccion" id={id}>
      {(titulo || acciones) && (
        <div className="seccion-cabecera">
          {titulo && <h2>{titulo}</h2>}
          {acciones && <div className="seccion-acciones">{acciones}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

const TONO: Record<Estado, string> = {
  recepcion: 'neutro',
  diagnostico: 'info',
  cotizacion: 'aviso',
  espera: 'peligro',
  ejecucion: 'info',
  calidad: 'aviso',
  entrega: 'ok',
  cobranza: 'aviso',
  cerrada: 'neutro',
  anulada: 'neutro',
}

export function EstadoBadge({ estado }: { estado: Estado }) {
  return <span className={`badge badge-${TONO[estado]}`}>{ETIQUETA[estado]}</span>
}

export function Badge({ tono = 'neutro', children }: { tono?: 'neutro' | 'info' | 'ok' | 'aviso' | 'peligro'; children: ReactNode }) {
  return <span className={`badge badge-${tono}`}>{children}</span>
}

export function Vacio({ titulo, texto, accion }: { titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="vacio">
      <p className="vacio-titulo">{titulo}</p>
      {texto && <p>{texto}</p>}
      {accion}
    </div>
  )
}

export function Modal({ abierto, titulo, onCerrar, children, pie }: { abierto: boolean; titulo: string; onCerrar: () => void; children: ReactNode; pie?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (abierto && !el.open) el.showModal()
    if (!abierto && el.open) el.close()
  }, [abierto])
  return (
    <dialog ref={ref} className="modal" onClose={onCerrar} onCancel={onCerrar}>
      {abierto && (
        <>
          <div className="modal-cabecera">
            <h2>{titulo}</h2>
            <Boton variante="texto" aria-label="Cerrar" icono={<X size={18} />} onClick={onCerrar} />
          </div>
          <div className="modal-cuerpo">{children}</div>
          {pie && <div className="modal-pie">{pie}</div>}
        </>
      )}
    </dialog>
  )
}

export function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="dato">
      <dt>{etiqueta}</dt>
      <dd>{children}</dd>
    </div>
  )
}

export function Tabla({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className="tabla-envoltura">
      <table className={`tabla ${className}`}>{children}</table>
    </div>
  )
}
