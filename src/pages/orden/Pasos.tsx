import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Pause, Play, Plus, Printer, Square, Undo2 } from 'lucide-react'
import { useDb } from '../../store'
import { Badge, Boton, Campo, Dato, Modal, Tabla } from '../../components/ui'
import { Firma, Fotos } from '../../components/Captura'
import { FormRecepcion } from '../../components/Formularios'
import { ItemsPresupuesto } from './Items'
import * as A from '../../lib/acciones'
import {
  CHECKLIST_CALIDAD,
  CHECKLIST_INGRESO,
  comprobanteDe,
  consumoRepuesto,
  costosOrden,
  horasTarea,
  itemsAprobados,
  pagadoOrden,
  tareaCorriendo,
  totalesOrden,
} from '../../lib/calc'
import { codigoComprobante, fecha, fechaHora, horas, money, num, round2 } from '../../lib/format'
import type { Orden } from '../../types'

/* ---------- 1. Recepción ---------- */

export function PasoRecepcion({ o }: { o: Orden }) {
  const { db, hacer } = useDb()
  const [editar, setEditar] = useState(false)
  const [r, setR] = useState<A.DatosRecepcion>(o)
  const v = db.vehiculos.find((x) => x.id === o.vehiculoId)
  const faltan = CHECKLIST_INGRESO.filter((p) => !o.checklist[p])
  return (
    <>
      <dl className="datos">
        <Dato etiqueta="Vehículo">
          <Link to={`/vehiculos/${v?.id}`}>
            <span className="placa">{v?.placa}</span>
          </Link>{' '}
          {v?.marca} {v?.modelo} {v?.anio}
        </Dato>
        <Dato etiqueta="VIN">{v?.vin || '—'}</Dato>
        <Dato etiqueta="Conductor">
          {o.conductor} {o.telefonoConductor && <span className="texto-sec">({o.telefonoConductor})</span>}
        </Dato>
        <Dato etiqueta="Ingreso">
          {fechaHora(o.fechaIngreso)}, {num(o.kmIngreso)} km
        </Dato>
        <Dato etiqueta="Motivo">{o.motivo}</Dato>
        <Dato etiqueta="Daños al ingresar">{o.danos || 'Ninguno registrado'}</Dato>
        <Dato etiqueta="Checklist">{faltan.length ? `Falta: ${faltan.join(', ')}` : 'Completo'}</Dato>
        <Dato etiqueta="Firma de recepción">
          <img className="firma-img" src={o.firmaRecepcion} alt={`Firma de ${o.firmanteRecepcion}`} />
          <span className="texto-sec">{o.firmanteRecepcion}</span>
        </Dato>
      </dl>
      <Fotos fotos={o.fotosIngreso} soloLectura />
      {o.estado === 'diagnostico' && (
        <div className="form-acciones">
          <Boton
            onClick={() => {
              setR(o)
              setEditar(true)
            }}
          >
            Corregir datos de recepción
          </Boton>
        </div>
      )}
      <Modal
        abierto={editar}
        titulo="Corregir recepción"
        onCerrar={() => setEditar(false)}
        pie={
          <Boton variante="principal" onClick={() => hacer((d) => A.actualizarRecepcion(d, o.id, r), 'Recepción actualizada') && setEditar(false)}>
            Guardar cambios
          </Boton>
        }
      >
        <FormRecepcion valor={r} onCambio={setR} />
      </Modal>
    </>
  )
}

/* ---------- 2. Diagnóstico ---------- */

