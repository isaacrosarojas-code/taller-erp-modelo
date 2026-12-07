import { Link } from 'react-router-dom'
import { AlertTriangle, Clock, FileWarning, PackageMinus, Timer } from 'lucide-react'
import { useDb } from '../store'
import { PageHeader, Seccion } from '../components/ui'
import { ETIQUETA, comprobanteDe, horasTarea, saldoComprobante, tareaCorriendo, totalesCotizacion, totalesOrden, vencido } from '../lib/calc'
import { codigoComprobante, codigoOT, horas, money, num, plural } from '../lib/format'
import type { Estado, Orden } from '../types'

const COLUMNAS: Estado[] = ['diagnostico', 'cotizacion', 'espera', 'ejecucion', 'calidad', 'entrega', 'cobranza']

const diasDesde = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)

export default function Tablero() {
  const { db } = useDb()
  const abiertas = db.ordenes.filter((o) => !['cerrada', 'anulada'].includes(o.estado))
  const empresa = (id: string) => db.empresas.find((e) => e.id === id)
  const vehiculo = (id: string) => db.vehiculos.find((v) => v.id === id)

  const esperandoRespuesta = abiertas.flatMap((o) => o.cotizaciones.filter((c) => c.estado === 'enviada').map((c) => ({ o, c })))
  const facturasVencidas = db.comprobantes.filter((c) => vencido(db, c))
  const porCobrar = db.comprobantes.reduce((s, c) => s + Math.max(0, saldoComprobante(db, c)), 0)
  const stockBajo = db.repuestos.filter((r) => r.stock <= r.stockMinimo)
  const enCurso = abiertas.flatMap((o) => o.tareas.filter(tareaCorriendo).map((t) => ({ o, t })))
  const pendientes = esperandoRespuesta.length + facturasVencidas.length + stockBajo.length

  const Tarjeta = ({ o }: { o: Orden }) => {
    const v = vehiculo(o.vehiculoId)
    const dias = diasDesde(o.fechaIngreso)
    const c = comprobanteDe(db, o)
    const ultima = o.cotizaciones[o.cotizaciones.length - 1]
    const monto =
      o.estado === 'cobranza' && c
        ? `Saldo ${money(saldoComprobante(db, c))}`
        : o.estado === 'cotizacion' || o.estado === 'espera'
          ? `Presupuesto ${money(totalesCotizacion(o, ultima.id, db.taller.igv).total)}`
          : o.estado === 'diagnostico'
            ? null
            : money(totalesOrden(o, db.taller.igv).total)
    return (
      <Link to={`/ordenes/${o.id}`} className="kanban-tarjeta">
        <span className="kanban-ot">{codigoOT(o.numero)}</span>
        <strong className="placa">{v?.placa}</strong>
        <span className="texto-sec">{empresa(o.empresaId)?.razonSocial}</span>
        <span className="texto-sec kanban-pie">{dias === 0 ? 'Ingresó hoy' : `${plural(dias, 'día', 'días')} en taller`}</span>
        {monto && <span className="kanban-monto">{monto}</span>}
      </Link>
    )
  }

  return (
    <>
      <PageHeader titulo="Tablero" detalle="Cómo está el taller ahora mismo" />

      <div className="kpis">
        <div className="kpi">
          <span>OT abiertas</span>
          <strong>{num(abiertas.length)}</strong>
        </div>
        <div className="kpi">
          <span>Esperan autorización</span>
          <strong>{num(esperandoRespuesta.length)}</strong>
        </div>
        <div className="kpi">
          <span>Por cobrar</span>
          <strong>{money(porCobrar)}</strong>
        </div>
        <div className="kpi">
          <span>Vencido</span>
          <strong className={facturasVencidas.length ? 'texto-peligro' : ''}>
            {money(facturasVencidas.reduce((s, c) => s + saldoComprobante(db, c), 0))}
          </strong>
        </div>
      </div>

      <div className="tablero-grid">
        <Seccion titulo={`Pendientes (${pendientes})`}>
          {pendientes === 0 && <p className="texto-sec">No hay nada pendiente.</p>}
          <ul className="pendientes">
            {esperandoRespuesta.map(({ o, c }) => (
              <li key={c.id}>
                <Clock size={16} className="icono-aviso" />
                <Link to={`/ordenes/${o.id}`}>
                  {codigoOT(o.numero)}, {vehiculo(o.vehiculoId)?.placa}
                </Link>
                <span className="texto-sec">
                  {c.tipo === 'adicional' ? 'Adicional' : 'Presupuesto'} enviado a {c.enviadaA}, sin respuesta
                </span>
              </li>
            ))}
            {facturasVencidas.map((c) => (
              <li key={c.id}>
                <FileWarning size={16} className="icono-peligro" />
                <Link to="/cobranza">{codigoComprobante(c.serie, c.numero)}</Link>
                <span className="texto-sec">
                  {empresa(c.empresaId)?.razonSocial} debe {money(saldoComprobante(db, c))}, venció hace {plural(diasDesde(c.vence), 'día', 'días')}
                </span>
              </li>
            ))}
            {stockBajo.map((r) => (
              <li key={r.id}>
                <PackageMinus size={16} className="icono-aviso" />
                <Link to="/almacen">{r.nombre}</Link>
                <span className="texto-sec">
                  Quedan {r.stock} {r.unidad} (mínimo {r.stockMinimo})
                </span>
              </li>
            ))}
          </ul>
        </Seccion>

        <Seccion titulo="Trabajando ahora">
          {enCurso.length === 0 && <p className="texto-sec">Ningún mecánico tiene el reloj corriendo.</p>}
          <ul className="pendientes">
            {enCurso.map(({ o, t }) => (
              <li key={t.id}>
                <Timer size={16} className="icono-ok" />
                <Link to={`/ordenes/${o.id}`}>{db.mecanicos.find((m) => m.id === t.mecanicoId)?.nombre}</Link>
                <span className="texto-sec">
                  {t.descripcion} en {vehiculo(o.vehiculoId)?.placa}: {horas(horasTarea(t))} de {horas(t.horasEstimadas)}
                </span>
              </li>
            ))}
          </ul>
        </Seccion>
      </div>

      <Seccion titulo="Órdenes por estado">
        <div className="kanban">
          {COLUMNAS.map((estado) => {
            const lista = abiertas.filter((o) => o.estado === estado)
            return (
              <div key={estado} className={`kanban-col ${estado === 'espera' ? 'kanban-col-peligro' : ''}`}>
                <div className="kanban-titulo">
                  {estado === 'espera' && <AlertTriangle size={14} />}
                  <span>{ETIQUETA[estado]}</span>
                  <span className="kanban-n">{lista.length}</span>
                </div>
                {lista.map((o) => (
                  <Tarjeta key={o.id} o={o} />
                ))}
                {lista.length === 0 && <p className="kanban-vacio">Sin órdenes</p>}
              </div>
            )
          })}
        </div>
      </Seccion>
    </>
  )
}
