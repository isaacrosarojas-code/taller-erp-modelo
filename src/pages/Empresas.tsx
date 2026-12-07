import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useDb } from '../store'
import { Badge, Boton, Dato, EstadoBadge, Modal, PageHeader, Seccion, Tabla, Vacio } from '../components/ui'
import { FormEmpresa, FormVehiculo } from '../components/Formularios'
import { exposicionEmpresa, saldoComprobante, totalesOrden, vencido } from '../lib/calc'
import { codigoComprobante, codigoOT, fecha, money, num } from '../lib/format'

export default function Empresas() {
  const { db } = useDb()
  const nav = useNavigate()
  const [nueva, setNueva] = useState(false)
  return (
    <>
      <PageHeader
        titulo="Empresas"
        detalle="Clientes con flota: contacto autorizado, condición de pago y límite de crédito"
        acciones={
          <Boton variante="principal" icono={<Plus size={18} />} onClick={() => setNueva(true)}>
            Nueva empresa
          </Boton>
        }
      />
      <Tabla>
        <thead>
          <tr>
            <th>Empresa</th>
            <th>RUC</th>
            <th>Condición</th>
            <th className="num">Vehículos</th>
            <th className="num">Deuda</th>
            <th className="num">Límite</th>
          </tr>
        </thead>
        <tbody>
          {db.empresas.map((e) => {
            const x = exposicionEmpresa(db, e.id)
            const sobre = e.limiteCredito > 0 && x.total >= e.limiteCredito
            return (
              <tr key={e.id} className="fila-link" onClick={() => nav(`/empresas/${e.id}`)}>
                <td data-label="Empresa">
                  <Link to={`/empresas/${e.id}`} onClick={(ev) => ev.stopPropagation()}>
                    {e.razonSocial}
                  </Link>
                </td>
                <td data-label="RUC">{e.ruc}</td>
                <td data-label="Condición">{e.creditoDias ? `${e.creditoDias} días` : 'Contado'}</td>
                <td data-label="Vehículos" className="num">
                  {db.vehiculos.filter((v) => v.empresaId === e.id).length}
                </td>
                <td data-label="Deuda" className={`num ${x.vencido > 0 || sobre ? 'texto-peligro' : ''}`}>
                  {money(x.total)}
                  {x.vencido > 0 && <span className="texto-sec"> ({money(x.vencido)} vencido)</span>}
                </td>
                <td data-label="Límite" className="num">
                  {e.limiteCredito ? money(e.limiteCredito) : 'Sin límite'}
                </td>
              </tr>
            )
          })}
        </tbody>
      </Tabla>
      <Modal abierto={nueva} titulo="Nueva empresa" onCerrar={() => setNueva(false)}>
        <FormEmpresa
          onListo={(id) => {
            setNueva(false)
            nav(`/empresas/${id}`)
          }}
        />
      </Modal>
    </>
  )
}

