# Guide San Juan del Sur

Guía web multilingüe (es · en · fr · de · it · pt) de negocios de San Juan del Sur, Nicaragua, con sitio público indexable y un panel privado en `/admin` para una sola persona.

Desarrollada por Webflux Soluciones Digitales · Jezer Balladares

## Entornos actuales

| Qué | Dónde |
|---|---|
| Sitio público | https://guide-san-juan-del-sur.netlify.app (redirige a `/es`, `/en`, …) |
| Panel | https://guide-san-juan-del-sur.netlify.app/admin (único administrador: la cuenta creada en Supabase Auth) |
| Código | https://github.com/webfluxapp-dot/guide-san-juan-del-sur (rama `main`; cada push despliega) |
| Base de datos | Supabase, proyecto `guide-san-juan-del-sur` (`xnxjehnfklcbtprubugi`), región Américas |
| Hosting | Netlify, proyecto `guide-san-juan-del-sur` |

> Este proyecto de Supabase es el de **producción**. Para desarrollo creá otro proyecto y usá sus variables en `.env.local`.

## Tecnología

- **Next.js 15** (App Router, TypeScript, renderizado en servidor e ISR) — páginas públicas con HTML completo desde la primera respuesta.
- **Supabase**: Postgres + Auth + Storage, con RLS en cada tabla y bucket.
- **Netlify** para el despliegue (adaptador oficial de Next.js, detectado automáticamente).
- Sin librerías de UI: CSS propio adaptable (Barlow + Inter).

## Cómo funciona la publicación

- Las tablas editoriales (`businesses`, `offer_items`, `reviews`, `posts`, `media`…) solo las lee y escribe el administrador (RLS con `is_admin()`).
- Al **publicar**, el servidor arma una instantánea y la guarda en `public_businesses` / `public_posts`. El público **solo** lee esas tablas. Por eso:
  - un borrador nunca aparece en búsquedas, fichas relacionadas, API, sitemap ni medios públicos;
  - si editás una ficha publicada, el visitante sigue viendo la última versión publicada hasta que pulses «Publicar cambios».
- **Medios**: todo se sube al bucket privado `media` (original + tamaños 480/960/1600 en WebP generados en el navegador). Al publicar, solo los tamaños adaptados de los archivos en uso se copian al bucket público `public-media`; al retirar, se quitan si ya nadie los usa. Los originales nunca son públicos.
- Al publicar/retirar se invalida la caché de todo el sitio (directorios, fichas, sitemap e idiomas).
- Cambiar un slug ya publicado crea una redirección 301 automática (`slug_redirects`).

## Estructura

```
app/[locale]/…            sitio público por idioma (/es, /en, /fr, /de, /it, /pt)
app/admin/…               panel (login, recuperación, tablero, editores, vista previa)
app/admin/actions.ts      publicar, retirar, archivar, restaurar, eliminar (verifica admin en servidor)
components/               vistas públicas y kit del panel
lib/core.ts               WhatsApp, temporada, precios (con pruebas en lib/core.test.ts)
lib/i18n.ts               rutas traducidas y textos de interfaz en seis idiomas
lib/snapshot.ts           construcción de la versión publicada
supabase/migrations/      esquema, RLS, buckets y políticas de storage
supabase/seed.sql         contenido editorial inicial (guía en 6 idiomas, zonas, precios, fuentes) y 2 borradores de prueba
```

## Instalación local

```powershell
npm install
copy .env.example .env.local   # completá las variables
npm run dev                     # http://localhost:3000
npm test                        # pruebas de lógica (WhatsApp, temporada, precios)
npm run build                   # compilación de producción
```

Variables (`.env.example`):

| Variable | Dónde se obtiene |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → anon / publishable key (pública, protegida por RLS) |
| `NEXT_PUBLIC_SITE_URL` | URL pública del sitio, sin barra final |

No se usa la clave `service_role`: el panel trabaja con la sesión del administrador y RLS. **Nunca** pongas contraseñas ni claves privadas en el código.

**Desarrollo y producción separados:** creá dos proyectos de Supabase (por ejemplo `guide-sjds-dev` y `guide-sjds-prod`) y usá sus variables en `.env.local` y en Netlify respectivamente.

## Configurar Supabase (una vez por proyecto)

1. **SQL Editor** → pegá y ejecutá `supabase/migrations/0001_schema.sql`. Si Supabase avisa «Potential issue detected… without enabling RLS», elegí «Run and enable RLS»: la migración ya activa RLS en todas las tablas (el aviso no detecta el bloque `do $$`).
2. **SQL Editor** → pegá y ejecutá `supabase/seed.sql`.
3. **Authentication → Sign In / Providers → Email**: dejá Email habilitado y **desactivá «Allow new users to sign up»** (sin registro público).
4. **Authentication → Users → Add user → Create new user**: correo del propietario y una contraseña fuerte (la escribe el propietario; marcá «Auto Confirm User»).
5. Copiá el **User UID** de ese usuario y ejecutá en SQL Editor:
   ```sql
   insert into app_admin (user_id) values ('PEGÁ-AQUÍ-EL-UID');
   ```
   Solo ese identificador inmutable puede escribir. Cualquier otra sesión no ve borradores ni modifica nada.
