import { useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Check } from 'lucide-react'
import { useDb } from '../store'
import { Boton, Campo, EstadoBadge, Modal, PageHeader, Seccion } from '../components/ui'
import { PASOS, indicePaso, totalesOrden } from '../lib/calc'
import { anularOrden } from '../lib/acciones'
import { codigoOT, fecha, fechaHora, money } from '../lib/format'
import { PasoCalidad, PasoCierre, PasoCobranza, PasoCotizacion, PasoDiagnostico, PasoEjecucion, PasoEntrega, PasoRecepcion } from './orden/Pasos'
import type { Orden } from '../types'

const CONTENIDO: Record<string, (o: Orden) => ReactNode> = {
  recepcion: (o) => <PasoRecepcion o={o} />,
  diagnostico: (o) => <PasoDiagnostico o={o} />,
  cotizacion: (o) => <PasoCotizacion o={o} />,
  ejecucion: (o) => <PasoEjecucion o={o} />,
  calidad: (o) => <PasoCalidad o={o} />,
  entrega: (o) => <PasoEntrega o={o} />,
  cobranza: (o) => <PasoCobranza o={o} />,
  cerrada: (o) => <PasoCierre o={o} />,
}

export default function OrdenDetalle() {
  const { id } = useParams()
  const { db, hacer } = useDb()
  const [anular, setAnular] = useState(false)
  const [motivo, setMotivo] = useState('')
  const o = db.ordenes.find((x) => x.id === id)
  if (!o) return <p>No se encontró la orden. <Link to="/ordenes">Volver a la lista</Link></p>

  const v = db.vehiculos.find((x) => x.id === o.vehiculoId)
  const emp = db.empresas.find((x) => x.id === o.empresaId)
  const actual = indicePaso(o.estado)
  const anulada = o.estado === 'anulada'
  // en cobranza ya se muestra el cierre para ver la rentabilidad y cerrar
  const ultimoVisible = anulada ? (o.tareas.length ? 3 : 2) : o.estado === 'cobranza' ? actual + 1 : actual
  const puedeAnular = !anulada && !o.comprobanteId && o.estado !== 'cerrada'

  return (
    <>
      <PageHeader
        titulo={
          <>
            {codigoOT(o.numero)} <span className="placa placa-grande">{v?.placa}</span>
          </>
        }
        detalle={
          <>
            <Link to={`/empresas/${emp?.id}`}>{emp?.razonSocial}</Link>, {v?.marca} {v?.modelo}, ingresó el {fecha(o.fechaIngreso)}. Total aprobado: {money(totalesOrden(o, db.taller.igv).total)}
          </>
        }
        acciones={
          <>
            <EstadoBadge estado={o.estado} />
            {puedeAnular && (
              <Boton variante="texto" onClick={() => setAnular(true)}>
                Anular OT
              </Boton>
            )}
          </>
        }
      />

      <ol className="pasos" aria-label="Avance de la orden">
        {PASOS.map((p, i) => {
          const hecho = !anulada && (i < actual || o.estado === 'cerrada')
          const esActual = !anulada && i === actual && o.estado !== 'cerrada'
          return (
            <li key={p.estado} className={`paso ${hecho ? 'paso-hecho' : ''} ${esActual ? 'paso-actual' : ''} ${o.estado === 'espera' && i === 2 ? 'paso-alerta' : ''}`}>
              <a href={`#paso-${p.estado}`} onClick={(e) => {
                e.preventDefault()
                document.getElementById(`paso-${p.estado}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }}>
                <span className="paso-n">{hecho ? <Check size={14} /> : i + 1}</span>
                <span className="paso-texto">{p.corto}</span>
              </a>
            </li>
          )
        })}
      </ol>

      {anulada && <div className="alerta alerta-peligro">Esta OT fue anulada. {o.historial[0]?.texto}</div>}

      <div className="orden-grid">
        <div>
          {PASOS.map((p, i) => {
            if (i > ultimoVisible) return null
            const esActual = i === actual && !['cerrada', 'anulada'].includes(o.estado)
            const contenido = CONTENIDO[p.estado](o)
            return (
              <div key={p.estado} id={`paso-${p.estado}`} className={`paso-seccion ${esActual ? 'paso-seccion-actual' : ''}`}>
                <Seccion titulo={`${i + 1}. ${p.titulo}`}>{contenido}</Seccion>
              </div>
            )
          })}
        </div>
        <aside>
          <Seccion titulo="Historial">
            <ol className="historial">
              {o.historial.map((h, i) => (
                <li key={i}>
                  <span className="texto-sec">{fechaHora(h.fecha)}</span>
                  <span>{h.texto}</span>
                </li>
              ))}
            </ol>
          </Seccion>
        </aside>
      </div>

      <Modal
        abierto={anular}
        titulo="Anular orden de trabajo"
        onCerrar={() => setAnular(false)}
        pie={
          <Boton variante="peligro" onClick={() => hacer((d) => anularOrden(d, o.id, motivo), 'OT anulada') && setAnular(false)}>
            Anular OT
          </Boton>
        }
      >
        <p>La OT queda en el historial pero ya no se puede trabajar ni facturar.</p>
        <Campo etiqueta="Motivo de la anulación" ancho="completo">
          <textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </Campo>
      </Modal>
    </>
  )
}
