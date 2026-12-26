# Marco Seguro · CRM

[Volver al proyecto](../README.md)

## Primera vez en Windows

Desde una copia local del repositorio, abre la terminal de PowerShell en la raíz del proyecto. Usa Node.js 22.13 o superior.

```powershell
git fetch origin
git switch feature/crm
npm.cmd ci
npm.cmd run db:local
npm.cmd run dev
```

Si ya tienes abierta la rama `feature/crm`, detén el servidor con Ctrl+C y ejecuta lo siguiente en la terminal del proyecto.

```powershell
git pull --ff-only origin feature/crm
npm.cmd run db:local
npm.cmd run dev
```

Si se pide confirmar las migraciones locales, pulsa Y y Enter. Abre [el CRM](http://crm.localhost:5173/). Si la terminal indica otro puerto, cambia solo el número de puerto y conserva `crm.localhost`. El usuario admite de 3 a 32 caracteres y se guarda en minúsculas. La contraseña admite de 12 a 128 caracteres. No compartas el código ni subas `.dev.vars` a Git.

La primera vez que abras el CRM local, elige tu usuario, escribe dos veces la contraseña y pulsa **Crear cuenta y entrar**. El registro se cierra al crear la cuenta. Si ya existe, verás directamente el inicio de sesión. A partir de entonces solo necesitas `npm.cmd run dev` para arrancar el servidor y tu usuario y contraseña para entrar. Guarda la contraseña en un gestor. No hay recuperación por correo.

En **Mi cuenta**, confirma tu contraseña actual para cambiar la clave. El correo de acceso se conserva. Al guardar se cierran las demás sesiones. Cada sesión dura ocho horas. Usa el botón de salida junto al nombre de usuario para cerrarla antes.

## Publicar fotos y videos

1. Abre **Contenido web → Trabajos → Nuevo álbum**. Pon un título, selecciona un servicio y añade una descripción si lo deseas.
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

## Acceso

Esta versión permite crear una sola cuenta inicial desde el CRM local. Después, solo el administrador puede invitar a empleados desde **Usuarios**. Las cuentas existentes conservan sus permisos y contraseñas.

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

Prueba que `/crm`, `/admin`, `/api/sesion`, `/api/usuarios`, `/api/entrega` y `/api/crm` devuelvan 404 en la web pública. Verifica que el dominio privado abra el inicio de sesión y que una cotización enviada desde la web llegue a **Solicitudes**. El acceso por una dirección separada mantiene el inicio de sesión obligatorio. Quien conozca ese dominio puede ver el formulario de acceso.

## Verificación antes del despliegue

- Ejecuta `npm run test:crm`, `npm run typecheck` y `npm run build`. Las pruebas automáticas usan SQLite en memoria y datos ficticios.
- Aplica las migraciones D1 pendientes, incluida [0002_accounts_gallery.sql](../drizzle/0002_accounts_gallery.sql), y configura los enlaces `DB` y `BUCKET`. Mantén el bucket R2 privado. Los archivos de la galería se sirven a través de la API, que comprueba la visibilidad de cada álbum.
- En producción solo se permite iniciar sesión. Antes de habilitar el dominio privado, prepara la cuenta en D1. Si ya existe, consérvala. Para una base nueva, transfiere por un canal privado únicamente la fila con `id = 'owner'` de `crm_accounts` desde la instalación local de confianza. Conserva el hash de la contraseña y excluye las sesiones y los intentos de inicio de sesión. No subas datos de acceso al repositorio.
- Prueba el acceso y la publicación en el entorno de destino. Comprueba la compatibilidad con Node.js y que el tiempo de CPU del Worker admita la verificación de contraseñas con scrypt.
- El CRM descarga el conjunto de datos autorizado al abrir la sesión. Para volúmenes grandes conviene trasladar la búsqueda y la paginación al servidor.

## Publicar en Vercel

Esta opción usa un proyecto de Next.js con dos dominios HTTPS. Los pasos de D1 y R2 anteriores corresponden al despliegue con Cloudflare.

1. Selecciona la rama `feature/crm` y Node.js 24.x. El archivo `vercel.json` usa `npm ci` y `npm run build:vercel`. La ejecución local habitual sigue usando `npm run dev`.
2. Asigna los dos dominios al proyecto. Configura `PUBLIC_ORIGIN` y `CRM_ORIGIN` para producción, con el formato que se indica en **Direcciones separadas**. Los demás dominios sirven únicamente la parte pública.
3. Conecta un almacén de Vercel Blob **privado**, exclusivo del proyecto, con `BLOB_READ_WRITE_TOKEN` en producción. No compartas los secretos de producción con vistas previas de terceros.
4. En una base vacía, genera una invitación privada con `node scripts/first-access.mjs https://tu-crm.example.com`, sustituyendo el dominio. Copia solo el valor de `CRM_FIRST_LINK_SHA256` en las variables de producción. Después del despliegue abre el enlace privado que imprime la terminal y elige tu usuario y contraseña. Guarda el enlace fuera de Git y no lo compartas. Solo permite crear la primera cuenta. Retira la variable tras crearla. Las cuentas locales no se copian.
5. Prueba el formulario de cotización, el acceso y la publicación de un álbum. Verifica que las direcciones internas devuelvan 404 en el sitio público.

Los datos de esta versión para volúmenes pequeños se guardan en un archivo SQLite privado. Cada escritura comprueba la versión del archivo y reintenta el lote si hay cambios simultáneos. El coste de transferencia aumenta con los registros y el tráfico. Planifica copias de seguridad y una base transaccional administrada si crece el volumen. Las fotos y los videos se almacenan por separado. No borres ni hagas público el almacén.

## Contenido web

El propietario puede buscar y filtrar trabajos por servicio, estado y tipo de archivo. Pulsa **Ver** para recorrer las fotos y reproducir los videos. La migración [0003](../drizzle/0003_existing_works.sql) registra 17 álbumes originales en la misma galería que las nuevas publicaciones. Los 7 proyectos del catálogo también aparecen aquí con acceso a su editor. En conjunto son 77 fotos y 5 videos iniciales. Retirar un álbum original lo oculta de la galería, pero sus archivos estáticos siguen disponibles en sus direcciones originales.

**Portada** y **Antes y después** muestran el material usado por la web. Los ejemplos ilustrativos y la identidad fija se consultan aquí y se cambian desde el código. **Servicios** y **Marca y contacto** enlazan a los editores de servicios, logos e Instagram. En desarrollo, después de actualizar el repositorio ejecuta `npm.cmd run db:local` en Windows para registrar los álbumes existentes. En Vercel la migración se aplica automáticamente.

## Entregar el CRM al propietario

El enlace privado permite al dueño elegir su correo y contraseña en una sola visita. El correo sirve de usuario y no se verifica por mensaje. La entrega funciona aunque Resend esté desactivado. Se conservan los datos del negocio.

1. Revisa **Usuarios** y suspende las cuentas de prueba que ya no hagan falta. Los empleados activos conservan su acceso.
2. En **Mi cuenta → Entregar el CRM**, escribe tu contraseña actual, pulsa **Generar enlace privado** y luego **Copiar enlace**. Solo podrás copiarlo en ese momento.
3. Envía el enlace directamente al dueño por un canal privado. Cualquiera que tenga el enlace puede tomar el control. Es de un solo uso y vence en 24 horas. Si se pierde o se comparte por error, pulsa **Cancelar enlace** y genera uno nuevo. Las invitaciones de entrega del sistema anterior se deben reemplazar por un enlace nuevo.
4. El dueño abre el enlace, escribe su correo dos veces, elige y repite una contraseña de 12 a 128 caracteres y pulsa **Crear mi cuenta**. Debe usar una dirección distinta a las de empleados e invitaciones de empleado pendientes.
5. Al completarse la entrega, se cierran las sesiones del administrador anterior y sus credenciales dejan de funcionar. El nuevo dueño pulsa **Iniciar sesión** y accede al CRM con sus datos. Abrir el enlace por sí solo no cambia el acceso.

### Configuración del remitente para empleados

El servidor usa [Resend](https://resend.com/docs/api-reference/emails/send-email). Configura en Vercel el secreto de envío `RESEND_API_KEY`, una dirección de un dominio verificado en `CRM_MAIL_FROM` y el origen privado HTTPS en `CRM_ORIGIN`. Usa solo la dirección del remitente, sin nombre ni corchetes. Desactiva el seguimiento de clics en estos correos para mantener intacto el enlace de confirmación. Vuelve a desplegar después de configurar las variables. La dirección de envío es independiente del correo con el que el dueño entra al CRM.

Si faltan las variables se muestra un aviso en **Usuarios**. El remitente de prueba de Resend solo entrega mensajes al correo de la cuenta de Resend. Para invitar a otras direcciones verifica un dominio propio. En desarrollo aplica las migraciones con `npm run db:local`.

## Usuarios e invitaciones

Al cambiar el correo del propietario se cancelan las invitaciones pendientes del administrador anterior.

1. El administrador abre **Usuarios**, escribe el correo del empleado y pulsa **Enviar invitación**. El remitente debe estar configurado como se explica arriba.
2. El empleado recibe el enlace en su correo y elige su contraseña. Su dirección verificada es su usuario. La invitación es personal, de un solo uso y válida durante 48 horas.
3. En **Usuarios** se pueden buscar cuentas, filtrar por estado y cancelar o reenviar una invitación. Un reenvío sustituye al enlace anterior. Se permite un envío por minuto para cada dirección y hasta 30 intentos por hora para el equipo.
4. **Suspender** cierra las sesiones del empleado. **Reactivar** permite iniciar una sesión nueva. Las dos acciones conservan los registros de negocio.

Los empleados tienen el perfil **Ventas**. Pueden consultar y gestionar clientes, solicitudes, cotizaciones, facturas e instalaciones. Solo el administrador puede gestionar usuarios y contenido web, registrar abonos o anular documentos. En desarrollo aplica [0005_team.sql](../drizzle/0005_team.sql) con `npm run db:local`. En Vercel se aplica al abrir la base de datos.