6. **Authentication → URL Configuration**: Site URL = la URL del sitio; en Redirect URLs agregá `https://TU-DOMINIO/admin/auth/callback` (y `http://localhost:3000/admin/auth/callback` en desarrollo). Es el enlace de recuperación de contraseña.
7. Storage: la migración crea `media` (privado) y `public-media` (público), con límite de 50 MB por archivo y tipos permitidos.

### Límites de carga (documentados y ajustables)

| Tipo | Límite por defecto | Dónde se cambia |
|---|---|---|
| Imagen (JPG, PNG, WebP, AVIF) | 15 MB | Panel → Ajustes |
| Video (MP4, WebM) | 50 MB | Panel → Ajustes (máx. del bucket: 50 MB en plan gratuito) |
| PDF | 10 MB | Panel → Ajustes |
| Subtítulos (VTT) | 500 KB | Panel → Ajustes |

El tipo se valida por los primeros bytes reales del archivo (no por la extensión) y el bucket vuelve a validar tipo y tamaño.

## Despliegue en Netlify

1. Subí este repositorio a GitHub.
2. Netlify → **Add new site → Import an existing project** → GitHub → elegí el repositorio. Netlify detecta Next.js (`netlify.toml` ya define `npm run build`).
3. **Site configuration → Environment variables**: cargá `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `NEXT_PUBLIC_SITE_URL` (las del proyecto de **producción**).
4. Deploy. Cada `git push` a la rama principal vuelve a desplegar.
5. Volvé a Supabase → URL Configuration y poné la URL definitiva de Netlify.

### Dominio propio

1. Netlify → **Domain management → Add a domain** → seguí las instrucciones (DNS de Netlify o registros `A`/`CNAME` en tu proveedor). HTTPS se activa solo.
2. Actualizá `NEXT_PUBLIC_SITE_URL` en Netlify y redeployá.
3. Actualizá Site URL y Redirect URLs en Supabase.

### Google Search Console

1. https://search.google.com/search-console → **Agregar propiedad** → tipo «Dominio» → verificá con el registro TXT que te indica Google en tu DNS.
2. **Sitemaps** → enviá `https://TU-DOMINIO/sitemap.xml`.
3. Revisá «Páginas» e «Internacional» después de unos días. No hay posiciones garantizadas en Google: el sitio entrega HTML rastreable, títulos y descripciones únicos, canonical, hreflang, sitemap y datos estructurados verificables.

## Instrucciones breves para el propietario

### Incorporar el primer hotel
1. Ingresá en `/admin` → **Agregar negocio** → nombre, categoría «Hotel» y zona → **Crear borrador y continuar**.
2. **1. Datos básicos**: resumen (obligatorio), historia, dirección y referencias, enlace al mapa. **Guardar borrador**.
3. **2. Servicios**: marcá servicios y pagos, horario de entrada/salida → **Guardar borrador**. Horarios por día → **Guardar horarios**.
4. **3. Oferta** → **Agregar habitación**: capacidad, camas, precio, moneda, unidad («por noche»), ocupación y fotos → **Guardar**.
5. **4. Imágenes y videos**: subí fotos reales del hotel (con permiso), elegí la portada y completá el texto alternativo. Para videos con voz, subí póster y subtítulos.
6. **6. Traducciones y SEO**: revisá cada idioma y marcá «Publicar esta traducción» solo cuando esté lista.
7. **7. Vista previa y publicación** → **Abrir vista previa** → **Publicar**.

### Modificar un menú
Negocios → el restaurante → **3. Oferta**: editá el plato (precio, disponibilidad, categoría) → **Guardar** → paso 7 → **Publicar cambios**. Hasta ese momento el sitio sigue mostrando el menú anterior.

### Publicar una reseña
Ficha del negocio → **5. Reseñas** → **Agregar reseña**: texto, fecha, nombre autorizado o iniciales, procedencia, puntuación opcional y la evidencia o autorización (privada). Estado «Publicada» → **Guardar** → paso 7 → **Publicar cambios**. Marcá «Testimonio facilitado por el negocio» cuando corresponda: esos no cuentan en el promedio.

### Apagar la campaña navideña
Panel → **Ajustes** → desmarcá «Campaña activada» (o cambiá las fechas) → **Guardar**. La portada vuelve a la versión costera en pocos minutos, sin volver a desplegar. Sin tocar nada, la campaña termina sola el 6 de enero de 2027 a las 23:59 (hora de Managua).

### Retirar o corregir un precio vencido
Panel → **Precios**: actualizá el monto y la fecha de revisión, o cambiá el estado a «Retirado».

## Contacto centralizado

Todas las consultas comerciales van a Guide: `+505 5767 3585` (`https://wa.me/50557673585`, `tel:+50557673585`). Se configura en un solo lugar: `lib/core.ts` (`CONTACT`). El número no se publica como teléfono de los comercios en los datos estructurados. Las emergencias (Policía 118 · Ambulancia 128) se editan en Ajustes.

