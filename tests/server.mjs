import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { hasOriginals, programs, root } from './config.mjs';

const port = Number(process.env.PORT || 4173);
const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

function htmlWithType(data) {
  return { data, type: contentTypes['.html'] };
}

function extractEni(data) {
  const start = data.indexOf(Buffer.from('<!DOCTYPE html>'));
  let end = data.lastIndexOf(Buffer.from('</html>')) + Buffer.from('</html>').length;
  if (start < 0 || end < Buffer.from('</html>').length) {
    throw new Error('HTML Eni non trovato nel wrapper originale');
  }
  if (data[end] === 13 && data[end + 1] === 10) end += 2;
  else if (data[end] === 10 || data[end] === 13) end += 1;
  return data.subarray(start, end);
}

async function resolveResource(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (decoded.startsWith('/baseline/')) {
    const match = decoded.match(/^\/baseline\/([^/]+)\/(?:index\.html)?$/);
    const program = match && programs.find(item => item.slug === match[1]);
    if (!program || !hasOriginals) return null;
    const source = await readFile(path.join(root, 'originali', program.source));
    return htmlWithType(program.slug === 'bolletta-eni' ? extractEni(source) : source);
  }

  let relative = decoded;
  if (relative.startsWith('/programmi/')) {
    relative = relative.slice('/programmi'.length);
  }
  if (relative === '/') relative = '/index.html';
  if (relative.endsWith('/')) relative += 'index.html';

  const file = path.resolve(root, `.${relative}`);
  if (file !== root && !file.startsWith(`${root}${path.sep}`)) return null;
  const data = await readFile(file);
  return {
    data,
    type: contentTypes[path.extname(file)] || 'application/octet-stream'
  };
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://127.0.0.1');
    if (url.pathname === '/programmi') {
      response.writeHead(302, { Location: '/programmi/' });
      response.end();
      return;
    }

    const resource = await resolveResource(url.pathname);
    if (!resource) {
      response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      response.end('Risorsa non trovata');
      return;
    }

    response.writeHead(200, {
      'Content-Type': resource.type,
      'Content-Length': resource.data.length,
      'Cache-Control': 'no-store'
    });
    response.end(request.method === 'HEAD' ? undefined : resource.data);
  } catch (error) {
    const missing = error?.code === 'ENOENT' || error?.code === 'EISDIR';
    response.writeHead(missing ? 404 : 500, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end(missing ? 'Risorsa non trovata' : 'Errore del server di test');
    if (!missing) console.error(error);
  }
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Server di test: http://127.0.0.1:${port}/programmi/`);
  console.log(`Confronto con originali: ${hasOriginals ? 'disponibile' : 'non disponibile'}`);
});
