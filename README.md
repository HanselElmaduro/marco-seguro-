<p align="center">
  <img src="public/iconos/marca.webp" width="84" alt="Marco Seguro">
</p>

# Marco Seguro · Puertas y ventanas

Web de Marco Seguro en Bayaguana, República Dominicana. Los visitantes pueden explorar trabajos, comparar acabados y solicitar una cotización. El propietario gestiona el catálogo y las solicitudes en un panel privado.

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

## Organización del proyecto

| Ubicación | Contenido |
| --- | --- |
| [app/](app/) | Páginas, interfaz, estilos y contenido inicial en React y TypeScript. |
| [app/api/](app/api/) | Rutas del servidor para catálogo, solicitudes y archivos. |
| [db/](db/) y [drizzle/](drizzle/) | Esquema de datos y migraciones SQL para D1. |
| [public/](public/) | Imágenes, videos, miniaturas, iconos, tipografías y licencias. |
| [components/](components/), [hooks/](hooks/) y [lib/](lib/) | Componentes, utilidades e integración con el entorno de ejecución. |
| [worker/](worker/) y [scripts/](scripts/) | Entrada de Cloudflare Workers y herramientas de desarrollo y compilación con Vinext y Vite. |
| [docs/](docs/) | Configuración, edición del contenido y comprobaciones antes de publicar. |

## Verificar cambios

```sh
npm run typecheck
npm run build
```

El primer comando comprueba los tipos. El segundo genera los archivos estáticos y el Worker en `dist/`. Para probar la compilación localmente, ejecuta `npm run start`. La simulación de inicio de sesión se usa con `npm run dev`.

## Alcance

Esta versión incluye la web y el panel de solicitudes. El CRM y la facturación corresponden a una etapa posterior. El repositorio conserva el código de la web y sus recursos. Subir un cambio a GitHub no actualiza por sí solo la versión publicada.
