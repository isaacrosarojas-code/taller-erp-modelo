import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { useDb } from '../store'
import { Boton, Dato, EstadoBadge, Modal, PageHeader, Seccion, Tabla, Vacio } from '../components/ui'
import { FormVehiculo } from '../components/Formularios'
import { costosOrden, itemsAprobados, totalesOrden } from '../lib/calc'
import { codigoOT, fecha, money, num } from '../lib/format'

export default function Vehiculos() {
  const { db } = useDb()
  const nav = useNavigate()
  const [buscar, setBuscar] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const q = buscar.trim().toLowerCase().replace('-', '')
  const lista = db.vehiculos.filter((v) =>
    !q ? true : [v.placa.replace('-', ''), v.vin, v.marca, v.modelo, db.empresas.find((e) => e.id === v.empresaId)?.razonSocial].some((t) => t?.toLowerCase().includes(q)),
  )
  return (
    <>
      <PageHeader
        titulo="Vehículos"
        detalle="Historial completo de cada unidad por placa"
        acciones={
          <Boton variante="principal" icono={<Plus size={18} />} onClick={() => setNuevo(true)}>
            Nuevo vehículo
          </Boton>
        }
      />
      <div className="filtros">
        <label className="buscador">
          <Search size={16} />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por placa, VIN, marca o empresa" aria-label="Buscar vehículos" />
        </label>
      </div>
      {lista.length === 0 ? (
        <Vacio titulo="No hay vehículos con esa búsqueda" />
      ) : (
        <Tabla>
          <thead>
            <tr>
              <th>Placa</th>
              <th>Vehículo</th>
              <th>Empresa</th>
              <th className="num">Km</th>
              <th>Última visita</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((v) => {
              const ultima = db.ordenes.filter((o) => o.vehiculoId === v.id).sort((a, b) => b.fechaIngreso.localeCompare(a.fechaIngreso))[0]
              return (
                <tr key={v.id} className="fila-link" onClick={() => nav(`/vehiculos/${v.id}`)}>
                  <td data-label="Placa">
                    <Link to={`/vehiculos/${v.id}`} onClick={(e) => e.stopPropagation()} className="placa">
                      {v.placa}
                    </Link>
                  </td>
                  <td data-label="Vehículo">
                    {v.marca} {v.modelo} {v.anio}
                  </td>
                  <td data-label="Empresa">{db.empresas.find((e) => e.id === v.empresaId)?.razonSocial}</td>
                  <td data-label="Km" className="num">
                    {num(v.km)}
                  </td>
                  <td data-label="Última visita">{ultima ? fecha(ultima.fechaIngreso) : 'Nunca'}</td>
                </tr>
              )
            })}
          </tbody>
        </Tabla>
      )}
      <Modal abierto={nuevo} titulo="Nuevo vehículo" onCerrar={() => setNuevo(false)}>
        <FormVehiculo
          onListo={(id) => {
            setNuevo(false)
            nav(`/vehiculos/${id}`)
          }}
        />
      </Modal>
    </>
  )
}

export function VehiculoDetalle() {
  const { id } = useParams()
  const { db } = useDb()
  const nav = useNavigate()
  const [editar, setEditar] = useState(false)
  const v = db.vehiculos.find((x) => x.id === id)
  if (!v) return <Vacio titulo="Vehículo no encontrado" />
  const emp = db.empresas.find((e) => e.id === v.empresaId)
  const ordenes = db.ordenes.filter((o) => o.vehiculoId === v.id).sort((a, b) => b.fechaIngreso.localeCompare(a.fechaIngreso))
  const validas = ordenes.filter((o) => o.estado !== 'anulada')
  const gastado = validas.reduce((s, o) => s + totalesOrden(o, db.taller.igv).total, 0)
  const horasTaller = validas.reduce((s, o) => s + costosOrden(db, o).horasReales, 0)

  return (
    <>
      <PageHeader
        titulo={<span className="placa placa-grande">{v.placa}</span>}
        detalle={
          <>
            {v.marca} {v.modelo} {v.anio}, de <Link to={`/empresas/${emp?.id}`}>{emp?.razonSocial}</Link>
          </>
        }
        acciones={
          <>
            <Boton onClick={() => setEditar(true)}>Editar</Boton>
            <Boton variante="principal" icono={<Plus size={18} />} onClick={() => nav(`/ordenes/nueva?vehiculo=${v.id}`)}>
              Nueva OT
            </Boton>
          </>
        }
      />
      <div className="kpis">
        <div className="kpi">
          <span>Km actual</span>
          <strong>{num(v.km)}</strong>
        </div>
        <div className="kpi">
          <span>Visitas al taller</span>
          <strong>{validas.length}</strong>
        </div>
        <div className="kpi">
          <span>Total facturable</span>
          <strong>{money(gastado)}</strong>
        </div>
        <div className="kpi">
          <span>Horas de taller</span>
          <strong>{horasTaller.toFixed(1)} h</strong>
        </div>
      </div>
      <Seccion titulo="Datos">
        <dl className="datos">
          <Dato etiqueta="VIN">{v.vin || '—'}</Dato>
          <Dato etiqueta="Empresa">{emp?.razonSocial}</Dato>
        </dl>
      </Seccion>
      <Seccion titulo="Historial de servicios">
        {ordenes.length === 0 ? (
          <p className="texto-sec">Esta unidad todavía no ingresó al taller.</p>
        ) : (
          <ol className="linea-tiempo">
            {ordenes.map((o) => (
              <li key={o.id}>
                <div className="linea-cabecera">
                  <Link to={`/ordenes/${o.id}`}>{codigoOT(o.numero)}</Link>
                  <span className="texto-sec">
                    {fecha(o.fechaIngreso)}, {num(o.kmIngreso)} km
                  </span>
                  <EstadoBadge estado={o.estado} />
                </div>
                <p>{o.motivo}</p>
                {o.hallazgos && <p className="texto-sec">Hallazgos: {o.hallazgos}</p>}
                {itemsAprobados(o).length > 0 && (
                  <ul className="lista-simple">
                    {itemsAprobados(o).map((i) => (
                      <li key={i.id}>
                        {i.descripcion} <span className="texto-sec">({i.tipo === 'mano_obra' ? `${i.cantidad} h` : `x${i.cantidad}`})</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        )}
      </Seccion>
      <Modal abierto={editar} titulo="Editar vehículo" onCerrar={() => setEditar(false)}>
        <FormVehiculo inicial={v} onListo={() => setEditar(false)} />
      </Modal>
    </>
  )
}
