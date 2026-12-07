import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { useDb } from '../store'
import { Boton, Campo, Modal } from './ui'
import { Firma, Fotos } from './Captura'
import { CHECKLIST_INGRESO, exposicionEmpresa } from '../lib/calc'
import type { DatosRecepcion } from '../lib/acciones'
import type { Empresa, Vehiculo } from '../types'
import { money, uid } from '../lib/format'

const RUC_OK = (ruc: string) => /^(10|15|17|20)\d{9}$/.test(ruc)

export function FormEmpresa({ inicial, onListo }: { inicial?: Empresa; onListo: (id: string) => void }) {
  const { hacer } = useDb()
  const [e, setE] = useState<Empresa>(
    inicial ?? { id: '', razonSocial: '', ruc: '', contacto: '', telefono: '', email: '', creditoDias: 30, limiteCredito: 0 },
  )
  const guardar = () => {
    const id = e.id || uid()
    const ok = hacer((d) => {
      const faltan = [
        !e.razonSocial.trim() && 'Escribe la razón social',
        !RUC_OK(e.ruc) && 'El RUC debe tener 11 dígitos y empezar con 10, 15, 17 o 20',
        d.empresas.some((x) => x.ruc === e.ruc && x.id !== e.id) && 'Ya existe una empresa con ese RUC',
        !e.contacto.trim() && 'Escribe el contacto autorizado para aprobar presupuestos',
      ].filter(Boolean)
      if (faltan.length) throw new Error(faltan.join('\n'))
      const i = d.empresas.findIndex((x) => x.id === id)
      if (i >= 0) d.empresas[i] = { ...e, id }
      else d.empresas.push({ ...e, id })
    }, inicial ? 'Empresa actualizada' : 'Empresa registrada')
    if (ok) onListo(id)
  }
  const set = <K extends keyof Empresa>(k: K, v: Empresa[K]) => setE({ ...e, [k]: v })
  return (
    <div className="form-grid">
      <Campo etiqueta="Razón social">
        <input value={e.razonSocial} onChange={(x) => set('razonSocial', x.target.value)} />
      </Campo>
      <Campo etiqueta="RUC">
        <input value={e.ruc} inputMode="numeric" maxLength={11} onChange={(x) => set('ruc', x.target.value.replace(/\D/g, ''))} />
      </Campo>
      <Campo etiqueta="Contacto autorizado" ayuda="Quien aprueba los presupuestos">
        <input value={e.contacto} onChange={(x) => set('contacto', x.target.value)} />
      </Campo>
      <Campo etiqueta="Teléfono">
        <input value={e.telefono} inputMode="tel" onChange={(x) => set('telefono', x.target.value)} />
      </Campo>
      <Campo etiqueta="Correo">
        <input value={e.email} type="email" onChange={(x) => set('email', x.target.value)} />
      </Campo>
      <Campo etiqueta="Condición de pago">
        <select value={e.creditoDias} onChange={(x) => set('creditoDias', Number(x.target.value) as Empresa['creditoDias'])}>
          <option value={0}>Contado</option>
          <option value={30}>Crédito 30 días</option>
          <option value={45}>Crédito 45 días</option>
          <option value={60}>Crédito 60 días</option>
        </select>
      </Campo>
      <Campo etiqueta="Límite de crédito (S/)" ayuda="0 = sin límite">
        <input type="number" min={0} value={e.limiteCredito} onChange={(x) => set('limiteCredito', Number(x.target.value))} />
      </Campo>
      <div className="form-acciones campo-completo">
        <Boton variante="principal" onClick={guardar}>
          {inicial ? 'Guardar cambios' : 'Registrar empresa'}
        </Boton>
      </div>
    </div>
  )
}

