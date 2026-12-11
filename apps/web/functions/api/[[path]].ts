// Cloudflare Pages Function: reenvía todo lo que empiece con /api a la API en Render.
//
// Por qué: la web vive en *.pages.dev y la API en *.onrender.com. Son sitios distintos,
// y la cookie de sesión (SameSite=lax) no viajaría en los fetch de la web a la API:
// el login no andaría. Con este proxy el navegador ve un solo origen, igual que en
// desarrollo con el proxy de Vite (vite.config.ts), y la web usa '/api' sin VITE_API_URL.
//
// [[path]] es un comodín de Pages: atrapa /api, /api/auth/login, /api/socket.io/..., etc.
// Cuando tengamos dominio propio (app. y api.mauroaglr.com, mismo sitio) este archivo
// se puede borrar y volver a VITE_API_URL + CORS_ORIGINS.

interface Env {
  // Dirección de la API, sin barra final. Ej.: https://comanda-api.onrender.com
  API_ORIGIN: string;
}

export const onRequest = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  if (!env.API_ORIGIN) {
    return new Response('Falta la variable API_ORIGIN en Cloudflare Pages.', { status: 500 });
  }

  const url = new URL(request.url);
  // /api/auth/login → https://comanda-api.onrender.com/auth/login (la API no usa el prefijo /api).
  const target = new URL(url.pathname.replace(/^\/api/, '') + url.search, env.API_ORIGIN);

  // new Request(target, request) copia método, headers y cuerpo. Incluye el header Upgrade,
  // así que también pasan las conexiones WebSocket de Socket.IO.
  const proxied = new Request(target, request);

  // La IP real del cliente para el límite de intentos de la API (TRUST_PROXY=true).
  // La pisamos en vez de agregarla: si el cliente manda su propio X-Forwarded-For
  // inventado, se descarta y no puede saltarse el límite desde la web.
  const ip = request.headers.get('cf-connecting-ip');
  if (ip) proxied.headers.set('x-forwarded-for', ip);

  // redirect: 'manual' devuelve las redirecciones al navegador tal cual, sin seguirlas acá.
  return fetch(proxied, { redirect: 'manual' });
};