export function PasoDiagnostico({ o }: { o: Orden }) {
  const { db, hacer } = useDb()
  const activo = o.estado === 'diagnostico'
  const [tecnico, setTecnico] = useState(o.tecnicoDiagnostico)
  const [hallazgos, setHallazgos] = useState(o.hallazgos)
  const [fotos, setFotos] = useState(o.fotosDiagnostico)
  const principal = o.cotizaciones[0]

  if (!activo)
    return (
      <>
        <dl className="datos">
          <Dato etiqueta="Técnico">{o.tecnicoDiagnostico}</Dato>
          <Dato etiqueta="Hallazgos">{o.hallazgos}</Dato>
        </dl>
        <Fotos fotos={o.fotosDiagnostico} soloLectura />
      </>
    )

  const guardar = (d: Parameters<typeof A.guardarDiagnostico>[0]) => A.guardarDiagnostico(d, o.id, tecnico, hallazgos, fotos)

  return (
    <>
      <div className="form-grid">
        <Campo etiqueta="Técnico que inspeccionó">
          <input list="lista-mecanicos" value={tecnico} onChange={(e) => setTecnico(e.target.value)} />
          <datalist id="lista-mecanicos">
            {db.mecanicos.map((m) => (
              <option key={m.id} value={m.nombre} />
            ))}
          </datalist>
        </Campo>
        <Campo etiqueta="Hallazgos" ancho="completo">
          <textarea rows={3} value={hallazgos} onChange={(e) => setHallazgos(e.target.value)} placeholder="Qué encontró el técnico" />
        </Campo>
      </div>
      <div className="campo campo-bloque">
        <span className="campo-etiqueta">Fotos de los hallazgos</span>
        <Fotos fotos={fotos} onCambio={setFotos} />
      </div>
      <h3>Tareas y repuestos requeridos</h3>
      <p className="texto-sec">Esto arma el presupuesto que se enviará a la empresa. Las horas de mano de obra son la estimación del técnico.</p>
      <ItemsPresupuesto o={o} cotId={principal.id} editable />
      <div className="form-acciones">
        <Boton onClick={() => hacer(guardar, 'Diagnóstico guardado')}>Guardar avance</Boton>
        <Boton
          variante="principal"
          onClick={() =>
            hacer((d) => {
              guardar(d)
              A.cerrarDiagnostico(d, o.id)
            }, 'Diagnóstico cerrado. Revisa y envía el presupuesto.')
          }
        >
          Cerrar diagnóstico y pasar a cotización
        </Boton>
      </div>
    </>
  )
}

/* ---------- 3. Cotización ---------- */

const TONO_COT = { borrador: 'neutro', enviada: 'aviso', aprobada: 'ok', rechazada: 'peligro' } as const
const NOMBRE_COT = { borrador: 'Borrador', enviada: 'Esperando respuesta', aprobada: 'Aprobado', rechazada: 'No aprobado' } as const