## Contenido inicial y fotos

- La guía del destino, zonas, precios de referencia (revisados el 28/11/2026) y fuentes editoriales se cargan publicados.
- «Hotel de prueba (borrador)» y «Restaurante de prueba (borrador)» son fichas técnicas marcadas como prueba: no se pueden publicar.
- Fotos de destino en `public/img/` (bahía, mirador, surf, tortuga, costa). Se usan solo como fotos del destino, nunca como foto de un negocio.
- **Una de las fotos entregadas (vista de la bahía con la marca de agua «AdobeStock_288191623») no se usó**: es una imagen de stock sin licencia. Si se adquiere la licencia, puede agregarse.

## Resultados de las pruebas de aceptación (28/11/2026, en producción)

Probado en https://guide-san-juan-del-sur.netlify.app con la cuenta de administrador real. Las fichas de prueba quedaron **retiradas y marcadas como prueba**.

| # | Prueba | Resultado |
|---|---|---|
| 1 | Crear hotel con habitación (US$55/noche), 2 fotos, video con póster, reseña manual 5★; vista previa; publicar; editar a US$60 (el público siguió viendo 55 hasta «Publicar cambios»); retirar (404) | ✅ Persistencia comprobada tras recargar. Datos cargados en vista de escritorio; pantallas revisadas a 375 y 360 px |
| 2 | Buscar restaurante por zona (Maderas), leer menú HTML por categorías (US$12 y C$239 → aprox. US$6.53), «Consultar este plato» | ✅ Mensaje con plato + negocio + URL hacia wa.me/50557673585; al no abrirse WhatsApp aparece «Copiar número / mensaje»; filtros conservados al volver |
| 3 | «Incorporá mi servicio» desde Restaurantes con «Cafetería Ñandú», «(2º piso)» | ✅ Categoría preseleccionada; tildes, Ñ, paréntesis y º codificados |
| 4 | Visitante anónimo vía API: leer borradores, reseñas (evidencia), `app_admin`; insertar/editar; listar bucket privado; subir; registrarse | ✅ Todo rechazado (42501 / 401 / signup_disabled). Original privado → 400; copia pública solo mientras está publicado |
| 5 | Nota creada desde la ficha del hotel, publicada en ES y EN; enlaces hotel↔nota; selector de idioma conserva la entidad; título, canonical, `lang` y cuerpo correctos en el HTML inicial | ✅ |
| 6 | Filtros vacíos («Sin coincidencias» + «Limpiar filtros»), precio ausente («Consultar precio»), 404 real, archivo falso rechazado por contenido, borrado de archivo en uso bloqueado, vencimiento de la campaña (portada vuelve a la versión costera sin redeploy), 360 px sin desborde horizontal, noindex en filtros/búsqueda, hreflang solo de versiones publicadas | ✅ |
| 7 | `next build` local y despliegue en Netlify | ✅ |

Fallos encontrados durante las pruebas y corregidos: tarjeta de oferta que se cerraba al renombrar; falso «Sin guardar» tras guardar; doble portada al subir varias fotos juntas; fecha por defecto en UTC; aviso para recargar si el sitio se redesplegó con el panel abierto; **portada 404 tras revalidar en Netlify** (se quitó `dynamicParams = false`).

**No probado en vivo:** el correo real de recuperación de contraseña (no se envió para no generar correos al propietario; la ruta y las URLs de retorno están configuradas), una segunda cuenta autenticada no administradora (el registro está desactivado; las políticas exigen `is_admin()` y el login rechaza cuentas fuera de `app_admin`), lectores de pantalla y prueba manual con teclado completo.

**Pendiente del propietario:** fotos reales con permiso para cada negocio, revisar las traducciones antes de marcarlas como publicadas, dominio propio y Search Console (pasos arriba), decidir si el repositorio de GitHub debe ser privado (hoy figura como público; no contiene secretos).

## Asistente de reservas (botón «Agendar»)

Botón flotante en todas las páginas públicas, en los 6 idiomas (`components/ChatAgenda.tsx`). Guía al visitante paso a paso: tipo (hospedaje, mesa, experiencia u otra cita) → negocio (en una ficha ofrece primero ese negocio; si no sabe, pide recomendaciones) → fecha o fechas de llegada/salida (no permite fechas pasadas ni salida antes de la llegada) → hora → personas → nombre → notas. Al final arma un mensaje ordenado y lo abre en WhatsApp hacia la central +505 5767 3585, con opción de copiarlo.

- Es una **solicitud**, no una reserva confirmada: el asistente lo dice explícitamente y Guide confirma la disponibilidad con el negocio.
- No guarda datos personales en la base ni usa servicios de IA de pago: no hay claves ni costos extra.
- Probado en vivo el 28/11/2026 (escritorio y 375 px): flujo completo, validación de fechas y mensaje con tildes y «Ñ» codificados.
- Se desactivó la insignia «Powered by Netlify» (Netlify → Project configuration → General) porque tapaba el botón.
