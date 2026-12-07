import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDb } from '../store'
import { Badge, PageHeader, Seccion, Tabla, Vacio } from '../components/ui'
import { saldoComprobante, totalesOrden, vencido } from '../lib/calc'
import { codigoComprobante, codigoOT, fecha, money } from '../lib/format'

const diasVencido = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)

export default function Cobranza() {
  const { db } = useDb()
  const [filtro, setFiltro] = useState<'pendientes' | 'vencidas' | 'todas'>('pendientes')

  const lista = db.comprobantes
    .filter((c) => (filtro === 'todas' ? true : filtro === 'vencidas' ? vencido(db, c) : saldoComprobante(db, c) > 0.004))
    .sort((a, b) => a.vence.localeCompare(b.vence))

  const sinFacturar = db.ordenes.filter((o) => ['entrega', 'cobranza'].includes(o.estado) && !o.comprobanteId)

  const antiguedad = db.empresas
    .map((e) => {
      const tramos = { porVencer: 0, d30: 0, d60: 0, mas: 0 }
      for (const c of db.comprobantes.filter((x) => x.empresaId === e.id)) {
        const s = saldoComprobante(db, c)
        if (s <= 0.004) continue
        const dv = diasVencido(c.vence)
        if (dv <= 0) tramos.porVencer += s
        else if (dv <= 30) tramos.d30 += s
        else if (dv <= 60) tramos.d60 += s
        else tramos.mas += s
      }
      return { e, ...tramos, total: tramos.porVencer + tramos.d30 + tramos.d60 + tramos.mas }
    })
    .filter((x) => x.total > 0)

  return (
    <>
      <PageHeader titulo="Cobranza" detalle="Facturas, vencimientos y saldos por empresa" />

      <Seccion titulo="Antigüedad de la deuda">
        {antiguedad.length === 0 ? (
          <p className="texto-sec">Ninguna empresa tiene saldo pendiente.</p>
        ) : (
          <Tabla className="tabla-compacta">
            <thead>
              <tr>
                <th>Empresa</th>
                <th className="num">Por vencer</th>
                <th className="num">1–30 días</th>
                <th className="num">31–60 días</th>
                <th className="num">Más de 60</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {antiguedad.map((x) => (
                <tr key={x.e.id}>
                  <td data-label="Empresa">
                    <Link to={`/empresas/${x.e.id}`}>{x.e.razonSocial}</Link>
                  </td>
                  <td data-label="Por vencer" className="num">
                    {money(x.porVencer)}
                  </td>
                  <td data-label="1–30 días" className={`num ${x.d30 ? 'texto-peligro' : ''}`}>
                    {money(x.d30)}
                  </td>
                  <td data-label="31–60 días" className={`num ${x.d60 ? 'texto-peligro' : ''}`}>
                    {money(x.d60)}
                  </td>
                  <td data-label="Más de 60" className={`num ${x.mas ? 'texto-peligro' : ''}`}>
                    {money(x.mas)}
                  </td>
                  <td data-label="Total" className="num">
                    <strong>{money(x.total)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </Tabla>
        )}
      </Seccion>

      {sinFacturar.length > 0 && (
        <Seccion titulo={`Entregadas sin factura (${sinFacturar.length})`}>
          <ul className="pendientes">
            {sinFacturar.map((o) => (
              <li key={o.id}>
                <Link to={`/ordenes/${o.id}`}>{codigoOT(o.numero)}</Link>
                <span className="texto-sec">
                  {db.empresas.find((e) => e.id === o.empresaId)?.razonSocial}, {money(totalesOrden(o, db.taller.igv).total)}
                </span>
              </li>
            ))}
          </ul>
        </Seccion>
      )}

      <Seccion
        titulo="Facturas"
        acciones={
          <select aria-label="Filtrar facturas" value={filtro} onChange={(e) => setFiltro(e.target.value as typeof filtro)}>
            <option value="pendientes">Con saldo</option>
            <option value="vencidas">Vencidas</option>
            <option value="todas">Todas</option>
          </select>
        }
      >
        {lista.length === 0 ? (
          <Vacio titulo="No hay facturas con ese filtro" />
        ) : (
          <Tabla className="tabla-compacta">
            <thead>
              <tr>
                <th>Comprobante</th>
                <th>Empresa</th>
                <th>OT</th>
                <th>Vence</th>
                <th className="num">Total</th>
                <th className="num">Saldo</th>
                <th>SUNAT</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => {
                const s = saldoComprobante(db, c)
                const o = db.ordenes.find((x) => x.id === c.ordenId)!
                const dv = diasVencido(c.vence)
                return (
                  <tr key={c.id}>
                    <td data-label="Comprobante">
                      <Link to={`/imprimir/factura/${c.id}`} target="_blank">
                        {codigoComprobante(c.serie, c.numero)}
                      </Link>
                    </td>
                    <td data-label="Empresa">{db.empresas.find((e) => e.id === c.empresaId)?.razonSocial}</td>
                    <td data-label="OT">
                      <Link to={`/ordenes/${o.id}`}>{codigoOT(o.numero)}</Link>
                    </td>
                    <td data-label="Vence">
                      {fecha(c.vence)} {vencido(db, c) && <Badge tono="peligro">Vencida hace {dv} d</Badge>}
                    </td>
                    <td data-label="Total" className="num">
                      {money(c.total)}
                    </td>
                    <td data-label="Saldo" className="num">
                      {s > 0.004 ? money(s) : <Badge tono="ok">Pagada</Badge>}
                    </td>
                    <td data-label="SUNAT">{c.envioSunat === 'enviado' ? <Badge tono="ok">Enviado</Badge> : <Badge tono="aviso">Pendiente</Badge>}</td>
                  </tr>
                )
              })}
            </tbody>
          </Tabla>
        )}
      </Seccion>
    </>
  )
}
