import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useDb } from '../store'
import { Badge, Boton, Campo, Modal, PageHeader, Seccion, Tabla } from '../components/ui'
import { moverRepuesto } from '../lib/acciones'
import { codigoOT, fechaHora, money, num, uid } from '../lib/format'
import type { Repuesto } from '../types'

const NOMBRE_MOV = { ingreso: 'Ingreso', salida: 'Salida a OT', devolucion: 'Devolución', ajuste: 'Ajuste' }

export default function Almacen() {
  const { db, hacer } = useDb()
  const [mov, setMov] = useState<{ repuestoId: string; tipo: 'ingreso' | 'ajuste'; cantidad: number; costo: number; nota: string } | null>(null)
  const [editar, setEditar] = useState<Repuesto | null>(null)
  const valor = db.repuestos.reduce((s, r) => s + r.stock * r.costo, 0)

  const guardarRepuesto = () => {
    if (!editar) return
    const r = editar
    const ok = hacer((d) => {
      const faltan = [
        !r.codigo.trim() && 'Escribe el código',
        !r.nombre.trim() && 'Escribe el nombre',
        d.repuestos.some((x) => x.codigo === r.codigo && x.id !== r.id) && 'Ya existe un repuesto con ese código',
        r.precio < r.costo && 'El precio de venta es menor al costo',
      ].filter(Boolean)
      if (faltan.length) throw new Error(faltan.join('\n'))
      const i = d.repuestos.findIndex((x) => x.id === r.id)
      if (i >= 0) d.repuestos[i] = { ...r, stock: d.repuestos[i].stock }
      else d.repuestos.push({ ...r, id: uid(), stock: 0 })
    }, 'Repuesto guardado')
    if (ok) setEditar(null)
  }

  return (
    <>
      <PageHeader
        titulo="Almacén"
        detalle={`${db.repuestos.length} repuestos, valorizado en ${money(valor)} al costo`}
        acciones={
          <Boton variante="principal" icono={<Plus size={18} />} onClick={() => setEditar({ id: '', codigo: '', nombre: '', unidad: 'und', costo: 0, precio: 0, stock: 0, stockMinimo: 1 })}>
            Nuevo repuesto
          </Boton>
        }
      />
      <Tabla>
        <thead>
          <tr>
            <th>Código</th>
            <th>Repuesto</th>
            <th className="num">Stock</th>
            <th className="num">Costo</th>
            <th className="num">Precio</th>
            <th aria-label="Acciones" />
          </tr>
        </thead>
        <tbody>
          {db.repuestos.map((r) => (
            <tr key={r.id}>
              <td data-label="Código">{r.codigo}</td>
              <td data-label="Repuesto">{r.nombre}</td>
              <td data-label="Stock" className="num">
                {num(r.stock)} {r.unidad} {r.stock <= r.stockMinimo && <Badge tono="peligro">Bajo</Badge>}
              </td>
              <td data-label="Costo" className="num">
                {money(r.costo)}
              </td>
              <td data-label="Precio" className="num">
                {money(r.precio)}
              </td>
              <td className="acciones-celda">
                <Boton onClick={() => setMov({ repuestoId: r.id, tipo: 'ingreso', cantidad: 1, costo: r.costo, nota: '' })}>Ingreso</Boton>
                <Boton variante="texto" onClick={() => setMov({ repuestoId: r.id, tipo: 'ajuste', cantidad: 0, costo: r.costo, nota: '' })}>
                  Ajuste
                </Boton>
                <Boton variante="texto" onClick={() => setEditar(r)}>
                  Editar
                </Boton>
              </td>
            </tr>
          ))}
        </tbody>
      </Tabla>

      <Seccion titulo="Últimos movimientos">
        <Tabla className="tabla-compacta">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Repuesto</th>
              <th>Tipo</th>
              <th className="num">Cantidad</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            {db.movimientos.slice(0, 60).map((m) => {
              const r = db.repuestos.find((x) => x.id === m.repuestoId)
              const o = db.ordenes.find((x) => x.id === m.otId)
              const signo = m.tipo === 'salida' || (m.tipo === 'ajuste' && m.cantidad < 0) ? '−' : '+'
              return (
                <tr key={m.id}>
                  <td data-label="Fecha">{fechaHora(m.fecha)}</td>
                  <td data-label="Repuesto">{r?.nombre}</td>
                  <td data-label="Tipo">{NOMBRE_MOV[m.tipo]}</td>
                  <td data-label="Cantidad" className="num">
                    {signo}
                    {Math.abs(m.cantidad)} {r?.unidad}
                  </td>
                  <td data-label="Detalle">{o ? <Link to={`/ordenes/${o.id}`}>{codigoOT(o.numero)}</Link> : m.nota}</td>
                </tr>
              )
            })}
          </tbody>
        </Tabla>
      </Seccion>

      <Modal
        abierto={Boolean(mov)}
        titulo={mov?.tipo === 'ingreso' ? 'Ingreso de mercadería' : 'Ajuste de inventario'}
        onCerrar={() => setMov(null)}
        pie={
          <Boton
            variante="principal"
            onClick={() =>
              mov &&
              hacer((d) => moverRepuesto(d, mov.repuestoId, mov.tipo, mov.cantidad, mov.nota || (mov.tipo === 'ingreso' ? 'Compra' : ''), undefined, mov.costo), 'Movimiento registrado') &&
              setMov(null)
            }
          >
            Registrar {mov?.tipo === 'ingreso' ? 'ingreso' : 'ajuste'}
          </Boton>
        }
      >
        {mov && (
          <div className="form-grid">
            <p className="campo-completo">{db.repuestos.find((r) => r.id === mov.repuestoId)?.nombre}</p>
            <Campo etiqueta={mov.tipo === 'ingreso' ? 'Cantidad que ingresa' : 'Cantidad (+ suma, − resta)'}>
              <input type="number" value={mov.cantidad} onChange={(e) => setMov({ ...mov, cantidad: Number(e.target.value) })} />
            </Campo>
            {mov.tipo === 'ingreso' && (
              <Campo etiqueta="Costo unitario S/" ayuda="Se recalcula el costo promedio">
                <input type="number" min={0} step={0.01} value={mov.costo} onChange={(e) => setMov({ ...mov, costo: Number(e.target.value) })} />
              </Campo>
            )}
            <Campo etiqueta={mov.tipo === 'ingreso' ? 'Proveedor o guía' : 'Motivo del ajuste'} ancho="completo">
              <input value={mov.nota} onChange={(e) => setMov({ ...mov, nota: e.target.value })} />
            </Campo>
          </div>
        )}
      </Modal>

      <Modal abierto={Boolean(editar)} titulo={editar?.id ? 'Editar repuesto' : 'Nuevo repuesto'} onCerrar={() => setEditar(null)} pie={<Boton variante="principal" onClick={guardarRepuesto}>Guardar repuesto</Boton>}>
        {editar && (
          <div className="form-grid">
            <Campo etiqueta="Código">
              <input value={editar.codigo} onChange={(e) => setEditar({ ...editar, codigo: e.target.value.toUpperCase() })} />
            </Campo>
            <Campo etiqueta="Nombre">
              <input value={editar.nombre} onChange={(e) => setEditar({ ...editar, nombre: e.target.value })} />
            </Campo>
            <Campo etiqueta="Unidad">
              <select value={editar.unidad} onChange={(e) => setEditar({ ...editar, unidad: e.target.value })}>
                {['und', 'jgo', 'kit', 'gal', 'lt', 'm'].map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </Campo>
            <Campo etiqueta="Costo S/">
              <input type="number" min={0} step={0.01} value={editar.costo} onChange={(e) => setEditar({ ...editar, costo: Number(e.target.value) })} />
            </Campo>
            <Campo etiqueta="Precio de venta S/">
              <input type="number" min={0} step={0.01} value={editar.precio} onChange={(e) => setEditar({ ...editar, precio: Number(e.target.value) })} />
            </Campo>
            <Campo etiqueta="Stock mínimo" ayuda="Avisa en el tablero al llegar a este número">
              <input type="number" min={0} value={editar.stockMinimo} onChange={(e) => setEditar({ ...editar, stockMinimo: Number(e.target.value) })} />
            </Campo>
            {!editar.id && <p className="campo-ayuda campo-completo">El stock empieza en 0. Registra un ingreso para sumarlo.</p>}
          </div>
        )}
      </Modal>
    </>
  )
}