export function FormVehiculo({ inicial, empresaId, onListo }: { inicial?: Vehiculo; empresaId?: string; onListo: (id: string) => void }) {
  const { db, hacer } = useDb()
  const [v, setV] = useState<Vehiculo>(
    inicial ?? { id: '', empresaId: empresaId ?? db.empresas[0]?.id ?? '', placa: '', vin: '', marca: '', modelo: '', anio: new Date().getFullYear(), km: 0 },
  )
  const set = <K extends keyof Vehiculo>(k: K, val: Vehiculo[K]) => setV({ ...v, [k]: val })
  const guardar = () => {
    const id = v.id || uid()
    const placa = v.placa.trim().toUpperCase()
    const ok = hacer((d) => {
      const faltan = [
        !v.empresaId && 'Elige la empresa dueña',
        !/^[A-Z0-9]{3}-?[A-Z0-9]{3}$/.test(placa) && 'Escribe la placa como ABC-123',
        d.vehiculos.some((x) => x.placa.replace('-', '') === placa.replace('-', '') && x.id !== v.id) && 'Esa placa ya está registrada',
        v.vin && v.vin.length !== 17 && 'El VIN debe tener 17 caracteres',
        !v.marca.trim() && 'Escribe la marca',
        !v.modelo.trim() && 'Escribe el modelo',
      ].filter(Boolean)
      if (faltan.length) throw new Error(faltan.join('\n'))
      const nuevo = { ...v, id, placa: placa.includes('-') ? placa : `${placa.slice(0, 3)}-${placa.slice(3)}`, vin: v.vin.toUpperCase() }
      const i = d.vehiculos.findIndex((x) => x.id === id)
      if (i >= 0) d.vehiculos[i] = nuevo
      else d.vehiculos.push(nuevo)
    }, inicial ? 'Vehículo actualizado' : 'Vehículo registrado')
    if (ok) onListo(id)
  }
  return (
    <div className="form-grid">
      <Campo etiqueta="Empresa">
        <select value={v.empresaId} onChange={(x) => set('empresaId', x.target.value)} disabled={Boolean(empresaId)}>
          {db.empresas.map((e) => (
            <option key={e.id} value={e.id}>
              {e.razonSocial}
            </option>
          ))}
        </select>
      </Campo>
      <Campo etiqueta="Placa">
        <input value={v.placa} maxLength={7} onChange={(x) => set('placa', x.target.value.toUpperCase())} placeholder="ABC-123" />
      </Campo>
      <Campo etiqueta="VIN" ayuda="17 caracteres, opcional">
        <input value={v.vin} maxLength={17} onChange={(x) => set('vin', x.target.value.toUpperCase())} />
      </Campo>
      <Campo etiqueta="Marca">
        <input value={v.marca} onChange={(x) => set('marca', x.target.value)} />
      </Campo>
      <Campo etiqueta="Modelo">
        <input value={v.modelo} onChange={(x) => set('modelo', x.target.value)} />
      </Campo>
      <Campo etiqueta="Año">
        <input type="number" value={v.anio} onChange={(x) => set('anio', Number(x.target.value))} />
      </Campo>
      <Campo etiqueta="Kilometraje actual">
        <input type="number" min={0} value={v.km} onChange={(x) => set('km', Number(x.target.value))} />
      </Campo>
      <div className="form-acciones campo-completo">
        <Boton variante="principal" onClick={guardar}>
          {inicial ? 'Guardar cambios' : 'Registrar vehículo'}
        </Boton>
      </div>
    </div>
  )
}

export const recepcionVacia = (): DatosRecepcion => ({
  empresaId: '',
  vehiculoId: '',
  conductor: '',
  telefonoConductor: '',
  kmIngreso: 0,
  motivo: '',
  danos: '',
  checklist: Object.fromEntries(CHECKLIST_INGRESO.map((p) => [p, false])),
  fotosIngreso: [],
  firmaRecepcion: '',
  firmanteRecepcion: '',
})

