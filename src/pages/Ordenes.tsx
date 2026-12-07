import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { useDb } from '../store'
import { Boton, EstadoBadge, PageHeader, Tabla, Vacio } from '../components/ui'
import { ETIQUETA, totalesOrden } from '../lib/calc'
import { codigoOT, fecha, money } from '../lib/format'
import type { Estado } from '../types'

const FILTROS: (Estado | 'abiertas' | 'todas')[] = ['abiertas', 'diagnostico', 'cotizacion', 'espera', 'ejecucion', 'calidad', 'entrega', 'cobranza', 'cerrada', 'anulada', 'todas']

export default function Ordenes() {
  const { db } = useDb()
  const nav = useNavigate()
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]>('abiertas')
  const [buscar, setBuscar] = useState('')

  const q = buscar.trim().toLowerCase()
  const lista = db.ordenes
    .filter((o) => (filtro === 'todas' ? true : filtro === 'abiertas' ? !['cerrada', 'anulada'].includes(o.estado) : o.estado === filtro))
    .filter((o) => {
      if (!q) return true
      const v = db.vehiculos.find((x) => x.id === o.vehiculoId)
      const e = db.empresas.find((x) => x.id === o.empresaId)
      return [codigoOT(o.numero), v?.placa, e?.razonSocial, o.conductor, o.motivo].some((t) => t?.toLowerCase().includes(q))
    })
    .sort((a, b) => b.numero - a.numero)

  return (
    <>
      <PageHeader
        titulo="Órdenes de trabajo"
        detalle="Cada vehículo que entra al taller tiene una OT"
        acciones={
          <Boton variante="principal" icono={<Plus size={18} />} onClick={() => nav('/ordenes/nueva')}>
            Nueva OT
          </Boton>
        }
      />
      <div className="filtros">
        <label className="buscador">
          <Search size={16} />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar por OT, placa, empresa o conductor" aria-label="Buscar órdenes" />
        </label>
        <select value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)} aria-label="Filtrar por estado">
          {FILTROS.map((f) => (
            <option key={f} value={f}>
              {f === 'abiertas' ? 'Abiertas' : f === 'todas' ? 'Todas' : ETIQUETA[f]}
            </option>
          ))}
        </select>
      </div>
      {lista.length === 0 ? (
        <Vacio titulo="No hay órdenes con ese filtro" texto="Cambia el filtro o registra un vehículo nuevo." />
      ) : (
        <Tabla>
          <thead>
            <tr>
              <th>OT</th>
              <th>Vehículo</th>
              <th>Empresa</th>
              <th>Ingreso</th>
              <th>Estado</th>
              <th className="num">Total aprobado</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((o) => {
              const v = db.vehiculos.find((x) => x.id === o.vehiculoId)
              return (
                <tr key={o.id} className="fila-link" onClick={() => nav(`/ordenes/${o.id}`)}>
                  <td data-label="OT">
                    <Link to={`/ordenes/${o.id}`} onClick={(e) => e.stopPropagation()}>
                      {codigoOT(o.numero)}
                    </Link>
                  </td>
                  <td data-label="Vehículo">
                    <span className="placa">{v?.placa}</span> {v?.marca} {v?.modelo}
                  </td>
                  <td data-label="Empresa">{db.empresas.find((x) => x.id === o.empresaId)?.razonSocial}</td>
                  <td data-label="Ingreso">{fecha(o.fechaIngreso)}</td>
                  <td data-label="Estado">
                    <EstadoBadge estado={o.estado} />
                  </td>
                  <td data-label="Total aprobado" className="num">
                    {money(totalesOrden(o, db.taller.igv).total)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </Tabla>
      )}
    </>
  )
}
