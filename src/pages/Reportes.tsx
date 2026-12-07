import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Download } from 'lucide-react'
import { useDb } from '../store'
import { Boton, PageHeader, Seccion, Tabla, Vacio } from '../components/ui'
import { costosOrden, horasTarea } from '../lib/calc'
import { codigoOT, fecha, horas, money, num } from '../lib/format'

type Periodo = 'mes' | 'anterior' | '90' | 'todo'

const rango = (p: Periodo): [number, number] => {
  const hoy = new Date()
  if (p === 'mes') return [new Date(hoy.getFullYear(), hoy.getMonth(), 1).getTime(), Infinity]
  if (p === 'anterior') return [new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1).getTime(), new Date(hoy.getFullYear(), hoy.getMonth(), 1).getTime()]
  if (p === '90') return [Date.now() - 90 * 86_400_000, Infinity]
  return [0, Infinity]
}

const csv = (filas: (string | number)[][]) =>
  filas.map((f) => f.map((c) => (typeof c === 'number' ? c.toFixed(2) : `"${String(c).replace(/"/g, '""')}"`)).join(';')).join('\n')

export default function Reportes() {
  const { db } = useDb()
  const [periodo, setPeriodo] = useState<Periodo>('90')
  const [desde, hasta] = rango(periodo)
  const enRango = (iso?: string) => Boolean(iso) && new Date(iso!).getTime() >= desde && new Date(iso!).getTime() < hasta

  // Una OT cuenta en el periodo en que se entregó
  const entregadas = db.ordenes.filter((o) => o.entrega && enRango(o.entrega.fecha))
  const filas = entregadas.map((o) => ({ o, k: costosOrden(db, o) }))
  const venta = filas.reduce((s, f) => s + f.k.venta, 0)
  const costo = filas.reduce((s, f) => s + f.k.costo, 0)
  const hReal = filas.reduce((s, f) => s + f.k.horasReales, 0)
  const hEst = filas.reduce((s, f) => s + f.k.horasEstimadas, 0)
  const dias = entregadas.reduce((s, o) => s + (new Date(o.entrega!.fecha).getTime() - new Date(o.fechaIngreso).getTime()) / 86_400_000, 0)
  const cobrado = db.pagos.filter((p) => enRango(p.fecha)).reduce((s, p) => s + p.monto, 0)

  const porEmpresa = db.empresas
    .map((e) => {
      const f = filas.filter((x) => x.o.empresaId === e.id)
      return { e, n: f.length, venta: f.reduce((s, x) => s + x.k.venta, 0), margen: f.reduce((s, x) => s + x.k.margen, 0) }
    })
    .filter((x) => x.n > 0)
    .sort((a, b) => b.venta - a.venta)

  const porMecanico = db.mecanicos
    .map((m) => {
      let h = 0
      for (const o of db.ordenes)
        for (const t of o.tareas.filter((x) => x.mecanicoId === m.id)) h += horasTarea({ ...t, registros: t.registros.filter((r) => enRango(r.inicio)) })
      return { m, h }
    })
    .filter((x) => x.h > 0)

  const descargar = () => {
    const contenido = csv([
      ['OT', 'Placa', 'Empresa', 'Ingreso', 'Entrega', 'Venta sin IGV', 'Costo repuestos', 'Costo mano de obra', 'Ganancia', 'Horas estimadas', 'Horas reales'],
      ...filas.map(({ o, k }) => [
        codigoOT(o.numero),
        db.vehiculos.find((v) => v.id === o.vehiculoId)?.placa ?? '',
        db.empresas.find((e) => e.id === o.empresaId)?.razonSocial ?? '',
        fecha(o.fechaIngreso),
        fecha(o.entrega?.fecha),
        k.venta,
        k.repuestos,
        k.manoObra,
        k.margen,
        k.horasEstimadas,
        k.horasReales,
      ]),
    ])
    const url = URL.createObjectURL(new Blob(['﻿' + contenido], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `rentabilidad-ot-${periodo}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <>
      <PageHeader
        titulo="Reportes"
        detalle="Rentabilidad, horas y costos de las OT entregadas en el periodo"
        acciones={
          <>
            <select aria-label="Periodo" value={periodo} onChange={(e) => setPeriodo(e.target.value as Periodo)}>
              <option value="mes">Este mes</option>
              <option value="anterior">Mes anterior</option>
              <option value="90">Últimos 90 días</option>
              <option value="todo">Todo</option>
            </select>
            <Boton icono={<Download size={16} />} onClick={descargar} disabled={filas.length === 0}>
              Descargar Excel (CSV)
            </Boton>
          </>
        }
      />
      <div className="kpis">
        <div className="kpi">
          <span>Venta sin IGV</span>
          <strong>{money(venta)}</strong>
        </div>
        <div className="kpi">
          <span>Ganancia</span>
          <strong>
            {money(venta - costo)} <small>{venta ? `${(((venta - costo) / venta) * 100).toFixed(0)} %` : ''}</small>
          </strong>
        </div>
        <div className="kpi">
          <span>Cobrado</span>
          <strong>{money(cobrado)}</strong>
        </div>
        <div className="kpi">
          <span>OT entregadas</span>
          <strong>{num(entregadas.length)}</strong>
        </div>
        <div className="kpi">
          <span>Ticket promedio</span>
          <strong>{money(entregadas.length ? venta / entregadas.length : 0)}</strong>
        </div>
        <div className="kpi">
          <span>Días promedio en taller</span>
          <strong>{entregadas.length ? (dias / entregadas.length).toFixed(1) : '0'}</strong>
        </div>
        <div className="kpi">
          <span>Horas reales vs estimadas</span>
          <strong className={hReal > hEst ? 'texto-peligro' : ''}>
            {horas(hReal)} / {horas(hEst)}
          </strong>
        </div>
      </div>

      <Seccion titulo="Rentabilidad por OT">
        {filas.length === 0 ? (
          <Vacio titulo="No hay OT entregadas en este periodo" texto="Elige otro periodo arriba." />
        ) : (
          <Tabla className="tabla-compacta">
            <thead>
              <tr>
                <th>OT</th>
                <th>Placa</th>
                <th className="num">Venta</th>
                <th className="num">Repuestos</th>
                <th className="num">Mano de obra</th>
                <th className="num">Ganancia</th>
                <th className="num">Horas</th>
              </tr>
            </thead>
            <tbody>
              {filas.map(({ o, k }) => (
                <tr key={o.id}>
                  <td data-label="OT">
                    <Link to={`/ordenes/${o.id}`}>{codigoOT(o.numero)}</Link>
                  </td>
                  <td data-label="Placa">{db.vehiculos.find((v) => v.id === o.vehiculoId)?.placa}</td>
                  <td data-label="Venta" className="num">
                    {money(k.venta)}
                  </td>
                  <td data-label="Repuestos" className="num">
                    {money(k.repuestos)}
                  </td>
                  <td data-label="Mano de obra" className="num">
                    {money(k.manoObra)}
                  </td>
                  <td data-label="Ganancia" className={`num ${k.margen < 0 ? 'texto-peligro' : ''}`}>
                    {money(k.margen)} <span className="texto-sec">{k.margenPct.toFixed(0)} %</span>
                  </td>
                  <td data-label="Horas" className={`num ${k.horasReales > k.horasEstimadas ? 'texto-peligro' : ''}`}>
                    {horas(k.horasReales)} / {horas(k.horasEstimadas)}
                  </td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        )}
      </Seccion>

      <div className="tablero-grid">
        <Seccion titulo="Por empresa">
          {porEmpresa.length === 0 ? (
            <p className="texto-sec">Sin datos en el periodo.</p>
          ) : (
            <Tabla className="tabla-compacta">
              <thead>
                <tr>
                  <th>Empresa</th>
                  <th className="num">OT</th>
                  <th className="num">Venta</th>
                  <th className="num">Ganancia</th>
                </tr>
              </thead>
              <tbody>
                {porEmpresa.map((x) => (
                  <tr key={x.e.id}>
                    <td data-label="Empresa">{x.e.razonSocial}</td>
                    <td data-label="OT" className="num">
                      {x.n}
                    </td>
                    <td data-label="Venta" className="num">
                      {money(x.venta)}
                    </td>
                    <td data-label="Ganancia" className="num">
                      {money(x.margen)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Tabla>
          )}
        </Seccion>
        <Seccion titulo="Horas por mecánico">
          {porMecanico.length === 0 ? (
            <p className="texto-sec">Sin horas registradas en el periodo.</p>
          ) : (
            <ul className="barras">
              {porMecanico.map((x) => {
                const max = Math.max(...porMecanico.map((y) => y.h))
                return (
                  <li key={x.m.id}>
                    <span>{x.m.nombre}</span>
                    <span className="barra" aria-hidden>
                      <span style={{ width: `${(x.h / max) * 100}%` }} />
                    </span>
                    <span className="num">{horas(x.h)}</span>
                  </li>
                )
              })}
            </ul>
          )}
        </Seccion>
      </div>
    </>
  )
}