export function EmpresaDetalle() {
  const { id } = useParams()
  const { db } = useDb()
  const nav = useNavigate()
  const [editar, setEditar] = useState(false)
  const [vehiculo, setVehiculo] = useState(false)
  const e = db.empresas.find((x) => x.id === id)
  if (!e) return <Vacio titulo="Empresa no encontrada" />
  const x = exposicionEmpresa(db, e.id)
  const vehiculos = db.vehiculos.filter((v) => v.empresaId === e.id)
  const ordenes = db.ordenes.filter((o) => o.empresaId === e.id).sort((a, b) => b.numero - a.numero)
  const comprobantes = db.comprobantes.filter((c) => c.empresaId === e.id)
  const usado = e.limiteCredito > 0 ? Math.min(100, (x.total / e.limiteCredito) * 100) : 0

  return (
    <>
      <PageHeader titulo={e.razonSocial} detalle={`RUC ${e.ruc}`} acciones={<Boton onClick={() => setEditar(true)}>Editar empresa</Boton>} />
      <div className="kpis">
        <div className="kpi">
          <span>Facturado por cobrar</span>
          <strong>{money(x.facturado)}</strong>
        </div>
        <div className="kpi">
          <span>Aprobado sin facturar</span>
          <strong>{money(x.enCurso)}</strong>
        </div>
        <div className="kpi">
          <span>Vencido</span>
          <strong className={x.vencido ? 'texto-peligro' : ''}>{money(x.vencido)}</strong>
        </div>
        <div className="kpi">
          <span>Crédito usado</span>
          <strong className={usado >= 100 ? 'texto-peligro' : ''}>{e.limiteCredito ? `${usado.toFixed(0)} %` : 'Sin límite'}</strong>
          {e.limiteCredito > 0 && (
            <span className="barra" aria-hidden>
              <span style={{ width: `${usado}%` }} className={usado >= 100 ? 'barra-peligro' : usado >= 80 ? 'barra-aviso' : ''} />
            </span>
          )}
        </div>
      </div>
      <Seccion titulo="Datos">
        <dl className="datos">
          <Dato etiqueta="Contacto autorizado">{e.contacto}</Dato>
          <Dato etiqueta="Teléfono">{e.telefono || '—'}</Dato>
          <Dato etiqueta="Correo">{e.email || '—'}</Dato>
          <Dato etiqueta="Condición de pago">{e.creditoDias ? `Crédito ${e.creditoDias} días` : 'Contado'}</Dato>
          <Dato etiqueta="Límite de crédito">{e.limiteCredito ? money(e.limiteCredito) : 'Sin límite'}</Dato>
        </dl>
      </Seccion>
      <Seccion titulo={`Flota (${vehiculos.length})`} acciones={<Boton icono={<Plus size={16} />} onClick={() => setVehiculo(true)}>Agregar vehículo</Boton>}>
        <Tabla className="tabla-compacta">
          <thead>
            <tr>
              <th>Placa</th>
              <th>Vehículo</th>
              <th className="num">Km</th>
              <th className="num">OT</th>
            </tr>
          </thead>
          <tbody>
            {vehiculos.map((v) => (
              <tr key={v.id} className="fila-link" onClick={() => nav(`/vehiculos/${v.id}`)}>
                <td data-label="Placa">
                  <span className="placa">{v.placa}</span>
                </td>
                <td data-label="Vehículo">
                  {v.marca} {v.modelo} {v.anio}
                </td>
                <td data-label="Km" className="num">
                  {num(v.km)}
                </td>
                <td data-label="OT" className="num">
                  {db.ordenes.filter((o) => o.vehiculoId === v.id).length}
                </td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      </Seccion>
      <Seccion titulo="Órdenes de trabajo">
        {ordenes.length === 0 ? (
          <p className="texto-sec">Todavía no tiene órdenes.</p>
        ) : (
          <Tabla className="tabla-compacta">
            <thead>
              <tr>
                <th>OT</th>
                <th>Placa</th>
                <th>Ingreso</th>
                <th>Estado</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {ordenes.map((o) => (
                <tr key={o.id} className="fila-link" onClick={() => nav(`/ordenes/${o.id}`)}>
                  <td data-label="OT">{codigoOT(o.numero)}</td>
                  <td data-label="Placa">{db.vehiculos.find((v) => v.id === o.vehiculoId)?.placa}</td>
                  <td data-label="Ingreso">{fecha(o.fechaIngreso)}</td>
                  <td data-label="Estado">
                    <EstadoBadge estado={o.estado} />
                  </td>
                  <td data-label="Total" className="num">
                    {money(totalesOrden(o, db.taller.igv).total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        )}
      </Seccion>
      <Seccion titulo="Facturas">
        {comprobantes.length === 0 ? (
          <p className="texto-sec">Sin facturas emitidas.</p>
        ) : (
          <Tabla className="tabla-compacta">
            <thead>
              <tr>
                <th>Comprobante</th>
                <th>Emisión</th>
                <th>Vence</th>
                <th className="num">Total</th>
                <th className="num">Saldo</th>
              </tr>
            </thead>
            <tbody>
              {comprobantes.map((c) => {
                const s = saldoComprobante(db, c)
                return (
                  <tr key={c.id}>
                    <td data-label="Comprobante">
                      <Link to={`/imprimir/factura/${c.id}`} target="_blank">
                        {codigoComprobante(c.serie, c.numero)}
                      </Link>
                    </td>
                    <td data-label="Emisión">{fecha(c.fecha)}</td>
                    <td data-label="Vence">
                      {fecha(c.vence)} {vencido(db, c) && <Badge tono="peligro">Vencida</Badge>}
                    </td>
                    <td data-label="Total" className="num">
                      {money(c.total)}
                    </td>
                    <td data-label="Saldo" className="num">
                      {s > 0 ? money(s) : <Badge tono="ok">Pagada</Badge>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </Tabla>
        )}
      </Seccion>
      <Modal abierto={editar} titulo="Editar empresa" onCerrar={() => setEditar(false)}>
        <FormEmpresa inicial={e} onListo={() => setEditar(false)} />
      </Modal>
      <Modal abierto={vehiculo} titulo="Agregar vehículo" onCerrar={() => setVehiculo(false)}>
        <FormVehiculo empresaId={e.id} onListo={() => setVehiculo(false)} />
      </Modal>
    </>
  )
}
