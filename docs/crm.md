# Marco Seguro · CRM

[Volver al proyecto](../README.md)

## Primera vez en Windows

Desde una copia local del repositorio, abre la terminal de PowerShell en la raíz del proyecto. Usa Node.js 22.13 o superior.

```powershell
git fetch origin
git switch feature/crm
npm.cmd ci
if (!(Test-Path .dev.vars)) { Copy-Item .dev.vars.example .dev.vars }
npm.cmd run db:local
npm.cmd run dev
```

Abre [el CRM](http://127.0.0.1:5173/crm) y pulsa **Entrar con ChatGPT**. Si el servidor muestra otro puerto, usa el que indique. Para volver a abrirlo basta con `npm.cmd run dev`. El panel anterior conserva el enlace **Abrir CRM y facturación**.

El acceso simulado del servidor de desarrollo usa `seedy@sites.test`. Para probar el rol de Ventas, cambia temporalmente el correo local de propietario por otro de prueba, coloca `seedy@sites.test` en `CRM_SALES_EMAILS` y reinicia el servidor. No uses la cuenta de prueba en producción.

## De una consulta a una instalación

1. En **Solicitudes**, abre **Cotizar**. Verifica los datos que llegaron desde la web. Si el teléfono coincide con un cliente registrado, revisa la selección antes de emitir.
2. Guarda el cliente o elige uno existente. En **Clientes** puedes editar su ficha y ver el historial. Los datos de documentos ya emitidos se conservan aunque cambie la ficha.
3. Introduce los conceptos, las cantidades enteras, el precio unitario y el descuento global en RD$. Usa hasta dos decimales sin separadores de miles. Las notas y la fecha de vencimiento son opcionales.
4. Emite la cotización. La solicitud pasa a **En seguimiento**. Cuando el cliente la acepte, elige **Convertir en factura** y confirma. El sistema crea una sola factura vinculada y cierra la solicitud. También puedes emitir una factura directa desde **Resumen**.
5. Descarga el PDF desde el detalle. Una nueva descarga refleja el último saldo y los abonos registrados.
6. El propietario puede elegir **Registrar abono**, indicar el método de pago y añadir una referencia. **Saldar factura** rellena el importe restante. Revisa el monto antes de confirmar. No hay reversión de abonos en esta versión.
7. Abre **Instalación** para registrar la fecha, dirección y estado. **No aplica** retira la factura de la agenda. Puedes cambiar esta opción volviendo a la factura.

## Permisos

| Función | Propietario | Ventas |
| --- | --- | --- |
| Ver el resumen, solicitudes, importes y documentos | Sí | Sí |
| Registrar y editar clientes | Sí | Sí |
| Emitir cotizaciones y facturas internas, descargar PDF y programar instalaciones | Sí | Sí |
| Registrar abonos o anular documentos sin abonos ni factura asociada | Sí | No |
| Administrar el catálogo público | Sí | No |

El propietario se configura con `ADMIN_EMAIL`. Para habilitar Ventas usa `CRM_SALES_EMAILS` con una lista de correos autorizados separados por comas. Los permisos se verifican en el servidor. No añadas estas credenciales de producción al repositorio.

## Datos y alcance

Las solicitudes se leen desde la tabla existente `requests`. La migración [0001_crm.sql](../drizzle/0001_crm.sql) crea las tablas de clientes, documentos y pagos. También comprueba el saldo dentro de cada inserción y bloquea las anulaciones de documentos vinculados. Los importes se almacenan como centavos. Facturas y cotizaciones comparten un contador interno y llevan prefijos distintos.

Los documentos son de uso interno. No se generan NCF ni e-CF, no se calculan impuestos automáticamente y el sistema no envía información a la DGII. Registrar un abono documenta un pago recibido y no mueve dinero.

## Verificación antes del despliegue

- Ejecuta `npm run test:crm`, `npm run typecheck` y `npm run build`. Las pruebas automáticas usan SQLite en memoria y datos ficticios.
- Antes de publicar, verifica la pasarela de identidad, configura los correos autorizados y aplica las migraciones pendientes en la base D1 del entorno de destino. No expongas directamente el Worker a cabeceras de identidad enviadas por el visitante.
- El CRM descarga el conjunto de datos autorizado al abrir la sesión. Para volúmenes grandes conviene trasladar la búsqueda y la paginación al servidor.
