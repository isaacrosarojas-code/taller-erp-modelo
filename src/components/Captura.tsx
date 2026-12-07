import { useEffect, useRef, useState } from 'react'
import { Camera, Eraser, Trash2 } from 'lucide-react'
import { Boton } from './ui'

/** Firma con el dedo o el mouse. Devuelve la imagen PNG en base64. */
export function Firma({ valor, onCambio }: { valor: string; onCambio: (png: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const dibujando = useRef(false)
  const [vacia, setVacia] = useState(!valor)

  useEffect(() => {
    const c = canvas.current!
    const ctx = c.getContext('2d')!
    const ratio = window.devicePixelRatio || 1
    c.width = c.offsetWidth * ratio
    c.height = c.offsetHeight * ratio
    ctx.scale(ratio, ratio)
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#1d2733'
    if (valor) {
      const img = new Image()
      img.onload = () => ctx.drawImage(img, 0, 0, c.offsetWidth, c.offsetHeight)
      img.src = valor
    }
    // la firma guardada se dibuja solo al montar
  }, [])

  const punto = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top] as const
  }
  const ctx = () => canvas.current!.getContext('2d')!

  return (
    <div className="firma">
      <canvas
        ref={canvas}
        aria-label="Zona de firma"
        onPointerDown={(e) => {
          dibujando.current = true
          canvas.current!.setPointerCapture(e.pointerId)
          const [x, y] = punto(e)
          ctx().beginPath()
          ctx().moveTo(x, y)
        }}
        onPointerMove={(e) => {
          if (!dibujando.current) return
          const [x, y] = punto(e)
          ctx().lineTo(x, y)
          ctx().stroke()
          setVacia(false)
        }}
        onPointerUp={() => {
          if (dibujando.current) onCambio(canvas.current!.toDataURL('image/png'))
          dibujando.current = false
        }}
      />
      <div className="firma-pie">
        <span className="campo-ayuda">{vacia ? 'Firme dentro del recuadro' : 'Firma registrada'}</span>
        <Boton
          variante="texto"
          icono={<Eraser size={16} />}
          onClick={() => {
            const c = canvas.current!
            ctx().clearRect(0, 0, c.width, c.height)
            setVacia(true)
            onCambio('')
          }}
        >
          Borrar firma
        </Boton>
      </div>
    </div>
  )
}

const reducir = (archivo: File) =>
  new Promise<string>((ok, mal) => {
    const img = new Image()
    img.onload = () => {
      const max = 1000
      const escala = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * escala)
      c.height = Math.round(img.height * escala)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(img.src)
      ok(c.toDataURL('image/jpeg', 0.72))
    }
    img.onerror = () => mal(new Error('No se pudo leer la imagen'))
    img.src = URL.createObjectURL(archivo)
  })

/** Fotos tomadas con la cámara del celular o subidas desde la PC. */
export function Fotos({ fotos, onCambio, soloLectura }: { fotos: string[]; onCambio?: (f: string[]) => void; soloLectura?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <div className="fotos">
      {fotos.map((f, i) => (
        <figure key={i} className="foto">
          <a href={f} target="_blank" rel="noreferrer">
            <img src={f} alt={`Foto ${i + 1}`} />
          </a>
          {!soloLectura && (
            <button type="button" className="foto-quitar" aria-label={`Quitar foto ${i + 1}`} onClick={() => onCambio?.(fotos.filter((_, j) => j !== i))}>
              <Trash2 size={14} />
            </button>
          )}
        </figure>
      ))}
      {!soloLectura && (
        <>
          <button type="button" className="foto-agregar" onClick={() => input.current?.click()}>
            <Camera size={20} />
            <span>Agregar foto</span>
          </button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            hidden
            onChange={async (e) => {
              const archivos = [...(e.target.files ?? [])]
              const nuevas = await Promise.all(archivos.map(reducir))
              onCambio?.([...fotos, ...nuevas])
              e.target.value = ''
            }}
          />
        </>
      )}
      {soloLectura && fotos.length === 0 && <span className="campo-ayuda">Sin fotos</span>}
    </div>
  )
}
