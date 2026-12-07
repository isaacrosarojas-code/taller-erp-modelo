import type { ReactNode } from 'react'
import { useParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { useDb } from '../store'
import { Boton } from '../components/ui'
import { CHECKLIST_INGRESO, consumoRepuesto, costosOrden, cotizacionDe, horasTarea, itemsAprobados, totalesCotizacion, totalesOrden } from '../lib/calc'
import { codigoComprobante, codigoOT, fecha, fechaHora, horas, money, num } from '../lib/format'
import type { Item, Orden } from '../types'

function Hoja({ titulo, numero, children }: { titulo: string; numero: string; children: ReactNode }) {
  const { db } = useDb()
  const t = db.taller
  return (
    <div className="hoja">
      <div className="hoja-barra no-imprimir">
        <Boton variante="principal" icono={<Printer size={16} />} onClick={() => window.print()}>
          Imprimir o guardar PDF
        </Boton>
      </div>
      <header className="hoja-cabecera">
        <div>
          <strong className="hoja-taller">{t.nombre}</strong>
          <span>RUC {t.ruc}</span>
          <span>
            {t.direccion}, {t.telefono}
          </span>
        </div>
        <div className="hoja-titulo">
          <span>{titulo}</span>
          <strong>{numero}</strong>
        </div>
      </header>
      {children}
    </div>
  )
}

function TablaItems({ items, totales }: { items: Item[]; totales: { subtotal: number; igv: number; total: number } }) {
  const { db } = useDb()
  return (
    <table className="hoja-tabla">
      <thead>
        <tr>
          <th>Descripción</th>
          <th className="num">Cant.</th>
          <th className="num">P. unit.</th>
          <th className="num">Importe</th>
        </tr>
      </thead>
      <tbody>
        {items.map((i) => (
          <tr key={i.id}>
            <td>{i.descripcion}</td>
            <td className="num">{i.tipo === 'mano_obra' ? horas(i.cantidad) : num(i.cantidad)}</td>
            <td className="num">{money(i.precioUnit)}</td>
            <td className="num">{money(i.cantidad * i.precioUnit)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <td colSpan={3}>Subtotal</td>
          <td className="num">{money(totales.subtotal)}</td>
        </tr>
        <tr>
          <td colSpan={3}>IGV {db.taller.igv} %</td>
          <td className="num">{money(totales.igv)}</td>
        </tr>
        <tr className="fila-total">
          <td colSpan={3}>Total</td>
          <td className="num">{money(totales.total)}</td>
        </tr>
      </tfoot>
    </table>
  )
}

function DatosCliente({ o }: { o: Orden }) {
  const { db } = useDb()
  const e = db.empresas.find((x) => x.id === o.empresaId)!
  const v = db.vehiculos.find((x) => x.id === o.vehiculoId)!
  return (
    <dl className="hoja-datos">
      <div>
        <dt>Cliente</dt>
        <dd>
          {e.razonSocial}, RUC {e.ruc}
        </dd>
      </div>
      <div>
        <dt>Vehículo</dt>
        <dd>
          {v.placa}, {v.marca} {v.modelo} {v.anio}
          {v.vin && `, VIN ${v.vin}`}
        </dd>
      </div>
      <div>
        <dt>Orden de trabajo</dt>
        <dd>
          {codigoOT(o.numero)}, ingreso {fechaHora(o.fechaIngreso)} con {num(o.kmIngreso)} km
        </dd>
      </div>
      <div>
        <dt>Conductor</dt>
        <dd>{o.conductor}</dd>
      </div>
    </dl>
  )
}

export function CotizacionImpresa() {
  const { id, cot } = useParams()
  const { db } = useDb()
  const o = db.ordenes.find((x) => x.id === id)
  const c = o && cotizacionDe(o, cot ?? '')
  if (!o || !c) return <p>No se encontró el presupuesto.</p>
  return (
    <Hoja titulo={c.tipo === 'adicional' ? 'Presupuesto adicional' : 'Presupuesto'} numero={`${codigoOT(o.numero)}-P${c.numero}`}>
      <DatosCliente o={o} />
      <h3>Diagnóstico</h3>
      <p>{c.tipo === 'adicional' ? c.motivo : o.hallazgos}</p>
      <TablaItems items={o.items.filter((i) => i.cotizacionId === c.id)} totales={totalesCotizacion(o, c.id, db.taller.igv)} />
      <p className="hoja-nota">Precios en soles. Validez de 7 días. El trabajo empieza con la autorización escrita del contacto de la empresa.</p>
      <div className="hoja-firmas">
        <div>
          <span className="hoja-linea" />
          Autorizado por la empresa
        </div>
      </div>
    </Hoja>
  )
}

export function InformeEntrega() {
  const { id } = useParams()
  const { db } = useDb()
  const o = db.ordenes.find((x) => x.id === id)
  if (!o) return <p>No se encontró la orden.</p>
  const k = costosOrden(db, o)
  const repuestos = [...new Set(db.movimientos.filter((m) => m.otId === o.id).map((m) => m.repuestoId))]
    .map((rid) => ({ r: db.repuestos.find((x) => x.id === rid)!, n: consumoRepuesto(db, o.id, rid) }))
    .filter((x) => x.n > 0)
  const ultimaRevision = o.revisiones[0]
  return (
    <Hoja titulo="Informe de servicio" numero={codigoOT(o.numero)}>
      <DatosCliente o={o} />

      <h3>1. Recepción</h3>
      <p>
        <strong>Motivo:</strong> {o.motivo}
      </p>
      <p>
        <strong>Daños al ingresar:</strong> {o.danos || 'Ninguno registrado'}
      </p>
      <p>
        <strong>Checklist:</strong> {CHECKLIST_INGRESO.map((p) => `${p}: ${o.checklist[p] ? 'sí' : 'no'}`).join('; ')}
      </p>
      {o.fotosIngreso.length > 0 && (
        <div className="hoja-fotos">
          {o.fotosIngreso.map((f, i) => (
            <img key={i} src={f} alt={`Ingreso ${i + 1}`} />
          ))}
        </div>
      )}

      <h3>2. Diagnóstico</h3>
      <p>
        {o.hallazgos} <span className="texto-sec">({o.tecnicoDiagnostico})</span>
      </p>
      {o.fotosDiagnostico.length > 0 && (
        <div className="hoja-fotos">
          {o.fotosDiagnostico.map((f, i) => (
            <img key={i} src={f} alt={`Diagnóstico ${i + 1}`} />
          ))}
        </div>
      )}

      <h3>3. Trabajos aprobados</h3>
      <TablaItems items={itemsAprobados(o)} totales={totalesOrden(o, db.taller.igv)} />
      {o.cotizaciones
        .filter((c) => c.fechaRespuesta)
        .map((c) => (
          <p key={c.id} className="hoja-nota">
            Presupuesto {c.numero}: {c.estado === 'aprobada' ? 'aprobado' : 'no aprobado'} por {c.respuestaPor} el {fechaHora(c.fechaRespuesta)}
          </p>
        ))}

      <h3>4. Ejecución</h3>
      <table className="hoja-tabla">
        <thead>
          <tr>
            <th>Tarea</th>
            <th>Mecánico</th>
            <th className="num">Horas</th>
          </tr>
        </thead>
        <tbody>
          {o.tareas.map((t) => (
            <tr key={t.id}>
              <td>{t.descripcion}</td>
              <td>{db.mecanicos.find((m) => m.id === t.mecanicoId)?.nombre ?? '—'}</td>
              <td className="num">{horas(horasTarea(t))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {repuestos.length > 0 && (
        <p>
          <strong>Repuestos instalados:</strong> {repuestos.map((x) => `${x.r.nombre} (${x.n} ${x.r.unidad})`).join(', ')}
        </p>
      )}
      <p className="hoja-nota">Horas totales de taller: {horas(k.horasReales)}</p>

      <h3>5. Control de calidad</h3>
      <p>{ultimaRevision ? `${ultimaRevision.conforme ? 'Conforme' : 'No conforme'}, revisado por ${ultimaRevision.responsable} el ${fechaHora(ultimaRevision.fecha)}` : 'Pendiente'}</p>

      <h3>6. Entrega</h3>
      {o.entrega ? (
        <>
          <p>
            Entregado el {fechaHora(o.entrega.fecha)} con {num(o.entrega.kmSalida)} km a {o.entrega.recibe}
            {o.entrega.dni && `, DNI ${o.entrega.dni}`}. {o.entrega.observaciones}
          </p>
          {o.entrega.fotos.length > 0 && (
            <div className="hoja-fotos">
              {o.entrega.fotos.map((f, i) => (
                <img key={i} src={f} alt={`Salida ${i + 1}`} />
              ))}
            </div>
          )}
          <div className="hoja-firmas">
            <div>
              <img src={o.firmaRecepcion} alt="Firma de recepción" />
              <span className="hoja-linea" />
              Recepción: {o.firmanteRecepcion}
            </div>
            <div>
              <img src={o.entrega.firma} alt="Firma de entrega" />
              <span className="hoja-linea" />
              Entrega: {o.entrega.recibe}
            </div>
          </div>
        </>
      ) : (
        <p>Pendiente</p>
      )}
      <p className="hoja-nota">Cada evidencia, autorización, modificación y entrega queda asociada a la orden de trabajo.</p>
    </Hoja>
  )
}

export function FacturaImpresa() {
  const { id } = useParams()
  const { db } = useDb()
  const c = db.comprobantes.find((x) => x.id === id)
  const o = c && db.ordenes.find((x) => x.id === c.ordenId)
  if (!c || !o) return <p>No se encontró el comprobante.</p>
  const e = db.empresas.find((x) => x.id === c.empresaId)!
  return (
    <Hoja titulo="Factura" numero={codigoComprobante(c.serie, c.numero)}>
      <dl className="hoja-datos">
        <div>
          <dt>Señor(es)</dt>
          <dd>{e.razonSocial}</dd>
        </div>
        <div>
          <dt>RUC</dt>
          <dd>{e.ruc}</dd>
        </div>
        <div>
          <dt>Fecha de emisión</dt>
          <dd>{fecha(c.fecha)}</dd>
        </div>
        <div>
          <dt>Forma de pago</dt>
          <dd>{e.creditoDias ? `Crédito ${e.creditoDias} días, vence ${fecha(c.vence)}` : 'Contado'}</dd>
        </div>
        <div>
          <dt>Referencia</dt>
          <dd>
            {codigoOT(o.numero)}, placa {db.vehiculos.find((v) => v.id === o.vehiculoId)?.placa}
          </dd>
        </div>
      </dl>
      <TablaItems items={itemsAprobados(o)} totales={{ subtotal: c.subtotal, igv: c.igv, total: c.total }} />
      <p className="hoja-nota">
        Documento de control interno. {c.envioSunat === 'enviado' ? 'Registrado como enviado a SUNAT.' : 'Pendiente de envío a SUNAT a través del proveedor de facturación electrónica.'}
      </p>
    </Hoja>
  )
}
