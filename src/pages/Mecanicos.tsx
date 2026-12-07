import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { useDb } from '../store'
import { Badge, Boton, Campo, Modal, PageHeader, Tabla } from '../components/ui'
import { horasTarea, tareaCorriendo } from '../lib/calc'
import { codigoOT, horas, money, uid } from '../lib/format'
import type { Mecanico } from '../types'

export default function Mecanicos() {
  const { db, hacer } = useDb()
  const [editar, setEditar] = useState<Mecanico | null>(null)

  const desde = new Date()
  desde.setDate(desde.getDate() - 30)
  const resumen = (m: Mecanico) => {
    let h = 0
    let est = 0
    let tareas = 0
    let enCurso: { ot: string; id: string; tarea: string } | null = null
    for (const o of db.ordenes) {
      for (const t of o.tareas.filter((x) => x.mecanicoId === m.id)) {
        const recientes = { ...t, registros: t.registros.filter((r) => new Date(r.inicio) >= desde) }
        if (recientes.registros.length) {
          h += horasTarea(recientes)
          if (t.terminada) {
            est += t.horasEstimadas
            tareas++
          }
        }
        if (tareaCorriendo(t)) enCurso = { ot: codigoOT(o.numero), id: o.id, tarea: t.descripcion }
      }
    }
    return { h, est, tareas, enCurso }
  }

  const guardar = () => {
    if (!editar) return
    const m = editar
    const ok = hacer((d) => {
      if (!m.nombre.trim()) throw new Error('Escribe el nombre')
      if (!(m.costoHora > 0)) throw new Error('El costo por hora debe ser mayor a 0')
      const i = d.mecanicos.findIndex((x) => x.id === m.id)
      if (i >= 0) d.mecanicos[i] = m
      else d.mecanicos.push({ ...m, id: uid() })
    }, 'Mecánico guardado')
    if (ok) setEditar(null)
  }

  return (
    <>
      <PageHeader
        titulo="Mecánicos"
        detalle="Horas trabajadas en los últimos 30 días y costo de mano de obra"
        acciones={
          <Boton variante="principal" icono={<Plus size={18} />} onClick={() => setEditar({ id: '', nombre: '', especialidad: '', costoHora: 25, activo: true })}>
            Nuevo mecánico
          </Boton>
        }
      />
      <Tabla>
        <thead>
          <tr>
            <th>Mecánico</th>
            <th>Ahora</th>
            <th className="num">Horas (30 días)</th>
            <th className="num">Eficiencia</th>
            <th className="num">Costo hora</th>
            <th aria-label="Acciones" />
          </tr>
        </thead>
        <tbody>
          {db.mecanicos.map((m) => {
            const r = resumen(m)
            const ef = r.h > 0 && r.est > 0 ? (r.est / r.h) * 100 : null
            return (
              <tr key={m.id}>
                <td data-label="Mecánico">
                  {m.nombre} <span className="texto-sec">{m.especialidad}</span> {!m.activo && <Badge>Inactivo</Badge>}
                </td>
                <td data-label="Ahora">
                  {r.enCurso ? (
                    <>
                      <Badge tono="info">Trabajando</Badge> <Link to={`/ordenes/${r.enCurso.id}`}>{r.enCurso.ot}</Link>
                    </>
                  ) : (
                    <span className="texto-sec">Libre</span>
                  )}
                </td>
                <td data-label="Horas (30 días)" className="num">
                  {horas(r.h)}
                </td>
                <td data-label="Eficiencia" className={`num ${ef !== null && ef < 85 ? 'texto-peligro' : ''}`} title="Horas estimadas de tareas terminadas entre horas reales">
                  {ef === null ? '—' : `${ef.toFixed(0)} %`}
                </td>
                <td data-label="Costo hora" className="num">
                  {money(m.costoHora)}
                </td>
                <td className="acciones-celda">
                  <Boton variante="texto" onClick={() => setEditar(m)}>
                    Editar
                  </Boton>
                </td>
              </tr>
            )
          })}
        </tbody>
      </Tabla>
      <p className="texto-sec nota-pie">Eficiencia = horas estimadas en el diagnóstico ÷ horas reales registradas. Más de 100 % significa que terminó antes de lo estimado.</p>

      <Modal abierto={Boolean(editar)} titulo={editar?.id ? 'Editar mecánico' : 'Nuevo mecánico'} onCerrar={() => setEditar(null)} pie={<Boton variante="principal" onClick={guardar}>Guardar mecánico</Boton>}>
        {editar && (
          <div className="form-grid">
            <Campo etiqueta="Nombre completo">
              <input value={editar.nombre} onChange={(e) => setEditar({ ...editar, nombre: e.target.value })} />
            </Campo>
            <Campo etiqueta="Especialidad">
              <input value={editar.especialidad} onChange={(e) => setEditar({ ...editar, especialidad: e.target.value })} />
            </Campo>
            <Campo etiqueta="Costo por hora S/" ayuda="Lo que le cuesta al taller (sueldo + cargas)">
              <input type="number" min={0} step={0.5} value={editar.costoHora} onChange={(e) => setEditar({ ...editar, costoHora: Number(e.target.value) })} />
            </Campo>
            <label className="check">
              <input type="checkbox" checked={editar.activo} onChange={(e) => setEditar({ ...editar, activo: e.target.checked })} />
              <span>Activo (aparece para asignar tareas)</span>
            </label>
          </div>
        )}
      </Modal>
    </>
  )
}
