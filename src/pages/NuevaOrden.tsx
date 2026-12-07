import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useDb } from '../store'
import { Boton, PageHeader, Seccion } from '../components/ui'
import { FormRecepcion, recepcionVacia } from '../components/Formularios'
import { crearOrden } from '../lib/acciones'
import { codigoOT } from '../lib/format'

export default function NuevaOrden() {
  const { db, hacer, avisar } = useDb()
  const nav = useNavigate()
  const [params] = useSearchParams()
  const [r, setR] = useState(() => {
    const v = db.vehiculos.find((x) => x.id === params.get('vehiculo'))
    return v ? { ...recepcionVacia(), empresaId: v.empresaId, vehiculoId: v.id, kmIngreso: v.km } : recepcionVacia()
  })

  const abrir = () => {
    let id = ''
    let numero = 0
    const ok = hacer((d) => {
      const o = crearOrden(d, r)
      id = o.id
      numero = o.numero
    })
    if (ok) {
      avisar(`${codigoOT(numero)} abierta. Sigue con el diagnóstico.`)
      nav(`/ordenes/${id}`)
    }
  }

  return (
    <>
      <PageHeader titulo="Recepción del vehículo" detalle="Paso 1: se abre la orden de trabajo con la constancia firmada" />
      <Seccion>
        <FormRecepcion valor={r} onCambio={setR} />
        <div className="form-acciones">
          <Boton onClick={() => nav(-1)}>Cancelar</Boton>
          <Boton variante="principal" onClick={abrir}>
            Abrir orden de trabajo
          </Boton>
        </div>
      </Seccion>
    </>
  )
}
