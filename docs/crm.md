# Marco Seguro · CRM

[Volver al proyecto](../README.md)

## Primera vez en Windows

Desde una copia local del repositorio, abre la terminal de PowerShell en la raíz del proyecto. Usa Node.js 22.13 o superior.

```powershell
git fetch origin
git switch feature/crm
npm.cmd ci
npm.cmd run db:local
npm.cmd run crm:setup
npm.cmd run dev
```

Si ya tienes abierta la rama `feature/crm`, detén el servidor con Ctrl+C y ejecuta lo siguiente en la terminal del proyecto.

```powershell
git pull --ff-only origin feature/crm
npm.cmd run db:local
npm.cmd run crm:setup
npm.cmd run dev
```

Si se pide confirmar las migraciones locales, pulsa Y y Enter. Copia el código privado que imprime la terminal y abre [el CRM](http://crm.localhost:5173/). Si la terminal indica otro puerto, cambia solo el número de puerto y conserva `crm.localhost`. Elige un usuario de 3 a 32 caracteres y una contraseña de 12 a 128 caracteres. El usuario se guarda en minúsculas. No compartas el código ni subas `.dev.vars` a Git.

El primer registro crea la única cuenta de propietario. A partir de entonces solo necesitas `npm.cmd run dev` para arrancar el servidor y tu usuario y contraseña para entrar. Guarda la contraseña en un gestor. El código de activación no restablece la contraseña. No hay recuperación por correo.

En **Mi cuenta**, confirma tu contraseña actual para editar tu usuario o clave. Al guardar se cierran las demás sesiones. Cada sesión dura ocho horas. Usa el botón de salida junto al nombre de usuario para cerrarla antes.

## Publicar fotos y videos

1. Abre **Galería web → Nuevo álbum**. Pon un título, selecciona un servicio y añade una descripción si lo deseas.
2. Elige o arrastra hasta 20 archivos por álbum. Se admiten JPG, PNG, WebP, MP4 y WebM de hasta 25 MB por archivo. Utiliza material que tengas permiso de publicar.
3. Revisa las vistas previas y marca la portada con la estrella. Para cambiar la portada por un archivo recién añadido a un álbum existente, guarda el borrador y vuelve a editarlo.
4. **Guardar borrador** mantiene el álbum privado. **Publicar en la web** lo coloca al principio de [Trabajos realizados](http://localhost:5173/proyectos) y entre los cuatro destacados de Inicio. Usa **Ver galería** para comprobarlo.
5. Para modificar un álbum publicado, pulsa **Retirar de la web**. Podrás editarlo, eliminarlo o volver a publicarlo. Los trabajos originales de la página se conservan.

El sitio local y el publicado tienen bases de datos y archivos separados. Cuando la versión esté desplegada, entra en la dirección privada del CRM de producción para publicar allí.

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
| Publicar fotos y videos o gestionar cuentas de Ventas | Sí | No |
| Cambiar las propias credenciales | Sí | Sí |

El propietario crea los usuarios desde **Mi cuenta → Equipo de ventas**. Cada persona puede cambiar su contraseña al entrar. **Retirar acceso** elimina la cuenta de Ventas y sus sesiones.

## Datos y alcance

Las solicitudes se leen desde la tabla existente `requests`. La migración [0001_crm.sql](../drizzle/0001_crm.sql) crea las tablas de clientes, documentos y pagos. También comprueba el saldo dentro de cada inserción y bloquea las anulaciones de documentos vinculados. Los importes se almacenan como centavos. Facturas y cotizaciones comparten un contador interno y llevan prefijos distintos.

Los documentos son de uso interno. No se generan NCF ni e-CF, no se calculan impuestos automáticamente y el sistema no envía información a la DGII. Registrar un abono documenta un pago recibido y no mueve dinero.

## Direcciones separadas

En desarrollo basta con un solo `npm run dev`. La [web para clientes](http://localhost:5173/) recibe cotizaciones y muestra los álbumes publicados. El [acceso del equipo](http://crm.localhost:5173/) pide usuario y contraseña. En **Administrar web** el propietario encuentra el catálogo, los logos y las redes. La sesión de la dirección antigua no se transfiere. Los usuarios y sus datos se conservan.

Para producción, conecta dos dominios HTTPS distintos al mismo Worker. Así comparten los datos de D1 y los archivos de R2. Define en el servidor las siguientes variables, sustituyendo los dominios de ejemplo por los tuyos.

```dotenv
PUBLIC_ORIGIN=https://www.example.com
CRM_ORIGIN=https://equipo.example.com
```

Escribe solo el origen, sin rutas ni parámetros. Si falta una variable, el dominio coincide o las direcciones no son HTTPS, el Worker solo atiende las rutas públicas. Usa el dominio original de cada petición al configurar el alojamiento. El panel no usa cabeceras de reenvío para elegir el dominio. Las direcciones de vista previa se consideran públicas salvo que se configuren expresamente como origen del CRM.

Prueba que `/crm`, `/admin`, `/api/sesion` y `/api/crm` devuelvan 404 en la web pública. Verifica que el dominio privado abra el inicio de sesión y que una cotización enviada desde la web llegue a **Solicitudes**. El acceso por una dirección separada mantiene el inicio de sesión obligatorio. Quien conozca ese dominio puede ver el formulario de acceso.

## Verificación antes del despliegue

- Ejecuta `npm run test:crm`, `npm run typecheck` y `npm run build`. Las pruebas automáticas usan SQLite en memoria y datos ficticios.
- Aplica las migraciones D1 pendientes, incluida [0002_accounts_gallery.sql](../drizzle/0002_accounts_gallery.sql), y configura los enlaces `DB` y `BUCKET`. Mantén el bucket R2 privado. Los archivos de la galería se sirven a través de la API, que comprueba la visibilidad de cada álbum.
- Configura `CRM_SETUP_CODE` como secreto del servidor con un valor aleatorio exclusivo de ese entorno de 20 a 256 caracteres. Crea el propietario por HTTPS y retira el secreto después de activar la cuenta. El acceso anterior por correo simulado ya no está habilitado.
- Prueba el acceso y la publicación en el entorno de destino. Comprueba la compatibilidad con Node.js y que el tiempo de CPU del Worker admita la verificación de contraseñas con scrypt.
- El CRM descarga el conjunto de datos autorizado al abrir la sesión. Para volúmenes grandes conviene trasladar la búsqueda y la paginación al servidor.
