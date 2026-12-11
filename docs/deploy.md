# Deploy gratis

Comanda online sin pagar nada, para mostrarlo en el portfolio. Cuando haya dominio propio y VPS se pasa al plan original (Docker Compose en un VPS, ver "Después" al final).

| Parte | Dónde | Plan gratis |
| --- | --- | --- |
| Web | Cloudflare Pages (`comanda.pages.dev`) | Sin límite de visitas; 100.000 llamadas por día a la Function que reenvía `/api` |
| API | Render (`comanda-api.onrender.com`) | 750 horas por mes; **se duerme tras 15 minutos sin uso** y tarda cerca de un minuto en despertar |
| Base | Neon (Postgres 17) | 1 GB y 100 horas de cómputo por mes; se apaga sola sin uso y no vence |
| Fotos | Cloudflare R2 | 10 GB |

## Decisiones

**Neon y no la base de Render.** La Postgres gratis de Render se borra a los 30 días y no tiene backups. Neon no vence.

**Las fotos tienen que ir a R2.** Render borra el disco del servicio cada vez que se duerme o se redespliega, así que con fotos en `apps/api/uploads` desaparecerían.

**La web reenvía `/api` a la API** (`apps/web/functions/api/[[path]].ts`). `comanda.pages.dev` y `comanda-api.onrender.com` son sitios distintos para el navegador, y la cookie de sesión (`SameSite=lax`) no viajaría entre ellos: el login no andaría. Con el reenvío el navegador ve un solo origen, como en desarrollo con el proxy de Vite. Por eso **no** se configuran `VITE_API_URL` ni `CORS_ORIGINS`.

**Las migraciones corren solas** al arrancar la API: el start de Render ejecuta `dist/migrate.js` y después el servidor (lo mismo que `pnpm --filter @comanda/api start:prod`). Cada deploy deja la base al día.

**pnpm con `corepack pnpm`**: usa la versión fijada en `package.json` (`packageManager`) sin instalar nada global, que en Render y Pages no siempre se puede.

**La API se duerme.** Es el costo del plan gratis: la primera visita después de un rato tarda un minuto. Para una demo de portfolio alcanza; para un local de verdad, no.

**Límite conocido:** el límite de intentos por IP se puede saltear llamando directo a `comanda-api.onrender.com` con un `X-Forwarded-For` inventado (desde la web no, porque la Function lo pisa). Para una demo no importa; en el VPS se cierra dejando la API accesible solo detrás del proxy.

## Pasos (una sola vez)

Hacelos en este orden: cada paso usa datos del anterior.

### 1. Base en Neon

1. Creá la cuenta en [neon.com](https://neon.com) (con GitHub).
2. *New project*: nombre `comanda`, Postgres 17, región **AWS US East 1 (N. Virginia)** (la misma zona que la API en Render).
3. En *Connect*, copiá la cadena de conexión. Tiene esta forma:
   `postgresql://usuario:clave@ep-xxxx.us-east-1.aws.neon.tech/neondb?sslmode=require`
   Guardala en tu gestor de contraseñas: es el `DATABASE_URL`.

### 2. Fotos en R2

Seguí `docs/fotos-r2.md`, con una diferencia en el paso 2: sin dominio propio, en el bucket andá a *Settings → Public Development URL → Enable*. Te da una dirección `https://pub-xxxx.r2.dev`, que va en `R2_PUBLIC_URL`. Cloudflare la limita para tráfico alto; para la demo sobra.

Para activar R2, Cloudflare pide una tarjeta aunque no cobre nada dentro de los 10 GB. Si preferís no cargarla, la API funciona igual pero las fotos se pierden cada vez que Render la duerme.

### 3. API en Render

1. Creá la cuenta en [render.com](https://render.com) con GitHub y dale acceso al repo `Comanda`.
2. *New → Blueprint* → elegí el repo. Render lee `render.yaml` y te pide las variables marcadas como secretas:
   - `DATABASE_URL`: la de Neon.
   - Las cinco `R2_*` del paso 2 (si no configuraste R2, dejalas vacías: las cinco o ninguna).
3. *Apply*. El primer deploy compila, aplica las migraciones y arranca. Cuando termine, abrí `https://comanda-api.onrender.com/health` (o el nombre que te haya asignado): tiene que decir que la base está `ok`.

Render redespliega solo cada vez que se mergea algo a `main`.

### 4. Web en Cloudflare Pages

1. En Cloudflare: *Workers & Pages → Create → Pages → Connect to Git* → repo `Comanda`.
2. Configuración de build:
   - Nombre del proyecto: `comanda` (de ahí sale `comanda.pages.dev`).
   - Rama de producción: `main`.
   - Framework preset: *None*.
   - **Root directory:** `apps/web` (ahí está la carpeta `functions/`).
   - **Build command:** `corepack pnpm install --frozen-lockfile && corepack pnpm --filter @comanda/shared build && corepack pnpm --filter @comanda/web build`
   - **Build output directory:** `dist`
3. Variables de entorno (*Settings → Variables and Secrets*, para Production y Preview):
   - `API_ORIGIN` = `https://comanda-api.onrender.com` (sin barra final). La usa la Function.
   - `NODE_VERSION` = `22`.
   - `SKIP_DEPENDENCY_INSTALL` = `1`. Sin esto Pages corre `npm install` en `apps/web` por su cuenta y falla, porque npm no entiende `workspace:*`. La instalación la hace el build command con pnpm, desde la raíz del monorepo.
   - `COREPACK_ENABLE_DOWNLOAD_PROMPT` = `0`, para que corepack baje pnpm sin preguntar.
4. *Save and Deploy*.

### 5. Probar

En `https://comanda.pages.dev`: registrate, creá un local, cargá un producto con foto, abrí la tienda pública desde el celular, hacé un pedido y miralo llegar al panel sin recargar. Si la primera carga tarda, es la API despertando.

Si el login "no queda" (te devuelve al login), revisá que `API_ORIGIN` esté bien y que en las herramientas del navegador las llamadas vayan a `/api/...` y no a `onrender.com`.

## Después: dominio propio y VPS

Con `mauroaglr.com` en Cloudflare, la web en `app.` y la API en `api.` son el mismo sitio y la cookie viaja sin proxy. Ese día: se borra `apps/web/functions/`, se configuran `VITE_API_URL` en Pages y `CORS_ORIGINS` en la API, y `R2_PUBLIC_URL` pasa a `https://fotos.mauroaglr.com`.
