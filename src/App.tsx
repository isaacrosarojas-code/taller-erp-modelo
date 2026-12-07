import { useState } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { BarChart3, Boxes, Building2, Car, ClipboardList, HandCoins, LayoutDashboard, Menu, Plus, Settings, Wrench, X } from 'lucide-react'
import { DbProvider, useDb } from './store'
import Tablero from './pages/Tablero'
import Ordenes from './pages/Ordenes'
import NuevaOrden from './pages/NuevaOrden'
import OrdenDetalle from './pages/OrdenDetalle'
import Empresas, { EmpresaDetalle } from './pages/Empresas'
import Vehiculos, { VehiculoDetalle } from './pages/Vehiculos'
import Almacen from './pages/Almacen'
import Mecanicos from './pages/Mecanicos'
import Cobranza from './pages/Cobranza'
import Reportes from './pages/Reportes'
import Ajustes from './pages/Ajustes'
import { CotizacionImpresa, FacturaImpresa, InformeEntrega } from './pages/Impresos'

const MENU = [
  {
    grupo: 'Taller',
    items: [
      { a: '/', texto: 'Tablero', icono: LayoutDashboard },
      { a: '/ordenes', texto: 'Órdenes de trabajo', icono: ClipboardList },
    ],
  },
  {
    grupo: 'Clientes',
    items: [
      { a: '/empresas', texto: 'Empresas', icono: Building2 },
      { a: '/vehiculos', texto: 'Vehículos', icono: Car },
    ],
  },
  {
    grupo: 'Operación',
    items: [
      { a: '/almacen', texto: 'Almacén', icono: Boxes },
      { a: '/mecanicos', texto: 'Mecánicos', icono: Wrench },
    ],
  },
  {
    grupo: 'Administración',
    items: [
      { a: '/cobranza', texto: 'Cobranza', icono: HandCoins },
      { a: '/reportes', texto: 'Reportes', icono: BarChart3 },
      { a: '/ajustes', texto: 'Ajustes', icono: Settings },
    ],
  },
]

function Avisos() {
  const { avisos } = useDb()
  return (
    <div className="avisos" role="status" aria-live="polite">
      {avisos.slice(-4).map((a) => (
        <div key={a.id} className={`aviso aviso-${a.tipo}`}>
          {a.texto}
        </div>
      ))}
    </div>
  )
}

function Marco() {
  const { db } = useDb()
  const [abierto, setAbierto] = useState(false)
  const loc = useLocation()
  const impreso = loc.pathname.startsWith('/imprimir')

  if (impreso)
    return (
      <Routes>
        <Route path="/imprimir/informe/:id" element={<InformeEntrega />} />
        <Route path="/imprimir/factura/:id" element={<FacturaImpresa />} />
        <Route path="/imprimir/cotizacion/:id/:cot" element={<CotizacionImpresa />} />
      </Routes>
    )

  return (
    <div className="app">
      <aside className={`lateral ${abierto ? 'lateral-abierto' : ''}`}>
        <div className="marca">
          <span className="marca-logo" aria-hidden>
            <Wrench size={18} />
          </span>
          <div>
            <strong>{db.taller.nombre}</strong>
            <span>Gestión de taller</span>
          </div>
          <button type="button" className="lateral-cerrar" aria-label="Cerrar menú" onClick={() => setAbierto(false)}>
            <X size={20} />
          </button>
        </div>
        <NavLink to="/ordenes/nueva" className="btn btn-principal nueva-ot" onClick={() => setAbierto(false)}>
          <Plus size={18} />
          <span>Nueva OT</span>
        </NavLink>
        <nav>
          {MENU.map((g) => (
            <div key={g.grupo} className="menu-grupo">
              <span className="menu-titulo">{g.grupo}</span>
              {g.items.map((i) => (
                <NavLink key={i.a} to={i.a} end={i.a === '/'} className="menu-item" onClick={() => setAbierto(false)}>
                  <i.icono size={18} />
                  <span>{i.texto}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <p className="lateral-nota">Modelo de demostración. Los datos se guardan en este navegador.</p>
      </aside>
      {abierto && <div className="velo" onClick={() => setAbierto(false)} />}
      <div className="contenido">
        <div className="barra-movil">
          <button type="button" className="btn btn-texto" aria-label="Abrir menú" onClick={() => setAbierto(true)}>
            <Menu size={22} />
          </button>
          <strong>{db.taller.nombre}</strong>
          <NavLink to="/ordenes/nueva" className="btn btn-principal btn-chico" aria-label="Nueva OT">
            <Plus size={18} />
          </NavLink>
        </div>
        <main>
          <Routes>
            <Route path="/" element={<Tablero />} />
            <Route path="/ordenes" element={<Ordenes />} />
            <Route path="/ordenes/nueva" element={<NuevaOrden />} />
            <Route path="/ordenes/:id" element={<OrdenDetalle />} />
            <Route path="/empresas" element={<Empresas />} />
            <Route path="/empresas/:id" element={<EmpresaDetalle />} />
            <Route path="/vehiculos" element={<Vehiculos />} />
            <Route path="/vehiculos/:id" element={<VehiculoDetalle />} />
            <Route path="/almacen" element={<Almacen />} />
            <Route path="/mecanicos" element={<Mecanicos />} />
            <Route path="/cobranza" element={<Cobranza />} />
            <Route path="/reportes" element={<Reportes />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="*" element={<p>Página no encontrada.</p>} />
          </Routes>
        </main>
      </div>
      <Avisos />
    </div>
  )
}

export default function App() {
  return (
    <DbProvider>
      <HashRouter>
        <Marco />
      </HashRouter>
    </DbProvider>
  )
}
