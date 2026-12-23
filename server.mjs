import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
const DIST_DIR = resolve(process.cwd(), 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function safeResolveAsset(urlPath) {
  const cleanPath = decodeURIComponent(urlPath.split('?')[0] || '/');
  const relative = normalize(cleanPath).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = resolve(
    DIST_DIR,
    `.${relative.startsWith('/') ? relative : `/${relative}`}`,
  );
  if (!fullPath.startsWith(DIST_DIR)) {
    return null;
  }
  return fullPath;
}

async function readJsonBody(req, maxBytes = 32768) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) {
      throw new Error('PAYLOAD_TOO_LARGE');
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(payload));
}

async function callGemini({ apiKey, prompt, expectJson }) {
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: expectJson
      ? {
          temperature: 0.7,
          responseMimeType: 'application/json',
        }
      : {
          temperature: 0.55,
        },
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Gemini API HTTP ${response.status}: ${detail.slice(0, 180)}`);
  }

  const data = await response.json();
  const text =
    data?.candidates?.[0]?.content?.parts
      ?.map((part) => (typeof part.text === 'string' ? part.text : ''))
      .join('')
      .trim() || '';
  return text;
}

async function handleAiRoute(req, res, pathname) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method Not Allowed' });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch (err) {
    const code = err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE' ? 413 : 400;
    sendJson(res, code, { error: 'Invalid request body' });
    return;
  }

  const headerKey =
    typeof req.headers['x-gemini-api-key'] === 'string'
      ? req.headers['x-gemini-api-key'].trim()
      : '';
  const apiKey = headerKey || (process.env.GEMINI_API_KEY || '').trim();

  if (!apiKey) {
    sendJson(res, 200, { mode: 'local', reason: 'no_api_key' });
    return;
  }

  const nodeText = typeof body.nodeText === 'string' ? body.nodeText.trim().slice(0, 160) : '';
  const rootText = typeof body.rootText === 'string' ? body.rootText.trim().slice(0, 160) : '';
  const pathText = Array.isArray(body.path)
    ? body.path
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim().slice(0, 80))
        .slice(0, 12)
        .join(' > ')
    : '';
  const existingChildren = Array.isArray(body.existingChildren)
    ? body.existingChildren
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim().slice(0, 80))
        .slice(0, 20)
    : [];

  if (!nodeText) {
    sendJson(res, 400, { error: 'nodeText is required' });
    return;
  }

  try {
    if (pathname === '/api/ai/brainstorm') {
      const prompt = [
        '你是一位擅長讀書筆記與靈感發散的繁體中文心智圖助手。',
        `整張心智圖中心主題：「${rootText || nodeText}」`,
        pathText ? `目前節點階層路徑：${pathText}` : '',
        `目前選取節點：「${nodeText}」`,
        existingChildren.length > 0
          ? `已存在的子節點（請勿重複）：${existingChildren.join('、')}`
          : '',
        '請為這個節點延伸 4 個具體、有啟發性、簡短精準的繁體中文子節點（每個不超過 18 字），並附上合適的單一 Emoji。',
        '請只回傳 JSON 物件，格式為：{"suggestions":[{"text":"...","emoji":"..."}]}',
      ]
        .filter(Boolean)
        .join('\n');

      const rawText = await callGemini({ apiKey, prompt, expectJson: true });
      const parsed = JSON.parse(rawText);
      const suggestions = Array.isArray(parsed?.suggestions)
        ? parsed.suggestions
            .filter((item) => item && typeof item.text === 'string' && item.text.trim())
            .slice(0, 5)
            .map((item) => ({
              text: item.text.trim().slice(0, 40),
              emoji: typeof item.emoji === 'string' ? item.emoji.trim().slice(0, 4) : '',
            }))
        : [];

      if (suggestions.length === 0) {
        sendJson(res, 200, { mode: 'local', reason: 'empty_response' });
        return;
      }
      sendJson(res, 200, { mode: 'gemini', suggestions });
      return;
    }

    if (pathname === '/api/ai/notes') {
      const prompt = [
        '你是一位擅長讀書筆記與知識整理的繁體中文心智圖助手。',
        `整張心智圖中心主題：「${rootText || nodeText}」`,
        pathText ? `目前節點階層路徑：${pathText}` : '',
        `目標節點：「${nodeText}」`,
        existingChildren.length > 0
          ? `相關子節點：${existingChildren.join('、')}`
          : '',
        '請用繁體中文撰寫簡潔清晰的重點備註（約 120～200 字），包含：核心概念說明、3 個重點條列、以及 1 個可延伸思考的問題。使用純文字與簡潔條列即可，不要使用過多 Markdown 符號。',
      ]
        .filter(Boolean)
        .join('\n');

      const notes = await callGemini({ apiKey, prompt, expectJson: false });
      if (!notes) {
        sendJson(res, 200, { mode: 'local', reason: 'empty_response' });
        return;
      }
      sendJson(res, 200, { mode: 'gemini', notes: notes.slice(0, 1200) });
      return;
    }

    sendJson(res, 404, { error: 'Not Found' });
  } catch (err) {
    console.warn('Gemini AI request failed, falling back to local mode:', err);
    sendJson(res, 200, {
      mode: 'local',
      reason: 'upstream_error',
      message: err instanceof Error ? err.message : 'Upstream error',
    });
  }
}

const server = createServer(async (req, res) => {
  const method = req.method || 'GET';
  const pathname = (req.url || '/').split('?')[0] || '/';

  if (pathname === '/api/health') {
    sendJson(res, 200, { status: 'ok', geminiConfigured: Boolean(process.env.GEMINI_API_KEY) });
    return;
  }

  if (pathname.startsWith('/api/ai/')) {
    await handleAiRoute(req, res, pathname);
    return;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let filePath = safeResolveAsset(req.url || '/');
  let isStaticAsset = false;

  if (filePath) {
    try {
      const info = await stat(filePath);
      if (info.isDirectory()) {
        filePath = join(filePath, 'index.html');
      } else {
        isStaticAsset = true;
      }
    } catch {
      filePath = join(DIST_DIR, 'index.html');
    }
  } else {
    filePath = join(DIST_DIR, 'index.html');
  }

  try {
    const body = await readFile(filePath);
    const ext = extname(filePath);
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isHashedAsset = isStaticAsset && filePath.includes('/assets/');

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': isHashedAsset
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });

    if (method === 'HEAD') {
      res.end();
    } else {
      res.end(body);
    }
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Not Found');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`MindFlow server listening on http://localhost:${PORT}`);
});
