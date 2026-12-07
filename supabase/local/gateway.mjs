// LOCAL STACK ONLY. Routes requests the way Supabase's API gateway does, so the
// app's Supabase clients work unchanged against the local services.
//   /auth/v1/*     -> Supabase Auth
//   /rest/v1/*     -> PostgREST
//   /storage/v1/*  -> Storage API
//   /templates/*   -> email templates (read by Auth when it sends mail)
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';

const routes = [
  ['/auth/v1', 'http://auth:9999'],
  ['/rest/v1', 'http://rest:3000'],
  ['/storage/v1', 'http://storage:5000'],
];

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'authorization, x-client-info, apikey, content-type, prefer, range, x-upsert');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.writeHead(204).end();

  const url = new URL(req.url, 'http://gateway');
  if (url.pathname.startsWith('/templates/')) {
    const name = path.basename(url.pathname);
    try {
      const body = await fs.readFile(path.join('/gateway/templates', name));
      return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(body);
    } catch {
      return res.writeHead(404).end('not found');
    }
  }

  const route = routes.find(([prefix]) => url.pathname === prefix || url.pathname.startsWith(prefix + '/'));
  if (!route) return res.writeHead(404, { 'content-type': 'application/json' }).end('{"message":"no route"}');
  const [prefix, target] = route;
  const upstream = new URL(url.pathname.slice(prefix.length) + url.search, target);

  const headers = { ...req.headers, host: upstream.host, 'x-forwarded-host': req.headers.host ?? '' };
  // Like the hosted gateway: with only an apikey, act as that key's role.
  if (!headers.authorization && headers.apikey) headers.authorization = `Bearer ${headers.apikey}`;

  const proxied = http.request(upstream, { method: req.method, headers }, (up) => {
    res.writeHead(up.statusCode ?? 502, up.headers);
    up.pipe(res);
  });
  proxied.on('error', (err) => {
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ message: 'gateway error', detail: String(err.message) }));
  });
  req.pipe(proxied);
});

server.listen(8000, () => console.log('local gateway listening on :8000'));