export function PasoCotizacion({ o }: { o: Orden }) {
  const { db, hacer } = useDb()
  const emp = db.empresas.find((e) => e.id === o.empresaId)!
  const [contacto, setContacto] = useState(emp.contacto)
  const [respuesta, setRespuesta] = useState<{ cotId: string; aprobada: boolean } | null>(null)
  const [por, setPor] = useState(emp.contacto)
  const [nota, setNota] = useState('')

  return (
    <>
      {o.estado === 'espera' && (
        <div className="alerta alerta-peligro">
          <AlertTriangle size={18} />
          <div>
            <strong>Presupuesto no aprobado.</strong> La OT queda en espera. Ajusta el presupuesto según el reclamo o consulta, o anula la OT desde arriba.
            <div className="alerta-acciones">
              <Boton variante="principal" onClick={() => hacer((d) => A.ajustarCotizacion(d, o.id), 'Nuevo presupuesto abierto para ajustar')}>
                Ajustar presupuesto
              </Boton>
            </div>
          </div>
        </div>
      )}
      {o.cotizaciones.map((c) => {
        const tieneItems = o.items.some((i) => i.cotizacionId === c.id)
        if (c.tipo === 'principal' && c.numero === 1 && o.estado === 'diagnostico') return null
        return (
          <article key={c.id} className="cotizacion">
            <div className="cotizacion-cabecera">
              <h3>
                Presupuesto {c.numero}
                {c.tipo === 'adicional' && ' (adicional)'}
              </h3>
              <Badge tono={TONO_COT[c.estado]}>{NOMBRE_COT[c.estado]}</Badge>
              <Link className="btn btn-texto" to={`/imprimir/cotizacion/${o.id}/${c.id}`} target="_blank">
                <Printer size={16} />
                <span>Imprimir</span>
              </Link>
            </div>
            {c.tipo === 'adicional' && <p className="texto-sec">Motivo: {c.motivo}</p>}
            <ItemsPresupuesto o={o} cotId={c.id} editable={c.estado === 'borrador'} />
            {c.fechaEnvio && (
              <ul className="lista-simple texto-sec">
                <li>
                  Enviado a {c.enviadaA}, {fechaHora(c.fechaEnvio)}
                </li>
                {c.fechaRespuesta && (
                  <li>
                    Respondió {c.respuestaPor}, {fechaHora(c.fechaRespuesta)}
                    {c.nota && `: «${c.nota}»`}
                  </li>
                )}
              </ul>
            )}
            {c.estado === 'borrador' && (
              <div className="fila-accion">
                <Campo etiqueta="Enviar al contacto autorizado">
                  <input value={contacto} onChange={(e) => setContacto(e.target.value)} />
                </Campo>
                <Boton variante="principal" disabled={!tieneItems} onClick={() => hacer((d) => A.enviarCotizacion(d, o.id, c.id, contacto), 'Envío registrado')}>
                  Registrar envío
                </Boton>
              </div>
            )}
            {c.estado === 'enviada' && (
              <div className="decision">
                <strong>¿Autorizado por la empresa?</strong>
                <Boton variante="principal" icono={<CheckCircle2 size={16} />} onClick={() => setRespuesta({ cotId: c.id, aprobada: true })}>
                  Sí, aprobado
                </Boton>
                <Boton variante="peligro" onClick={() => setRespuesta({ cotId: c.id, aprobada: false })}>
                  No aprobado
                </Boton>
              </div>
            )}
          </article>
        )
      })}

      <Modal
        abierto={Boolean(respuesta)}
        titulo={respuesta?.aprobada ? 'Registrar aprobación' : 'Registrar rechazo o consulta'}
        onCerrar={() => setRespuesta(null)}
        pie={
          <Boton
            variante={respuesta?.aprobada ? 'principal' : 'peligro'}
            onClick={() => {
              if (!respuesta) return
              const ok = hacer(
                (d) => A.responderCotizacion(d, o.id, respuesta.cotId, respuesta.aprobada, por, nota),
                respuesta.aprobada ? 'Presupuesto aprobado. Ya puedes asignar mecánicos.' : 'Rechazo registrado',
              )
              if (ok) {
                setRespuesta(null)
                setNota('')
              }
            }}
          >
            {respuesta?.aprobada ? 'Confirmar aprobación' : 'Registrar no aprobado'}
          </Boton>
        }
      >
        <div className="form-grid">
          <Campo etiqueta="Respondió por la empresa">
            <input value={por} onChange={(e) => setPor(e.target.value)} />
          </Campo>
          <Campo etiqueta={respuesta?.aprobada ? 'Nota (opcional)' : 'Motivo, reclamo o consulta'} ancho="completo">
            <textarea rows={3} value={nota} onChange={(e) => setNota(e.target.value)} placeholder={respuesta?.aprobada ? 'N.º de orden de compra, condiciones…' : ''} />
          </Campo>
        </div>
      </Modal>

    </>
  )
}

/* ---------- 4. Planificación y ejecución ---------- */

function useReloj(activo: boolean) {
  const [, setT] = useState(0)
  useEffect(() => {
    if (!activo) return
    const i = setInterval(() => setT((x) => x + 1), 30_000)
    return () => clearInterval(i)
  }, [activo])
}

