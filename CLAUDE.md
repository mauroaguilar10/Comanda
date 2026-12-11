# Contexto para Claude Code

Comanda: SaaS de pedidos en tiempo real de Mauro Aguilar (estudiante de Ingeniería en Sistemas, Villa Mercedes, San Luis). Proyecto 2 de su plan; se muestra como caso de estudio en su portfolio (repo mauroaguilar10/PTF).
El usuario escribe en español rioplatense; respondé en español.

## Decisiones tomadas

- Nicho inicial: rotiserías, pizzerías y hamburgueserías de Villa Mercedes. El núcleo es general: estados de pedido, tipos de entrega y plantillas configurables por negocio (`business_type`), para extenderlo a otros rubros sin tocar la base.
- Monolito modular en TypeScript. Monorepo pnpm: `apps/api` (Fastify, después Socket.IO y worker pg-boss), `apps/web` (React + Vite, CSS propio, sin Tailwind ni librerías de componentes), `packages/shared` (esquemas Zod y tipos).
- PostgreSQL 17 con Drizzle (desde la etapa 1). Multi-tenant con `business_id` en cada tabla. Montos en centavos.
- Auth propia: sesiones en cookie httpOnly y Argon2.
- Módulos del backend en `apps/api/src/modules/<módulo>`. Un módulo no lee tablas de otro: usa su servicio o sus eventos (tabla `outbox_events`). El CRM con agente IA (proyecto 3) entra como módulo `crm` escuchando eventos.
- Infra objetivo: web en Cloudflare Pages (app. y pedir.mauroaglr.com), API y Postgres en un VPS con Docker Compose (api.mauroaglr.com), archivos en R2.
- Infra actual (gratis, hasta tener dominio y VPS; ver `docs/deploy.md`): web en Pages (`*.pages.dev`), API en Render free (`render.yaml`), Postgres en Neon, fotos en R2. Una Pages Function (`apps/web/functions/api/[[path]].ts`) reenvía `/api` a Render para que web y API sean un solo origen y la cookie `SameSite=lax` viaje; por eso en este modo no se usan `VITE_API_URL` ni `CORS_ORIGINS`. Las migraciones corren al arrancar (`apps/api/src/migrate.ts`).

## Forma de trabajar

- Mauro quiere aprender: explicá el porqué de cada cambio. Desde la etapa 1 él escribe los módulos con guía; preguntá antes de escribir código grande. (En las etapas 1 y 2 pidió que Claude escribiera el código explicando cada decisión.)
- Cada cambio en una rama con PR; el CI tiene que quedar en verde.
- Antes de dar algo por terminado: `pnpm typecheck`, `pnpm test` y `pnpm build`.
- La app de la API se arma con `buildApp(deps)` para poder testear con `app.inject()` y mocks, sin levantar servidor ni base.
- Mobile first y accesible: HTML semántico, foco visible, contraste suficiente.
- **Mantené la sección "Estado actual" de este archivo al día en cada PR**: es lo que lee una sesión nueva (Mauro trabaja desde más de una compu y el historial del chat no viaja con el repo).

## Estado actual

Última actualización: 2026-12-11, deploy gratis online.

- **Etapa 0** (esqueleto, CI): hecha.
- **Etapa 1** (auth, locales, roles, catálogo, invitaciones, fotos): hecha. PRs #5 a #11. Guía en `docs/etapa-1.md`.
- **Etapa 2** (tienda pública, seguimiento, panel de pedidos, tiempo real con Socket.IO): hecha. PRs #12 a #14. Decisiones en `docs/etapa-2.md`.
- **Deploy gratis: online** (PR #15). Web: https://comanda-dvk.pages.dev · API: https://comanda-api-hjr6.onrender.com (servicio `comanda-api` en Render, Blueprint `comanda`) · Base: Neon, proyecto en `us-east-1`, conexión **directa** (sin `-pooler`). Probado de punta a punta online (registro, local, producto, pedido desde la tienda, aviso por WebSocket a través de la Pages Function); los datos de prueba se borraron.
- **Portfolio:** PR en el repo PTF que pasa Comanda a "en desarrollo" con caso de estudio, demo y repo (slug `saas-pedidos`).

**Pendientes del deploy:**

- **R2 sin configurar**: las cinco `R2_*` están vacías en Render, así que las fotos van al disco y se pierden cuando Render duerme la API. Seguir `docs/deploy.md` paso 2. **R2 nunca se probó contra un bucket real.**
- **Rotar la clave de Neon** (quedó escrita en un chat): Neon → Roles → `neondb_owner` → Reset password, y actualizar `.env` y `DATABASE_URL` en Render.

**Próximos pasos posibles** (Mauro elige):

1. Terminar los pendientes del deploy.
2. Más adelante, dominio propio y VPS con Docker Compose (sección "Después" de `docs/deploy.md`).
3. Proyecto 3, CRM con IA: módulo `crm` escuchando eventos. La tabla `outbox_events` y el worker pg-boss **todavía no existen**; hoy los pedidos avisan por la interfaz `OrderEvents` (`modules/orders/events.ts`), que es donde se engancharía el outbox.

**Pendientes conocidos:** no se envían emails (las invitaciones se comparten por link), no hay verificación de email, ni costo de envío, horarios, pagos online o historial de pedidos. Socket.IO y el límite de intentos guardan estado en memoria: sirven con una sola instancia de la API.

## Cómo se prueba (además de los tests)

- **Contra Postgres real** antes de cada PR que toque SQL (transacciones, claves foráneas, concurrencia): los fakes no lo cubren.
- **En el navegador**, con Edge headless y `playwright-core` instalado en el scratchpad (no en el repo). Probá con **web y API en orígenes distintos**, como en producción: API con `PORT=3100 CORS_ORIGINS=http://localhost:4173` y la web compilada con `VITE_API_URL=http://localhost:3100` servida con `vite preview --port 4173`. Así aparecieron los bugs de CORS (métodos PUT/PATCH/DELETE) que el proxy de Vite escondía.
- **No toques los servidores de `pnpm dev` de Mauro** (3000 y 5173) y usá los tuyos aparte: el límite de 10 registros por hora por IP se agota rápido con las pruebas.
- En Windows, detener una tarea en segundo plano no siempre mata los procesos `node` hijos: cerralos por puerto y verificá que no queden.
- Los datos de prueba llevan el prefijo `e2e-` (emails y slugs) y se borran al terminar, junto con sus fotos en `apps/api/uploads`.
- Migraciones con `npx drizzle-kit generate --name <nombre>`. Si hay PRs abiertos que también agregan migraciones, encadená las ramas para que no choque la numeración y avisá el orden de merge.
- PRs con `gh` (está instalado y logueado), base `main`, merge commit.
- En un clon nuevo, `pnpm typecheck` y `pnpm test` fallan en la web hasta correr `pnpm --filter @comanda/shared build` (la web importa `@comanda/shared` compilado). El CI ya lo hace.
- En la PC de escritorio pnpm está instalado con `npm i -g` (no con `corepack enable`, que pide admin). `corepack pnpm ...` también funciona sin instalar nada.
