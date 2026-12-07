import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { get, set } from 'idb-keyval'
import type { Db } from './types'
import { crearDatosEjemplo } from './lib/seed'
import { ErrorNegocio } from './lib/acciones'

const CLAVE = 'taller-erp-db'
export const VERSION_DATOS = 1

interface Aviso {
  id: number
  tipo: 'ok' | 'error'
  texto: string
}

interface Ctx {
  db: Db
  /** Aplica un cambio sobre una copia; si falla, no se guarda nada y se avisa. */
  hacer: (cambio: (d: Db) => void, ok?: string) => boolean
  reemplazar: (d: Db) => void
  avisar: (texto: string, tipo?: Aviso['tipo']) => void
  avisos: Aviso[]
}

const DbContext = createContext<Ctx | null>(null)

export function DbProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<Db | null>(null)
  const [fallo, setFallo] = useState('')
  const [avisos, setAvisos] = useState<Aviso[]>([])
  const contador = useRef(0)

  useEffect(() => {
    const iniciar = (guardado?: Db) => {
      try {
        setDb(guardado && guardado.version === VERSION_DATOS ? guardado : crearDatosEjemplo())
      } catch (e) {
        setFallo(e instanceof Error ? e.message : String(e))
      }
    }
    get<Db>(CLAVE).then(iniciar, () => iniciar())
  }, [])

  useEffect(() => {
    if (db) set(CLAVE, db).catch(() => undefined)
  }, [db])

  const avisar = useCallback((texto: string, tipo: Aviso['tipo'] = 'ok') => {
    const id = ++contador.current
    setAvisos((a) => [...a, { id, tipo, texto }])
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), tipo === 'error' ? 6000 : 3000)
  }, [])

  const hacer = useCallback(
    (cambio: (d: Db) => void, ok?: string) => {
      if (!db) return false
      const copia = structuredClone(db)
      try {
        cambio(copia)
      } catch (e) {
        const msg = e instanceof ErrorNegocio ? e.faltan.join('\n') : e instanceof Error ? e.message : 'No se pudo guardar'
        avisar(msg, 'error')
        return false
      }
      setDb(copia)
      if (ok) avisar(ok)
      return true
    },
    [db, avisar],
  )

  if (fallo) return <div className="cargando-app">No se pudieron preparar los datos: {fallo}</div>
  if (!db) return <div className="cargando-app">Cargando datos del taller…</div>

  return (
    <DbContext.Provider value={{ db, hacer, reemplazar: setDb, avisar, avisos }}>{children}</DbContext.Provider>
  )
}

export function useDb() {
  const c = useContext(DbContext)
  if (!c) throw new Error('useDb fuera de DbProvider')
  return c
}
