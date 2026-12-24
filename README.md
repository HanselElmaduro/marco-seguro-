<p align="center">
  <img src="public/iconos/marca.webp" width="84" alt="Marco Seguro">
</p>

# Marco Seguro · Puertas y ventanas

Web de Marco Seguro en Bayaguana, República Dominicana. Los visitantes pueden explorar trabajos, comparar acabados y solicitar una cotización. El propietario gestiona el catálogo y las solicitudes en un panel privado. El CRM conecta esas solicitudes con clientes, cotizaciones, facturas internas, abonos e instalaciones.

[Ver la web](https://marco-seguro-interiores.hanselh151.chatgpt.site/) · [Trabajos realizados](https://marco-seguro-interiores.hanselh151.chatgpt.site/proyectos) · [Guía de mantenimiento](docs/mantenimiento.md)

## Inicio rápido

Necesitas Git, Node.js 22.13 o superior y npm. Abre una terminal en la carpeta donde guardarás el proyecto.

```sh
git clone https://github.com/HanselElmaduro/marco-seguro-.git
cd marco-seguro-
npm ci
npm run db:local
npm run dev
```

Abre [localhost:5173](http://localhost:5173). Si el puerto está ocupado, usa la dirección que indique la terminal. Para las siguientes sesiones basta con ejecutar `npm run dev`. Después de descargar cambios en las dependencias o migraciones, repite `npm ci` o `npm run db:local` según corresponda.

La base de datos de desarrollo se crea en `.wrangler/state`. El catálogo inicial y los álbumes vienen incluidos. Las solicitudes, los cambios guardados en producción y las cargas del propietario permanecen en sus servicios de origen.

## Acceso al CRM

En desarrollo, antes de ejecutar `npm run dev`, prepara el perfil de prueba desde PowerShell.

```powershell
if (!(Test-Path .dev.vars)) { Copy-Item .dev.vars.example .dev.vars }
```

Abre [el CRM local](http://127.0.0.1:5173/crm) y pulsa **Entrar con ChatGPT**. El servidor de desarrollo simula una cuenta local. Si ya tenías un archivo `.dev.vars`, comprueba que `ADMIN_EMAIL` corresponda a `seedy@sites.test` solo en desarrollo. Guarda los secretos y los datos reales fuera de Git.

Consulta la [guía del CRM](docs/crm.md) para configurar permisos y probar el proceso de facturación.

## Recorrido de la web

| Ruta | Qué puedes hacer |
| --- | --- |
| [Inicio](app/page.tsx) | Recorrer la portada, la barra animada, el comparador y los trabajos destacados. |
| [Servicios](app/servicios/page.tsx) | Consultar detalles y añadir servicios a la cotización. |
| [Proyectos](app/proyectos/page.tsx) | Filtrar por servicio, foto o video, y navegar entre tomas de un álbum. |
| [Cotización](app/cotizacion/page.tsx) | Revisar servicios, añadir datos de contacto y enviar una solicitud. |
| [Nosotros](app/nosotros/page.tsx) y [Contacto](app/contacto/page.tsx) | Ver información del negocio, la ubicación y los canales de contacto. |
| [Administración](app/admin/page.tsx) | Gestionar solicitudes, servicios, proyectos, logos y redes con acceso de propietario. |

La selección de servicios se conserva en el navegador. Al enviar el formulario, el servidor guarda una solicitud en D1. El enlace a WhatsApp abre un mensaje que el visitante puede revisar y enviar por separado.

| [CRM](app/crm/) | Atender solicitudes, gestionar clientes, emitir documentos, consultar saldos y programar trabajos. |

## Organización del proyecto

| Ubicación | Contenido |
| --- | --- |
| [app/](app/) | Páginas, interfaz, estilos y contenido inicial en React y TypeScript. |
| [app/api/](app/api/) | Rutas del servidor para el CRM, catálogo, solicitudes y archivos. |
| [db/](db/) y [drizzle/](drizzle/) | Esquema de datos y migraciones SQL para D1. |
| [public/](public/) | Imágenes, videos, miniaturas, iconos, tipografías y licencias. |
| [components/](components/), [hooks/](hooks/) y [lib/](lib/) | Componentes, utilidades e integración con el entorno de ejecución. |
| [worker/](worker/) y [scripts/](scripts/) | Entrada de Cloudflare Workers y herramientas de desarrollo y compilación con Vinext y Vite. |
| [docs/](docs/) | Configuración, edición del contenido y comprobaciones antes de publicar. |

## Verificar cambios

```sh
npm run test:crm
npm run typecheck
npm run build
```

Las pruebas cubren cálculos, estados, restricciones de la base de datos y generación de PDF. TypeScript comprueba los tipos. La compilación genera los archivos estáticos y el Worker en `dist/`. Para probar la compilación localmente, ejecuta `npm run start`. La simulación de inicio de sesión se usa con `npm run dev`.

## Alcance

Esta versión incluye la web, el panel de solicitudes y el CRM. Los PDF son documentos internos sin valor fiscal. La emisión de NCF y e-CF queda fuera de esta versión. El repositorio conserva el código de la web y sus recursos. Subir un cambio a GitHub no actualiza por sí solo la versión publicada.
