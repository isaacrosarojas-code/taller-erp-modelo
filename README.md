# Taller ERP: modelo funcional para talleres automotrices

Sistema de gestión para un taller que atiende **camionetas de empresas y flotas mineras**. Sigue el flujo de atención de 8 pasos, desde que el vehículo entra hasta que se cierra la orden de trabajo (OT) con su rentabilidad.

**Demo en vivo:** https://isaacrosarojas-code.github.io/taller-erp-modelo/

> Es un modelo de demostración. Todo funciona, pero los datos se guardan **en el navegador** de quien lo usa (no en un servidor). Arranca con empresas, vehículos y OT inventadas para probar cada paso. En *Ajustes* se puede volver a los datos de ejemplo, empezar en limpio o descargar un respaldo.

## Qué hace cada paso

| Paso | Qué se registra | Reglas que el sistema hace cumplir |
|---|---|---|
| 1. Recepción y OT | Empresa y RUC, conductor, placa, VIN, km, checklist, daños, fotos, firma | No abre la OT sin firma ni km. El km no puede ser menor al último registrado. Avisa si la empresa pasó su límite de crédito. |
| 2. Diagnóstico | Técnico, hallazgos, fotos, tareas con horas estimadas y repuestos | No pasa a cotización sin hallazgos ni ítems. |
| 3. Cotización | Presupuesto con IGV, envío al contacto autorizado y su respuesta | **¿Autorizado por la empresa?** Si es no, la OT queda en espera con el motivo. Se puede ajustar en un presupuesto nuevo. |
| 4. Planificación y ejecución | Mecánico por tarea, reloj de inicio, pausa y fin, salidas de almacén | Un mecánico no puede tener dos tareas corriendo. No sale más stock del que hay. El trabajo adicional se cotiza aparte y necesita su propia aprobación. |
| 5. Control de calidad | Checklist de pruebas finales y responsable | Si no está conforme, vuelve a ejecución con una tarea de corrección. |
| 6. Entrega documentada | Km final, quién recibe, DNI, fotos, firma | Genera el **informe PDF** del expediente completo. |
| 7. SUNAT y cobranza | Factura con serie y correlativo, crédito 30/45/60 días, anticipos y pagos | El pago no puede superar el saldo. Se marca el envío a SUNAT. |
| 8. Cierre | Venta, costo de repuestos, costo de mano de obra, ganancia, horas reales y estimadas | Solo se cierra con saldo 0. |

**Además del flujo original:**
- **Historial por placa:** todo lo que se le hizo a cada unidad.
- **Tablero por estados:** qué camioneta está en cada paso y qué está pendiente (presupuestos sin respuesta, facturas vencidas, stock bajo).
- **Límite de crédito por empresa** y antigüedad de la deuda (por vencer, 1–30, 31–60, más de 60 días).
- **Almacén** con costo promedio, ingresos, ajustes y alertas de stock mínimo.
- **Mecánicos** con horas trabajadas y eficiencia (horas estimadas frente a reales).
- **Reportes** de rentabilidad por OT, empresa y mecánico, descargables en CSV para Excel.

## Probarlo en tu computadora

```bash
npm install
npm run dev
```

Para publicar la demo en GitHub Pages: `npm run pages` (genera la carpeta `docs/`).

## Cómo está hecho

- React + TypeScript + Vite. Datos en IndexedDB del navegador.
- `src/lib/acciones.ts`: todas las reglas del negocio, paso por paso. Cada acción valida antes de guardar. Si algo falta, no guarda nada y dice qué falta.
- `src/lib/calc.ts`: totales, IGV, saldos, costos y rentabilidad.
- `src/pages/orden/Pasos.tsx`: una pantalla por cada paso de la OT.

## Para pasarlo a producción

1. **Base de datos en la nube** (por ejemplo Supabase o PostgreSQL), con usuarios y permisos por rol: recepción, técnico, jefe de taller, almacén y caja. Las reglas de `acciones.ts` pasan al servidor tal cual.
2. **Facturación electrónica:** conectar un proveedor autorizado por SUNAT (PSE/OSE) que firme y envíe la factura. Hoy el sistema calcula y numera la factura, y marca el envío a mano.
3. **Aprobación por enlace:** el contacto de la empresa aprueba el presupuesto desde un link, con registro de quién, cuándo y desde dónde.
4. **Fotos en un almacenamiento de archivos** en vez del navegador.
5. Copias de seguridad automáticas y registro de cambios (auditoría).
