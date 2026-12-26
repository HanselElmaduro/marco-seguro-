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
git switch feature/crm
npm ci
npm run db:local
npm run dev
```

Abre [localhost:5173](http://localhost:5173). Si el puerto está ocupado, usa la dirección que indique la terminal. Para las siguientes sesiones basta con ejecutar `npm run dev`. Después de descargar cambios en las dependencias o migraciones, repite `npm ci` o `npm run db:local` según corresponda.

La base de datos de desarrollo se crea en `.wrangler/state`. El catálogo inicial y los álbumes vienen incluidos. Las solicitudes, los cambios guardados en producción y las cargas del propietario permanecen en sus servicios de origen.

## Acceso al CRM

Guarda [el enlace independiente del CRM](http://crm.localhost:5173/) en tus favoritos. Usa el mismo puerto que la web. El sitio público omite los enlaces internos y responde con 404 en las rutas privadas. La primera vez que abras el CRM local, elige tu usuario y contraseña y repite la contraseña para confirmarla. En cuanto crees la cuenta, el registro se cierra. Las siguientes veces solo tendrás que iniciar sesión. Puedes cambiar tus credenciales en **Mi cuenta**.

Desde **Contenido web → Trabajos → Nuevo álbum**, combina fotos y videos, elige la portada y guarda un borrador o pulsa **Publicar en la web**. Los álbumes publicados aparecen en **Trabajos realizados** y los cuatro primeros se muestran en Inicio. Las cargas locales solo aparecen en la web local.

Consulta la [guía del CRM](docs/crm.md) para configurar los dos dominios y el proceso de facturación. En producción, el panel queda deshabilitado hasta configurar sus direcciones HTTPS.

## Web pública y panel privado

| Ruta | Qué puedes hacer |
| --- | --- |
| [Inicio](app/page.tsx) | Recorrer la portada, la barra animada, el comparador y los trabajos destacados. |
| [Servicios](app/servicios/page.tsx) | Consultar detalles y añadir servicios a la cotización. |
| [Proyectos](app/proyectos/page.tsx) | Filtrar por servicio, foto o video, y navegar entre tomas de un álbum. |
| [Cotización](app/cotizacion/page.tsx) | Revisar servicios, añadir datos de contacto y enviar una solicitud. |
| [Nosotros](app/nosotros/page.tsx) y [Contacto](app/contacto/page.tsx) | Ver información del negocio, la ubicación y los canales de contacto. |
| [Administración](app/admin/page.tsx) | Gestionar solicitudes, servicios, proyectos, logos y redes con acceso de propietario. |
| [CRM](app/crm/) | Publicar álbumes, administrar accesos, gestionar clientes, emitir documentos, consultar saldos y programar trabajos. |

La selección de servicios se conserva en el navegador. Al enviar el formulario, el servidor guarda una solicitud en D1. El enlace a WhatsApp abre un mensaje que el visitante puede revisar y enviar por separado.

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

Las pruebas cubren credenciales, formatos de archivos, cálculos, estados, restricciones de la base de datos y generación de PDF. TypeScript comprueba los tipos. La compilación genera los archivos estáticos y el Worker en `dist/`. Para probar la compilación localmente, ejecuta `npm run start`.

## Alcance

Esta versión incluye la web, el panel de solicitudes y el CRM. Los PDF son documentos internos sin valor fiscal. La emisión de NCF y e-CF queda fuera de esta versión. El repositorio conserva el código de la web y sus recursos. Subir un cambio a GitHub no actualiza por sí solo la versión publicada.

## Vercel

La [guía de publicación](docs/crm.md#publicar-en-vercel) explica cómo asignar las dos direcciones al mismo proyecto, preparar el almacenamiento privado y crear la primera cuenta. La base local de pruebas permanece en tu equipo.

El panel **Contenido web** muestra los álbumes originales y los proyectos del catálogo junto a las nuevas cargas. Incluye la portada, los servicios, las comparaciones y los datos de marca. Consulta [cómo gestionarlos y actualizar la base local](docs/crm.md#contenido-web).

### Entrega al dueño

Desde **Mi cuenta → Entregar el CRM** se puede generar un enlace privado de un solo uso válido por 24 horas. El dueño elige su correo y contraseña sin verificación por correo. Se conservan los datos del negocio y se revoca el acceso del administrador anterior. Consulta los [pasos de entrega](docs/crm.md#entregar-el-crm-al-propietario).

En **Usuarios**, el dueño invita a empleados por correo y gestiona sus accesos. Cada persona crea su propia contraseña desde el mensaje de invitación. Consulta [Usuarios e invitaciones](docs/crm.md#usuarios-e-invitaciones).
