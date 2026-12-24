# Mantenimiento de Marco Seguro

[Volver al README](../README.md)

## Probar la administración en local

1. Sigue la [guía del CRM](crm.md) para aplicar las migraciones y crear la cuenta del propietario.
2. Entra al [CRM local](http://crm.localhost:5173/) y selecciona **Administrar web**. El panel está reservado al propietario. La página pública no enlaza al panel.
3. Haz las pruebas con datos ficticios. Mantén el servidor de desarrollo en tu equipo.

## Contenido y fotografía

- En [app/data.ts](../app/data.ts) se definen el catálogo inicial, el teléfono de WhatsApp y los estados de las solicitudes. Si el administrador ya guardó un catálogo, sus cambios tienen prioridad sobre los valores iniciales.
- En [app/works.ts](../app/works.ts) se organizan 17 álbumes con 70 fotos y 5 videos. Cada número corresponde a un archivo en [public/obras/](../public/obras/) y a su vista previa WebP en [mini/](../public/obras/mini/). Mantén los ceros iniciales para los números del 01 al 09. Registra la duración y el título de cada video en `clips`.
- Usa **CRM → Galería web** para publicar álbumes mixtos. La portada muestra los cuatro primeros álbumes. [app/portfolio.tsx](../app/portfolio.tsx) combina estos álbumes con las entradas administrables. Cada categoría corresponde al identificador de un servicio.
- En **Administración → Proyectos**, carga la foto del resultado como imagen principal. Añade una foto anterior del mismo lugar con un encuadre similar para activar el comparador. Los pares reales tienen prioridad. El carrusel identifica los ejemplos ilustrativos. La terraza de portada y las cuatro primeras imágenes de servicios también son ilustrativas.
- En **Administración → Logos**, añade imágenes de marcas autorizadas. Cuando no hay logos configurados, la franja presenta las miniaturas de los servicios. Los iconos de marca y cotización están en [public/iconos/](../public/iconos/).
- En **Administración → Redes**, guarda el usuario o enlace de Instagram. Si el perfil queda vacío, el botón ofrece compartir la web.

## Datos y archivos

| Recurso | Función |
| --- | --- |
| D1, enlace `DB` | La tabla `content` conserva el catálogo y `requests` guarda las solicitudes de cotización. |
| R2, enlace `BUCKET` | Almacena los archivos que carga el propietario desde el panel. |
| [wrangler.local.json](../wrangler.local.json) | Configura la base de desarrollo para las migraciones locales. |
| [.openai/hosting.json](../.openai/hosting.json) | Declara los nombres de los enlaces que lee Vite. La copia para GitHub omite el identificador de la publicación original. |

La API de archivos admite JPEG, PNG, WebP, MP4 y WebM de hasta 25 MiB. Quitar una entrada del catálogo conserva el archivo original en R2. Los álbumes del CRM usan un espacio separado en R2. Al retirar un álbum, el servidor deja de servir sus archivos a los visitantes. Eliminar el borrador elimina también sus archivos. Evita subir documentos privados o información de clientes.

Para modificar el esquema, edita [db/schema.ts](../db/schema.ts), ejecuta `npm run db:generate`, revisa el SQL nuevo en [drizzle/](../drizzle/) y ejecuta `npm run db:local`. El comando aplica únicamente las migraciones locales pendientes. Conserva el historial de migraciones en Git.

## Comprobaciones antes de publicar

- Ejecuta `npm run typecheck` y `npm run build`.
- Revisa en móvil y escritorio la portada, el menú, la barra animada y el botón **Antes y después**.
- Abre un álbum, cambia de foto y prueba el filtro de videos y la reproducción.
- Añade un servicio, recarga la página y envía una solicitud de prueba en local. Comprueba que aparece en el panel y que se puede cambiar su estado.
- Verifica que solo las cuentas autorizadas vean las solicitudes y que solo el propietario pueda publicar en la galería.
- Revisa los archivos del commit. Excluye secretos, datos personales, bases locales, dependencias y compilaciones.
