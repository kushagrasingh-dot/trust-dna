// Local test stand-in for Supabase: a tiny auth API plus a proxy to a real PostgREST. Never deploy this.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SECRET = 'local-test-secret-local-test-secret-123456';
const DIST = path.resolve(process.argv[2]);
const PG = ['-h', process.env.PGDIR, '-p', '5499', '-U', 'postgres', '-d', 'td', '-tAq', '-v', 'ON_ERROR_STOP=1'];
const sql = (q, vars) => execFileSync('psql', [...PG, ...Object.entries(vars).flatMap(([k, v]) => ['-v', `${k}=${v}`])], { input: q }).toString().trim();
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const sign = (p) => { const h = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(p)}`; return `${h}.${crypto.createHmac('sha256', SECRET).update(h).digest('base64url')}`; };
const hash = (s) => crypto.createHash('sha256').update(s).digest('hex');
const session = (u) => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const user = { id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, user_metadata: u.meta, identities: [{}] };
  return { access_token: sign({ sub: u.id, role: 'authenticated', exp, email: u.email }), token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: u.id, user };
};
const find = (where, vars) => { const o = sql(`select json_build_object('id',id,'email',email,'meta',raw_user_meta_data,'hash',password_hash) from auth.users where ${where}`, vars); return o ? JSON.parse(o) : null; };
const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(body === undefined ? '' : JSON.stringify(body)); };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const raw = Buffer.concat(chunks);
    try {
      if (url.pathname.startsWith('/rest/v1/')) {
        const headers = { ...req.headers, host: 'localhost:3999' };
        delete headers.apikey;
        if (headers.authorization === 'Bearer test-key') delete headers.authorization;
        const p = http.request({ port: 3999, method: req.method, path: url.pathname.slice(8) + url.search, headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
        return p.end(raw);
      }
      if (url.pathname.startsWith('/auth/v1/')) {
        const body = raw.length ? JSON.parse(raw) : {};
        const route = url.pathname.slice(9);
        if (route === 'signup') {
          if (find(`email=:'e'`, { e: body.email })) return send(res, 422, { code: 'user_already_exists', msg: 'User already registered' });
          sql(`insert into auth.users(email,password_hash,raw_user_meta_data) values (:'e',:'p',:'m'::jsonb)`, { e: body.email, p: hash(body.password), m: JSON.stringify(body.data) });
          return send(res, 200, session(find(`email=:'e'`, { e: body.email })));
        }
        if (route === 'token') {
          const u = url.searchParams.get('grant_type') === 'password' ? find(`email=:'e' and password_hash=:'p'`, { e: body.email, p: hash(body.password) }) : find(`id=:'i'`, { i: body.refresh_token });
          return u ? send(res, 200, session(u)) : send(res, 400, { code: 'invalid_credentials', msg: 'Invalid login credentials' });
        }
        if (route === 'logout') { res.writeHead(204); return res.end(); }
        const token = req.headers.authorization.split('.')[1];
        return send(res, 200, session(find(`id=:'i'`, { i: JSON.parse(Buffer.from(token, 'base64url')).sub })).user);
      }
      let file = path.join(DIST, path.normalize(url.pathname));
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
      const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    } catch (e) { console.error(e.message); send(res, 500, { msg: 'test server error' }); }
  });
}).listen(8787);