export function PasoEjecucion({ o }: { o: Orden }) {
  const { db, hacer } = useDb()
  const activo = o.estado === 'ejecucion'
  useReloj(o.tareas.some(tareaCorriendo))
  const [nuevaTarea, setNuevaTarea] = useState({ descripcion: '', horas: 1 })
  const [adicional, setAdicional] = useState(false)
  const [motivoAdicional, setMotivoAdicional] = useState('')
  const [extra, setExtra] = useState({ repuestoId: '', cantidad: 1 })

  const repuestosAprobados = itemsAprobados(o).filter((i) => i.tipo === 'repuesto' && i.repuestoId)
  const porRepuesto = new Map<string, number>()
  for (const i of repuestosAprobados) porRepuesto.set(i.repuestoId!, (porRepuesto.get(i.repuestoId!) ?? 0) + i.cantidad)
  const salidosSinPresupuesto = db.movimientos
    .filter((m) => m.otId === o.id && !porRepuesto.has(m.repuestoId))
    .map((m) => m.repuestoId)
  const filasRepuestos = [...new Set([...porRepuesto.keys(), ...salidosSinPresupuesto])]

  return (
    <>
      <h3>Tareas y horas</h3>
      <Tabla className="tabla-compacta">
        <thead>
          <tr>
            <th>Tarea</th>
            <th>Mecánico</th>
            <th className="num">Horas</th>
            <th>Estado</th>
            {activo && <th aria-label="Acciones" />}
          </tr>
        </thead>
        <tbody>
          {o.tareas.map((t) => {
            const corriendo = tareaCorriendo(t)
            const h = horasTarea(t)
            return (
              <tr key={t.id}>
                <td data-label="Tarea">{t.descripcion}</td>
                <td data-label="Mecánico">
                  {activo && !t.terminada ? (
                    <select aria-label={`Mecánico para ${t.descripcion}`} value={t.mecanicoId ?? ''} onChange={(e) => hacer((d) => A.asignarTarea(d, o.id, t.id, e.target.value))}>
                      <option value="">Sin asignar</option>
                      {db.mecanicos
                        .filter((m) => m.activo)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nombre}
                          </option>
                        ))}
                    </select>
                  ) : (
                    db.mecanicos.find((m) => m.id === t.mecanicoId)?.nombre ?? '—'
                  )}
                </td>
                <td data-label="Horas" className={`num ${h > t.horasEstimadas ? 'texto-peligro' : ''}`}>
                  {horas(h)} / {horas(t.horasEstimadas)}
                </td>
                <td data-label="Estado">
                  {t.terminada ? <Badge tono="ok">Terminada</Badge> : corriendo ? <Badge tono="info">En curso</Badge> : t.registros.length ? <Badge tono="aviso">Pausada</Badge> : <Badge>Pendiente</Badge>}
                </td>
                {activo && (
                  <td className="acciones-celda">
                    {!corriendo && !t.terminada && (
                      <Boton icono={<Play size={16} />} onClick={() => hacer((d) => A.iniciarTarea(d, o.id, t.id))}>
                        {t.registros.length ? 'Reanudar' : 'Iniciar'}
                      </Boton>
                    )}
                    {corriendo && (
                      <Boton icono={<Pause size={16} />} onClick={() => hacer((d) => A.pausarTarea(d, o.id, t.id, false))}>
                        Pausar
                      </Boton>
                    )}
                    {!t.terminada && t.registros.length > 0 && (
                      <Boton icono={<Square size={16} />} onClick={() => hacer((d) => A.pausarTarea(d, o.id, t.id, true), 'Tarea terminada')}>
                        Terminar
                      </Boton>
                    )}
                    {t.terminada && (
                      <Boton variante="texto" onClick={() => hacer((d) => A.iniciarTarea(d, o.id, t.id))}>
                        Reabrir
                      </Boton>
                    )}
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </Tabla>
      {activo && (
        <div className="item-nuevo">
          <input aria-label="Nueva tarea interna" placeholder="Tarea interna (no se cobra), por ejemplo: Lavado de motor" value={nuevaTarea.descripcion} onChange={(e) => setNuevaTarea({ ...nuevaTarea, descripcion: e.target.value })} />
          <label className="mini">
            <span>Horas est.</span>
            <input type="number" min={0.5} step={0.5} value={nuevaTarea.horas} onChange={(e) => setNuevaTarea({ ...nuevaTarea, horas: Number(e.target.value) })} />
          </label>
          <Boton
            icono={<Plus size={16} />}
            onClick={() => hacer((d) => A.agregarTarea(d, o.id, nuevaTarea.descripcion, nuevaTarea.horas), 'Tarea agregada') && setNuevaTarea({ descripcion: '', horas: 1 })}
          >
            Agregar tarea
          </Boton>
        </div>
      )}

      <h3>Repuestos desde almacén</h3>
      {filasRepuestos.length === 0 ? (
        <p className="texto-sec">El presupuesto aprobado no incluye repuestos del almacén.</p>
      ) : (
        <Tabla className="tabla-compacta">
          <thead>
            <tr>
              <th>Repuesto</th>
              <th className="num">Aprobado</th>
              <th className="num">Entregado</th>
              <th className="num">Stock</th>
              {activo && <th aria-label="Acciones" />}
            </tr>
          </thead>
          <tbody>
            {filasRepuestos.map((rid) => {
              const r = db.repuestos.find((x) => x.id === rid)!
              const aprobado = porRepuesto.get(rid) ?? 0
              const salido = consumoRepuesto(db, o.id, rid)
              const falta = round2(aprobado - salido)
              return (
                <tr key={rid}>
                  <td data-label="Repuesto">
                    {r.nombre}
                    {aprobado === 0 && <span className="texto-peligro"> (fuera de presupuesto)</span>}
                  </td>
                  <td data-label="Aprobado" className="num">
                    {aprobado} {r.unidad}
                  </td>
                  <td data-label="Entregado" className={`num ${salido > aprobado ? 'texto-peligro' : ''}`}>
                    {salido} {r.unidad}
                  </td>
                  <td data-label="Stock" className={`num ${r.stock <= r.stockMinimo ? 'texto-peligro' : ''}`}>
                    {r.stock}
                  </td>
                  {activo && (
                    <td className="acciones-celda">
                      {falta > 0 && (
                        <Boton onClick={() => hacer((d) => A.moverRepuesto(d, rid, 'salida', falta, 'Consumo de la OT', o.id), 'Salida de almacén registrada')}>
                          Sacar {falta}
                        </Boton>
                      )}
                      {salido > 0 && (
                        <Boton variante="texto" icono={<Undo2 size={16} />} onClick={() => hacer((d) => A.moverRepuesto(d, rid, 'devolucion', 1, 'Devolución de la OT', o.id), 'Devolución registrada')}>
                          Devolver 1
                        </Boton>
                      )}
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
        </Tabla>
      )}
      {activo && (
        <div className="item-nuevo">
          <select aria-label="Repuesto extra" value={extra.repuestoId} onChange={(e) => setExtra({ ...extra, repuestoId: e.target.value })}>
            <option value="">Sacar otro repuesto del almacén</option>
            {db.repuestos.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nombre} (stock {r.stock})
              </option>
            ))}
          </select>
          <label className="mini">
            <span>Cantidad</span>
            <input type="number" min={1} value={extra.cantidad} onChange={(e) => setExtra({ ...extra, cantidad: Number(e.target.value) })} />
          </label>
          <Boton
            onClick={() =>
              hacer((d) => A.moverRepuesto(d, extra.repuestoId, 'salida', extra.cantidad, 'Consumo de la OT', o.id), 'Salida registrada. Si se cobrará, pide un adicional.') &&
              setExtra({ repuestoId: '', cantidad: 1 })
            }
          >
            Registrar salida
          </Boton>
        </div>
      )}

      {activo && (
        <div className="form-acciones">
          <Boton onClick={() => setAdicional(true)}>Trabajo adicional: pedir autorización</Boton>
          <Boton variante="principal" onClick={() => hacer((d) => A.pasarACalidad(d, o.id), 'Pasa a control de calidad')}>
            Terminar trabajo y pasar a calidad
          </Boton>
        </div>
      )}

      <Modal
        abierto={adicional}
        titulo="Trabajo adicional"
        onCerrar={() => setAdicional(false)}
        pie={
          <Boton
            variante="principal"
            onClick={() => {
              const ok = hacer((d) => A.solicitarAdicional(d, o.id, motivoAdicional), 'Adicional creado. Agrega sus ítems en Cotización y envíalo.')
              if (ok) {
                setAdicional(false)
                setMotivoAdicional('')
                setTimeout(() => document.getElementById('paso-cotizacion')?.scrollIntoView({ behavior: 'smooth' }), 50)
              }
            }}
          >
            Crear presupuesto adicional
          </Boton>
        }
      >
        <p>Se arma un presupuesto adicional dentro de la misma OT. La empresa debe aprobarlo antes de cobrarlo.</p>
        <Campo etiqueta="¿Qué se encontró?" ancho="completo">
          <textarea rows={3} value={motivoAdicional} onChange={(e) => setMotivoAdicional(e.target.value)} />
        </Campo>
      </Modal>
    </>
  )
}

/* ---------- 5. Control de calidad ---------- */

export function PasoCalidad({ o }: { o: Orden }) {
  const { hacer } = useDb()
  const activo = o.estado === 'calidad'
  const [puntos, setPuntos] = useState<Record<string, boolean>>({})
  const [responsable, setResponsable] = useState('')
  const [observacion, setObservacion] = useState('')
  const conforme = CHECKLIST_CALIDAD.every((p) => puntos[p])

  return (
    <>
      {o.revisiones.map((r) => (
        <div key={r.id} className={`alerta ${r.conforme ? 'alerta-ok' : 'alerta-aviso'}`}>
          {r.conforme ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span>
            {fechaHora(r.fecha)}: {r.conforme ? 'Conforme' : `No conforme, devuelta a corrección: ${r.observacion}`} ({r.responsable})
          </span>
        </div>
      ))}
      {activo && (
        <>
          <fieldset className="checklist">
            <legend>Checklist y pruebas finales</legend>
            {CHECKLIST_CALIDAD.map((p) => (
              <label key={p} className="check">
                <input type="checkbox" checked={Boolean(puntos[p])} onChange={(e) => setPuntos({ ...puntos, [p]: e.target.checked })} />
                <span>{p}</span>
              </label>
            ))}
          </fieldset>
          <div className="form-grid">
            <Campo etiqueta="Responsable de la revisión">
              <input value={responsable} onChange={(e) => setResponsable(e.target.value)} />
            </Campo>
            <Campo etiqueta={conforme ? 'Observación (opcional)' : 'Qué se debe corregir'} ancho="completo">
              <textarea rows={2} value={observacion} onChange={(e) => setObservacion(e.target.value)} />
            </Campo>
          </div>
          <div className="form-acciones">
            <Boton
              variante={conforme ? 'principal' : 'peligro'}
              onClick={() =>
                hacer(
                  (d) => A.registrarRevision(d, o.id, { responsable, puntos, observacion }),
                  conforme ? 'Conforme. Lista para entregar.' : 'Devuelta a corrección',
                )
              }
            >
              {conforme ? 'Registrar conforme' : 'No conforme: devolver a corrección'}
            </Boton>
          </div>
        </>
      )}
    </>
  )
}

/* ---------- 6. Entrega ---------- */

export function PasoEntrega({ o }: { o: Orden }) {
  const { hacer } = useDb()
  const [e, setE] = useState({ kmSalida: o.kmIngreso, recibe: o.conductor, dni: '', observaciones: '', fotos: [] as string[], firma: '' })

  if (o.entrega)
    return (
      <>
        <dl className="datos">
          <Dato etiqueta="Entregado">{fechaHora(o.entrega.fecha)}</Dato>
          <Dato etiqueta="Km de salida">
            {num(o.entrega.kmSalida)} km <span className="texto-sec">(recorrió {num(o.entrega.kmSalida - o.kmIngreso)} km en pruebas)</span>
          </Dato>
          <Dato etiqueta="Recibió">
            {o.entrega.recibe}
            {o.entrega.dni && `, DNI ${o.entrega.dni}`}
          </Dato>
          <Dato etiqueta="Observaciones">{o.entrega.observaciones || '—'}</Dato>
          <Dato etiqueta="Firma">
            <img className="firma-img" src={o.entrega.firma} alt={`Firma de ${o.entrega.recibe}`} />
          </Dato>
        </dl>
        <Fotos fotos={o.entrega.fotos} soloLectura />
        <div className="form-acciones">
          <Link className="btn btn-secundario" to={`/imprimir/informe/${o.id}`} target="_blank">
            <Printer size={16} />
            <span>Informe PDF del expediente</span>
          </Link>
        </div>
      </>
    )

  if (o.estado !== 'entrega') return null
  return (
    <>
      <div className="form-grid">
        <Campo etiqueta="Km de salida" ayuda={`Ingresó con ${num(o.kmIngreso)} km`}>
          <input type="number" value={e.kmSalida} onChange={(x) => setE({ ...e, kmSalida: Number(x.target.value) })} />
        </Campo>
        <Campo etiqueta="Recibe">
          <input value={e.recibe} onChange={(x) => setE({ ...e, recibe: x.target.value })} />
        </Campo>
        <Campo etiqueta="DNI de quien recibe">
          <input value={e.dni} inputMode="numeric" maxLength={8} onChange={(x) => setE({ ...e, dni: x.target.value.replace(/\D/g, '') })} />
        </Campo>
        <Campo etiqueta="Observaciones de entrega" ancho="completo">
          <textarea rows={2} value={e.observaciones} onChange={(x) => setE({ ...e, observaciones: x.target.value })} />
        </Campo>
      </div>
      <div className="campo campo-bloque">
        <span className="campo-etiqueta">Fotos de salida</span>
        <Fotos fotos={e.fotos} onCambio={(f) => setE({ ...e, fotos: f })} />
      </div>
      <div className="campo campo-bloque">
        <span className="campo-etiqueta">Firma de quien recibe</span>
        <Firma valor={e.firma} onCambio={(f) => setE({ ...e, firma: f })} />
      </div>
      <div className="form-acciones">
        <Boton variante="principal" onClick={() => hacer((d) => A.registrarEntrega(d, o.id, e), 'Entrega registrada. Ya puedes facturar.')}>
          Registrar entrega
        </Boton>
      </div>
    </>
  )
}

/* ---------- 7. SUNAT y cobranza ---------- */

export function PasoCobranza({ o }: { o: Orden }) {
  const { db, hacer } = useDb()
  const t = totalesOrden(o, db.taller.igv)
  const pagado = pagadoOrden(db, o.id)
  const saldo = round2(t.total - pagado)
  const c = comprobanteDe(db, o)
  const emp = db.empresas.find((e) => e.id === o.empresaId)!
  const pagos = db.pagos.filter((p) => p.ordenId === o.id)
  const [p, setP] = useState({ monto: 0, medio: 'Transferencia', referencia: '' })
  const puedeFacturar = !c && ['entrega', 'cobranza'].includes(o.estado)
  const abierta = !['cerrada', 'anulada'].includes(o.estado)

  return (
    <>
      <dl className="datos">
        <Dato etiqueta="Total aprobado">{money(t.total)}</Dato>
        <Dato etiqueta="Pagado">{money(pagado)}</Dato>
        <Dato etiqueta="Saldo">
          <strong className={saldo > 0 ? 'texto-peligro' : ''}>{money(saldo)}</strong>
        </Dato>
        <Dato etiqueta="Condición">{emp.creditoDias ? `Crédito ${emp.creditoDias} días` : 'Contado'}</Dato>
        {c && (
          <>
            <Dato etiqueta="Factura">
              <Link to={`/imprimir/factura/${c.id}`} target="_blank">
                {codigoComprobante(c.serie, c.numero)}
              </Link>{' '}
              del {fecha(c.fecha)}
            </Dato>
            <Dato etiqueta="Vence">{fecha(c.vence)}</Dato>
            <Dato etiqueta="SUNAT">
              {c.envioSunat === 'enviado' ? (
                <Badge tono="ok">Enviado</Badge>
              ) : (
                <>
                  <Badge tono="aviso">Pendiente de envío</Badge>{' '}
                  <Boton variante="texto" onClick={() => hacer((d) => A.marcarEnviadoSunat(d, c.id), 'Marcado como enviado')}>
                    Marcar como enviado
                  </Boton>
                </>
              )}
            </Dato>
          </>
        )}
      </dl>

      {puedeFacturar && (
        <div className="form-acciones">
          <Boton variante="principal" onClick={() => hacer((d) => A.emitirComprobante(d, o.id), 'Factura emitida')}>
            Emitir factura por {money(t.total)}
          </Boton>
        </div>
      )}

      {pagos.length > 0 && (
        <Tabla className="tabla-compacta">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Tipo</th>
              <th>Medio</th>
              <th className="num">Monto</th>
            </tr>
          </thead>
          <tbody>
            {pagos.map((x) => (
              <tr key={x.id}>
                <td data-label="Fecha">{fecha(x.fecha)}</td>
                <td data-label="Tipo">{x.tipo === 'anticipo' ? 'Anticipo' : 'Pago'}</td>
                <td data-label="Medio">
                  {x.medio} {x.referencia && <span className="texto-sec">{x.referencia}</span>}
                </td>
                <td data-label="Monto" className="num">
                  {money(x.monto)}
                </td>
              </tr>
            ))}
          </tbody>
        </Tabla>
      )}

      {abierta && saldo > 0 && t.total > 0 && (
        <div className="item-nuevo">
          <label className="mini">
            <span>{c ? 'Pago S/' : 'Anticipo S/'}</span>
            <input type="number" min={0} step={0.01} value={p.monto || ''} onChange={(e) => setP({ ...p, monto: Number(e.target.value) })} />
          </label>
          <select aria-label="Medio de pago" value={p.medio} onChange={(e) => setP({ ...p, medio: e.target.value })}>
            {['Transferencia', 'Depósito', 'Yape', 'Plin', 'Efectivo', 'Tarjeta', 'Detracción'].map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <input aria-label="Referencia" placeholder="N.º de operación" value={p.referencia} onChange={(e) => setP({ ...p, referencia: e.target.value })} />
          <Boton variante="texto" onClick={() => setP({ ...p, monto: saldo })}>
            Todo el saldo
          </Boton>
          <Boton
            onClick={() =>
              hacer((d) => A.registrarPago(d, { ordenId: o.id, tipo: c ? 'pago' : 'anticipo', ...p }), c ? 'Pago registrado' : 'Anticipo registrado') &&
              setP({ monto: 0, medio: p.medio, referencia: '' })
            }
          >
            Registrar {c ? 'pago' : 'anticipo'}
          </Boton>
        </div>
      )}
    </>
  )
}

/* ---------- 8. Cierre ---------- */

export function PasoCierre({ o }: { o: Orden }) {
  const { db, hacer } = useDb()
  const k = costosOrden(db, o)
  return (
    <>
      <dl className="datos datos-4">
        <Dato etiqueta="Venta (sin IGV)">{money(k.venta)}</Dato>
        <Dato etiqueta="Costo de repuestos">{money(k.repuestos)}</Dato>
        <Dato etiqueta="Costo de mano de obra">{money(k.manoObra)}</Dato>
        <Dato etiqueta="Ganancia">
          <strong className={k.margen < 0 ? 'texto-peligro' : 'texto-ok'}>
            {money(k.margen)} ({k.margenPct.toFixed(0)} %)
          </strong>
        </Dato>
        <Dato etiqueta="Horas estimadas">{horas(k.horasEstimadas)}</Dato>
        <Dato etiqueta="Horas reales">
          <span className={k.horasReales > k.horasEstimadas ? 'texto-peligro' : ''}>{horas(k.horasReales)}</span>
        </Dato>
        <Dato etiqueta="Días en taller">
          {Math.max(1, Math.ceil(((o.entrega ? new Date(o.entrega.fecha).getTime() : Date.now()) - new Date(o.fechaIngreso).getTime()) / 86_400_000))}
        </Dato>
        <Dato etiqueta="Cerrada">{o.fechaCierre ? fechaHora(o.fechaCierre) : 'No'}</Dato>
      </dl>
      {o.estado === 'cobranza' && (
        <div className="form-acciones">
          <Boton variante="principal" onClick={() => hacer((d) => A.cerrarOrden(d, o.id), 'OT cerrada')}>
            Cerrar OT
          </Boton>
        </div>
      )}
    </>
  )
}
