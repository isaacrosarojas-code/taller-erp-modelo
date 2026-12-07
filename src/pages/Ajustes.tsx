import { useRef, useState } from 'react'
import { Download, Upload } from 'lucide-react'
import { useDb, VERSION_DATOS } from '../store'
import { Boton, Campo, Modal, PageHeader, Seccion } from '../components/ui'
import { crearDatosEjemplo } from '../lib/seed'
import type { Db, Taller } from '../types'

export default function Ajustes() {
  const { db, hacer, reemplazar, avisar } = useDb()
  const [t, setT] = useState<Taller>(db.taller)
  const [confirmar, setConfirmar] = useState<null | { titulo: string; texto: string; accion: () => void }>(null)
  const archivo = useRef<HTMLInputElement>(null)

  const guardar = () =>
    hacer((d) => {
      const faltan = [
        !t.nombre.trim() && 'Escribe el nombre del taller',
        !/^\d{11}$/.test(t.ruc) && 'El RUC debe tener 11 dígitos',
        !/^[FE]\w{3}$/.test(t.serieFactura) && 'La serie de factura tiene 4 caracteres y empieza con F o E (por ejemplo F001)',
        !(t.igv >= 0 && t.igv <= 30) && 'Revisa el IGV',
        !(t.tarifaHora > 0) && 'La tarifa por hora debe ser mayor a 0',
      ].filter(Boolean)
      if (faltan.length) throw new Error(faltan.join('\n'))
      d.taller = t
    }, 'Datos del taller guardados')

  const descargar = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `respaldo-taller-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  const restaurar = async (f: File) => {
    try {
      const d = JSON.parse(await f.text()) as Db
      if (d.version !== VERSION_DATOS || !Array.isArray(d.ordenes) || !d.taller) throw new Error()
      setConfirmar({
        titulo: 'Restaurar respaldo',
        texto: `Se reemplazarán todos los datos actuales por el respaldo (${d.ordenes.length} OT, ${d.empresas.length} empresas).`,
        accion: () => {
          reemplazar(d)
          setT(d.taller)
          avisar('Respaldo restaurado')
        },
      })
    } catch {
      avisar('Ese archivo no es un respaldo válido de este sistema', 'error')
    }
  }

  const set = <K extends keyof Taller>(k: K, v: Taller[K]) => setT({ ...t, [k]: v })

  return (
    <>
      <PageHeader titulo="Ajustes" detalle="Datos del taller, respaldo y datos de ejemplo" />
      <Seccion titulo="Datos del taller">
        <div className="form-grid">
          <Campo etiqueta="Nombre comercial">
            <input value={t.nombre} onChange={(e) => set('nombre', e.target.value)} />
          </Campo>
          <Campo etiqueta="RUC">
            <input value={t.ruc} maxLength={11} inputMode="numeric" onChange={(e) => set('ruc', e.target.value.replace(/\D/g, ''))} />
          </Campo>
          <Campo etiqueta="Dirección">
            <input value={t.direccion} onChange={(e) => set('direccion', e.target.value)} />
          </Campo>
          <Campo etiqueta="Teléfono">
            <input value={t.telefono} onChange={(e) => set('telefono', e.target.value)} />
          </Campo>
          <Campo etiqueta="Serie de factura">
            <input value={t.serieFactura} maxLength={4} onChange={(e) => set('serieFactura', e.target.value.toUpperCase())} />
          </Campo>
          <Campo etiqueta="IGV %">
            <input type="number" value={t.igv} onChange={(e) => set('igv', Number(e.target.value))} />
          </Campo>
          <Campo etiqueta="Tarifa de mano de obra por hora S/" ayuda="Precio por defecto al presupuestar">
            <input type="number" value={t.tarifaHora} onChange={(e) => set('tarifaHora', Number(e.target.value))} />
          </Campo>
        </div>
        <div className="form-acciones">
          <Boton variante="principal" onClick={guardar}>
            Guardar cambios
          </Boton>
        </div>
      </Seccion>

      <Seccion titulo="Respaldo">
        <p className="texto-sec">Los datos viven en este navegador. Descarga un respaldo seguido y restáuralo en otra computadora si hace falta.</p>
        <div className="form-acciones form-acciones-inicio">
          <Boton icono={<Download size={16} />} onClick={descargar}>
            Descargar respaldo
          </Boton>
          <Boton icono={<Upload size={16} />} onClick={() => archivo.current?.click()}>
            Restaurar respaldo
          </Boton>
          <input
            ref={archivo}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) restaurar(f)
              e.target.value = ''
            }}
          />
        </div>
      </Seccion>

      <Seccion titulo="Datos de ejemplo">
        <p className="texto-sec">El sistema arranca con empresas, vehículos y OT inventadas para probar cada paso.</p>
        <div className="form-acciones form-acciones-inicio">
          <Boton
            onClick={() =>
              setConfirmar({
                titulo: 'Volver a los datos de ejemplo',
                texto: 'Se borran todos los datos actuales y se cargan los de ejemplo otra vez.',
                accion: () => {
                  const d = crearDatosEjemplo()
                  reemplazar(d)
                  setT(d.taller)
                  avisar('Datos de ejemplo cargados')
                },
              })
            }
          >
            Volver a los datos de ejemplo
          </Boton>
          <Boton
            variante="peligro"
            onClick={() =>
              setConfirmar({
                titulo: 'Empezar en limpio',
                texto: 'Se borran empresas, vehículos, OT, almacén, facturas y pagos. Se conservan los datos del taller y los mecánicos.',
                accion: () => {
                  reemplazar({ ...db, empresas: [], vehiculos: [], repuestos: [], movimientos: [], ordenes: [], comprobantes: [], pagos: [] })
                  avisar('Listo: el sistema quedó vacío')
                },
              })
            }
          >
            Empezar en limpio
          </Boton>
        </div>
      </Seccion>

      <Modal
        abierto={Boolean(confirmar)}
        titulo={confirmar?.titulo ?? ''}
        onCerrar={() => setConfirmar(null)}
        pie={
          <>
            <Boton onClick={() => setConfirmar(null)}>Cancelar</Boton>
            <Boton
              variante="peligro"
              onClick={() => {
                confirmar?.accion()
                setConfirmar(null)
              }}
            >
              Sí, continuar
            </Boton>
          </>
        }
      >
        <p>{confirmar?.texto}</p>
        <p className="texto-sec">Si no tienes respaldo, descárgalo antes.</p>
      </Modal>
    </>
  )
}
