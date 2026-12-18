# Pet Finder

Aplicación para publicar mascotas perdidas, buscar reportes cercanos y enviar posibles avistajes por email. El frontend usa HTML, CSS y JavaScript vanilla. El backend usa Node.js, Express y TypeScript, organizado en modelos, servicios, controladores, rutas y middleware.

## Funciones

- Registro e ingreso con email y contraseña. Contraseñas con bcrypt; sesiones con JWT.
- Perfil básico y reportes propios. Solo el dueño puede editar o eliminar su reporte.
- Edición de localidad y cambio de contraseña desde el perfil.
- Foto en Cloudinary; datos principales en PostgreSQL con Sequelize.
- Búsqueda geográfica en Algolia: devuelve IDs; la API recupera los reportes completos desde PostgreSQL.
- Avisos de avistaje enviados al email del dueño con Resend.
- Geolocalización del navegador y coordenadas manuales. Si se configura Mapbox, aparece un mapa para elegir la ubicación al crear o editar.

## Requisitos

- Node.js 20 o superior y npm.
- PostgreSQL y una base de datos vacía llamada, por ejemplo, `pet_finder`.
- Cuentas y credenciales de Cloudinary, Algolia y Resend para probar esas integraciones.

## Instalación local

1. Abrí una terminal en esta carpeta y ejecutá `npm install`.
2. Creá una base de datos PostgreSQL. Por ejemplo, con `psql`: `CREATE DATABASE pet_finder;`.
3. Copiá `.env.example` a `.env` y completá `DATABASE_URL` y `JWT_SECRET`. Generá `JWT_SECRET` con una cadena aleatoria de al menos 32 caracteres. No subas `.env` al repositorio.
4. Completá las credenciales de los servicios externos en `.env` según la tabla siguiente.
5. Ejecutá `npm run dev` y abrí `http://localhost:3000`. El servidor crea las tablas mediante `sequelize.sync()` al iniciar.

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto local, por defecto 3000. |
| `DATABASE_URL` | URL de conexión PostgreSQL. |
| `DATABASE_SSL` | `true` si el proveedor de PostgreSQL exige SSL. |
| `JWT_SECRET` | Clave privada para firmar JWT. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Subida de fotos. |
| `ALGOLIA_APP_ID`, `ALGOLIA_API_KEY`, `ALGOLIA_INDEX_NAME` | Índice de búsqueda. La clave debe permitir escritura y búsqueda. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Envío de avisos. El remitente debe pertenecer a un dominio verificado en Resend. |
| `MAPBOX_PUBLIC_TOKEN` | Token público opcional para mostrar el mapa. |
| `FRONTEND_ORIGIN` | Origen de GitHub Pages autorizado a llamar a la API, por ejemplo `https://usuario.github.io`. |

Si faltan credenciales, la función que depende de ellas responde `503` con un mensaje claro. La base de datos y `JWT_SECRET` son obligatorios para iniciar. Se puede registrar e ingresar sin Cloudinary, Algolia o Resend, pero publicar exige Cloudinary, buscar cerca exige Algolia y enviar un aviso exige Resend.

## Cómo probar

1. Iniciá el servidor y verificá `GET /api/health`.
2. Registrá un usuario. Abrí **Perfil** y cambiá el nombre.
3. Con Cloudinary configurado, publicá una mascota con foto JPG, PNG o WebP de hasta 5 MB, lugar y coordenadas. El navegador puede dar tu ubicación. Con Mapbox configurado, también podés hacer clic en el mapa.
4. Abrí **Mis reportes**, editá el reporte y probá cambiarlo a `encontrada`. Volvelo a `perdida` para probar la búsqueda.
5. Con Algolia configurado, buscá con las mismas coordenadas y radio de 10.000 metros. Si agregaste las credenciales después de crear reportes o hubo un fallo de indexación, ejecutá `npm run reindex`.
6. Abrí el reporte y enviá un aviso con otro nombre, email y mensaje. Verificá la llegada al email del dueño con Resend configurado.
7. Para verificar permisos, iniciá sesión con otra cuenta e intentá editar o eliminar el reporte ajeno: la API debe responder `403`.

El navegador necesita un contexto seguro para la geolocalización; `localhost` funciona en desarrollo. Podés ingresar coordenadas manualmente si el permiso de ubicación no está disponible.

## API principal

| Método y ruta | Función |
| --- | --- |
| `POST /api/auth/register`, `POST /api/auth/login` | Registro e ingreso. |
| `GET /api/me`, `PATCH /api/me`, `PATCH /api/me/password` | Ver y editar perfil o cambiar contraseña; requiere `Authorization: Bearer <token>`. |
| `GET /api/reports/mine` | Reportes propios; requiere JWT. |
| `POST /api/reports` | Crear reporte; requiere JWT y `multipart/form-data` con `photo`. |
| `PATCH /api/reports/:id` | Editar reporte propio; admite nueva foto opcional. |
| `DELETE /api/reports/:id` | Eliminar reporte propio. |
| `GET /api/reports/:id` | Ver reporte. |
| `GET /api/reports/nearby?latitude=...&longitude=...&radius=10000` | Buscar mascotas perdidas cercanas. El radio está en metros (100 a 50.000). |
| `POST /api/reports/:id/sightings` | Enviar `name`, `phone`, `location` y `message` opcional al dueño por Resend. |

El cuerpo de un reporte contiene `petName`, `description`, `status` (`perdida` o `encontrada`), `location`, `latitude`, `longitude` y `photo` al crear. La API aplica límites de intentos al ingreso, registro y avistajes.

## Estado de la entrega

**URL de producción:** pendiente de agregar aquí después del despliegue.

**Colección de Postman:** pendiente de agregar aquí cuando esté disponible.

La consigna se recibió después de crear el proyecto. La interfaz móvil se adaptó a las capturas compartidas de Figma (colores, barra superior, menú, formularios y tarjetas). Las ilustraciones originales de Figma todavía no están disponibles, por lo que se usan símbolos temporales. No se configuraron credenciales reales ni se probó el flujo completo contra PostgreSQL y los servicios externos en este entorno.

## Publicación en dos servicios

GitHub Pages puede servir el frontend, pero la API Express y PostgreSQL necesitan Railway u otro servidor. La carpeta `public/` contiene el frontend fuente. `npm run build:pages` genera una copia en `docs/` para GitHub Pages sin modificar `public/`. El flujo de GitHub Actions en `.github/workflows/pages.yml` publica esa carpeta al subir cambios a `main`. En la configuración del repositorio, activá **Settings → Pages → Build and deployment → GitHub Actions**. Si se ejecuta sin `PUBLIC_API_URL`, la página queda como vista previa y muestra un aviso cuando se intenta llamar a la API. Para la versión conectada, ejecutá `PUBLIC_API_URL=https://tu-api.up.railway.app npm run build:pages` antes de subir los cambios. En PowerShell: `$env:PUBLIC_API_URL='https://tu-api.up.railway.app'; npm run build:pages`.

En Railway, desplegá este repositorio como servicio Node con comando de compilación `npm ci && npm run build` y comando de inicio `npm start`. Agregá PostgreSQL y establecé `DATABASE_URL` como referencia a su URL de conexión. Completá `JWT_SECRET` y `FRONTEND_ORIGIN` con el origen de GitHub Pages, por ejemplo `https://usuario.github.io` (sin la ruta del repositorio). El servidor utiliza el `PORT` que provee Railway. Agregá las claves de Cloudinary, Algolia y Resend después; esos servicios no son necesarios para mostrar la vista previa, pero sí para probar sus funciones.