export function FormRecepcion({ valor, onCambio }: { valor: DatosRecepcion; onCambio: (r: DatosRecepcion) => void }) {
  const { db } = useDb()
  const [modalVehiculo, setModalVehiculo] = useState(false)
  const [modalEmpresa, setModalEmpresa] = useState(false)
  const r = valor
  const set = <K extends keyof DatosRecepcion>(k: K, v: DatosRecepcion[K]) => onCambio({ ...r, [k]: v })
  const vehiculos = db.vehiculos.filter((v) => v.empresaId === r.empresaId)
  const emp = db.empresas.find((e) => e.id === r.empresaId)
  const exp = emp ? exposicionEmpresa(db, emp.id) : null
  const sobreLimite = emp && exp && emp.limiteCredito > 0 && exp.total >= emp.limiteCredito
  const veh = db.vehiculos.find((v) => v.id === r.vehiculoId)

  return (
    <>
      <div className="form-grid">
        <Campo etiqueta="Empresa / RUC">
          <div className="campo-con-boton">
            <select value={r.empresaId} onChange={(x) => onCambio({ ...r, empresaId: x.target.value, vehiculoId: '' })}>
              <option value="">Elige la empresa</option>
              {db.empresas.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.razonSocial} ({e.ruc})
                </option>
              ))}
            </select>
            <Boton onClick={() => setModalEmpresa(true)}>Nueva</Boton>
          </div>
        </Campo>
        <Campo etiqueta="Vehículo (placa)">
          <div className="campo-con-boton">
            <select
              value={r.vehiculoId}
              disabled={!r.empresaId}
              onChange={(x) => {
                const v = db.vehiculos.find((y) => y.id === x.target.value)
                onCambio({ ...r, vehiculoId: x.target.value, kmIngreso: v?.km ?? 0 })
              }}
            >
              <option value="">{r.empresaId ? 'Elige la placa' : 'Primero elige la empresa'}</option>
              {vehiculos.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.placa}, {v.marca} {v.modelo}
                </option>
              ))}
            </select>
            <Boton disabled={!r.empresaId} onClick={() => setModalVehiculo(true)}>
              Nuevo
            </Boton>
          </div>
        </Campo>
        {sobreLimite && (
          <div className="alerta alerta-peligro campo-completo">
            <AlertTriangle size={18} />
            <span>
              {emp.razonSocial} ya tiene {money(exp.total)} pendientes y su límite es {money(emp.limiteCredito)}
              {exp.vencido > 0 && `, con ${money(exp.vencido)} vencido`}. Coordina con administración antes de empezar.
            </span>
          </div>
        )}
        <Campo etiqueta="Conductor">
          <input value={r.conductor} onChange={(x) => set('conductor', x.target.value)} />
        </Campo>
        <Campo etiqueta="Celular del conductor">
          <input value={r.telefonoConductor} inputMode="tel" onChange={(x) => set('telefonoConductor', x.target.value)} />
        </Campo>
        <Campo etiqueta="Km de ingreso" ayuda={veh ? `Último registrado: ${veh.km}` : undefined}>
          <input type="number" min={0} value={r.kmIngreso || ''} onChange={(x) => set('kmIngreso', Number(x.target.value))} />
        </Campo>
        <Campo etiqueta="Motivo de ingreso" ancho="completo">
          <textarea rows={2} value={r.motivo} onChange={(x) => set('motivo', x.target.value)} placeholder="Lo que reporta el conductor" />
        </Campo>
        <Campo etiqueta="Daños visibles al ingresar" ancho="completo">
          <textarea rows={2} value={r.danos} onChange={(x) => set('danos', x.target.value)} placeholder="Rayones, golpes, lunas rajadas…" />
        </Campo>
      </div>

      <fieldset className="checklist">
        <legend>Checklist de ingreso</legend>
        {CHECKLIST_INGRESO.map((p) => (
          <label key={p} className="check">
            <input type="checkbox" checked={Boolean(r.checklist[p])} onChange={(x) => set('checklist', { ...r.checklist, [p]: x.target.checked })} />
            <span>{p}</span>
          </label>
        ))}
      </fieldset>

      <div className="campo campo-bloque">
        <span className="campo-etiqueta">Fotos de ingreso</span>
        <Fotos fotos={r.fotosIngreso} onCambio={(f) => set('fotosIngreso', f)} />
      </div>

      <div className="form-grid">
        <div className="campo campo-completo">
          <span className="campo-etiqueta">Firma de constancia de recepción</span>
          <Firma valor={r.firmaRecepcion} onCambio={(f) => set('firmaRecepcion', f)} />
        </div>
        <Campo etiqueta="Nombre de quien firma">
          <input value={r.firmanteRecepcion} onChange={(x) => set('firmanteRecepcion', x.target.value)} />
        </Campo>
      </div>

      <Modal abierto={modalVehiculo} titulo="Registrar vehículo" onCerrar={() => setModalVehiculo(false)}>
        <FormVehiculo
          empresaId={r.empresaId}
          onListo={(id) => {
            setModalVehiculo(false)
            onCambio({ ...r, vehiculoId: id, kmIngreso: 0 })
          }}
        />
      </Modal>
      <Modal abierto={modalEmpresa} titulo="Registrar empresa" onCerrar={() => setModalEmpresa(false)}>
        <FormEmpresa
          onListo={(id) => {
            setModalEmpresa(false)
            onCambio({ ...r, empresaId: id, vehiculoId: '' })
          }}
        />
      </Modal>
    </>
  )
}
