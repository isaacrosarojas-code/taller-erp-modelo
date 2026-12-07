import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useDb } from '../../store'
import { Boton, Tabla } from '../../components/ui'
import { agregarItem, quitarItem } from '../../lib/acciones'
import { totalesCotizacion } from '../../lib/calc'
import { horas, money, num } from '../../lib/format'
import type { Orden, TipoItem } from '../../types'

/** Ítems de un presupuesto. Si está en borrador, se pueden agregar y quitar. */
export function ItemsPresupuesto({ o, cotId, editable }: { o: Orden; cotId: string; editable: boolean }) {
  const { db, hacer } = useDb()
  const items = o.items.filter((i) => i.cotizacionId === cotId)
  const t = totalesCotizacion(o, cotId, db.taller.igv)

  const [tipo, setTipo] = useState<TipoItem>('mano_obra')
  const [repuestoId, setRepuestoId] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [cantidad, setCantidad] = useState(1)
  const [precio, setPrecio] = useState(db.taller.tarifaHora)

  const elegirRepuesto = (id: string) => {
    setRepuestoId(id)
    const r = db.repuestos.find((x) => x.id === id)
    if (r) {
      setDescripcion(r.nombre)
      setPrecio(r.precio)
    }
  }
  const agregar = () => {
    const ok = hacer((d) =>
      agregarItem(d, o.id, cotId, { tipo, descripcion, repuestoId: tipo === 'repuesto' && repuestoId ? repuestoId : undefined, cantidad, precioUnit: precio }),
    )
    if (ok) {
      setDescripcion('')
      setRepuestoId('')
      setCantidad(1)
      setPrecio(tipo === 'mano_obra' ? db.taller.tarifaHora : 0)
    }
  }

  return (
    <div className="items">
      {items.length > 0 && (
        <Tabla className="tabla-compacta">
          <thead>
            <tr>
              <th>Concepto</th>
              <th>Tipo</th>
              <th className="num">Cant.</th>
              <th className="num">P. unit.</th>
              <th className="num">Importe</th>
              {editable && <th aria-label="Acciones" />}
            </tr>
          </thead>
          <tbody>
            {items.map((i) => {
              const r = db.repuestos.find((x) => x.id === i.repuestoId)
              return (
                <tr key={i.id}>
                  <td data-label="Concepto">
                    {i.descripcion}
                    {r && <span className="texto-sec"> ({r.codigo})</span>}
                  </td>
                  <td data-label="Tipo">{i.tipo === 'mano_obra' ? 'Mano de obra' : 'Repuesto'}</td>
                  <td data-label="Cant." className="num">
                    {i.tipo === 'mano_obra' ? horas(i.cantidad) : `${num(i.cantidad)} ${r?.unidad ?? ''}`}
                  </td>
                  <td data-label="P. unit." className="num">
                    {money(i.precioUnit)}
                  </td>
                  <td data-label="Importe" className="num">
                    {money(i.cantidad * i.precioUnit)}
                  </td>
                  {editable && (
                    <td className="num">
                      <Boton variante="texto" aria-label={`Quitar ${i.descripcion}`} icono={<Trash2 size={16} />} onClick={() => hacer((d) => quitarItem(d, o.id, i.id))} />
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={4}>Subtotal</td>
              <td className="num">{money(t.subtotal)}</td>
              {editable && <td />}
            </tr>
            <tr>
              <td colSpan={4}>IGV {db.taller.igv} %</td>
              <td className="num">{money(t.igv)}</td>
              {editable && <td />}
            </tr>
            <tr className="fila-total">
              <td colSpan={4}>Total</td>
              <td className="num">{money(t.total)}</td>
              {editable && <td />}
            </tr>
          </tfoot>
        </Tabla>
      )}

      {editable && (
        <div className="item-nuevo">
          <select
            aria-label="Tipo de ítem"
            value={tipo}
            onChange={(e) => {
              const t = e.target.value as TipoItem
              setTipo(t)
              setPrecio(t === 'mano_obra' ? db.taller.tarifaHora : 0)
              setRepuestoId('')
              setDescripcion('')
            }}
          >
            <option value="mano_obra">Mano de obra</option>
            <option value="repuesto">Repuesto</option>
          </select>
          {tipo === 'repuesto' && (
            <select aria-label="Repuesto del almacén" value={repuestoId} onChange={(e) => elegirRepuesto(e.target.value)}>
              <option value="">Repuesto externo (no está en almacén)</option>
              {db.repuestos.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre} (stock {r.stock})
                </option>
              ))}
            </select>
          )}
          <input aria-label="Descripción" placeholder={tipo === 'mano_obra' ? 'Tarea, por ejemplo: Cambio de pastillas' : 'Descripción del repuesto'} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
          <label className="mini">
            <span>{tipo === 'mano_obra' ? 'Horas' : 'Cantidad'}</span>
            <input type="number" min={0} step={tipo === 'mano_obra' ? 0.5 : 1} value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))} />
          </label>
          <label className="mini">
            <span>Precio unit. S/</span>
            <input type="number" min={0} step={0.5} value={precio} onChange={(e) => setPrecio(Number(e.target.value))} />
          </label>
          <Boton icono={<Plus size={16} />} onClick={agregar}>
            Agregar
          </Boton>
        </div>
      )}
    </div>
  )
}
