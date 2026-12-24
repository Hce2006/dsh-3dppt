// 3dppt · DeepSeek Harness 插件：Host 半边
//
// 1. 把插件自带的 skill（skills/3dppt/）注册进 ctx.skills，
//    模型和 /3dppt 命令都能用
// 2. 注册五个工具：登记作品、查模板、跑像素诊断、查素材库、登记素材
// 3. HTTP 路由：
//    /3dppt/                面板页面（gallery/）
//    /3dppt/api/catalog     模板、案例、我的作品
//    /3dppt/api/works/remove
//    /3dppt/assets/…        skill 里的 assets（deck-core.js / deck.css / visual-audit.py）
//    /3dppt/cases/…         案例文件
//    /3dppt/works/<id>/…    作品库里的作品文件
import { createReadStream, existsSync, readFileSync, realpathSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listWorks, removeWork, addWork, dataDir } from './library.js'
import { readSkill, createSkillProvider, SKILL_DIR } from './skills.js'
import { TEMPLATES, CASES, SCENES } from './recipes.js'
import { TOOLS } from './tools.js'
import { CATEGORIES, listAssets, addAsset, removeAsset } from './assets.js'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const BASE = '/3dppt'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.py': 'text/x-python; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
}

export const name = '3dppt'
export const inject = ['webServer', 'skills', 'tools']

function sendJson(res, status, body) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(JSON.stringify(body))
}

function notFound(res) {
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
  res.end('not found')
}

// 只在 dir 里面找文件：拒绝 ..、点文件和目录外的符号链接
function safeFile(dir, rel) {
  if (!dir || !rel || rel.split('/').some((p) => p.startsWith('.'))) return null
  let base
  try {
    base = realpathSync(dir)
  } catch {
    return null
  }
  const file = normalize(join(base, rel))
  if (!file.startsWith(base + sep) || !existsSync(file)) return null
  const real = realpathSync(file)
  return real.startsWith(base + sep) && statSync(real).isFile() ? real : null
}

function serveFile(req, res, file) {
  const type = MIME[extname(file).toLowerCase()] || 'application/octet-stream'
  res.writeHead(200, {
    'content-type': type,
    'content-length': statSync(file).size,
    'cache-control': 'no-cache',
  })
  if (req.method === 'HEAD') return res.end()
  createReadStream(file).pipe(res)
}

// 只接受同源页面发来的 JSON
function readJson(req, max = 16 * 1024) {
  return new Promise((resolve, reject) => {
    const origin = req.headers.origin
    if (req.method !== 'POST') return reject(Object.assign(new Error('method'), { status: 405 }))
    if (!/^application\/json\b/.test(req.headers['content-type'] || '')) {
      return reject(Object.assign(new Error('type'), { status: 415 }))
    }
    if (origin && origin.replace(/^https?:\/\//, '') !== req.headers.host) {
      return reject(Object.assign(new Error('origin'), { status: 403 }))
    }
    let size = 0
    const chunks = []
    req.on('data', (c) => {
      size += c.length
      if (size > max) req.destroy()
      else chunks.push(c)
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
      } catch (e) {
        reject(Object.assign(e, { status: 400 }))
      }
    })
    req.on('error', reject)
  })
}

// DSH 0.2.2 起 webServer 路由默认要求认证；0.3.0 起仍沿用这套准入规则。
// 显式声明：页面 / 预览 / 缩略图 / 案例 / skill 资源这些只读静态文件允许匿名，
// 但目录 API（会列出作品与本地路径）和用户作品文件必须带已认证的 Peer；
// 所有写接口（POST）同样只走 required。
//
// 注意：handler 里对 pathname 做了 decodeURIComponent，所以这里也要先解码再判断，
// 否则 /3dppt/%61pi/catalog 这类编码路径会绕过判断。
function routeAdmission(request) {
  const method = String(request.method || 'GET').toUpperCase()
  if (method !== 'GET' && method !== 'HEAD') return 'required'
  let rest
  try {
    rest = decodeURIComponent(request.url.pathname.slice(BASE.length)) || '/'
  } catch {
    return 'deny'
  }
  if (rest === '/api' || rest.startsWith('/api/') || rest.startsWith('/works/')) return 'required'
  return 'anonymous'
}

function catalog() {
  const skill = readSkill(SKILL_DIR)
  return {
    version: (() => {
      try {
        return JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version
      } catch {
        return '0.0.0'
      }
    })(),
    skill: skill ? { name: skill.name, description: skill.description } : null,
    scenes: SCENES,
    templates: TEMPLATES,
    categories: CATEGORIES,
    assets: listAssets(),
    cases: CASES.map((c) => ({
      ...c,
      files: (c.files || [c.entry]).map((f) => `${BASE}/cases/${f}`),
      url: `${BASE}/cases/${c.entry}`,
    })),
    works: listWorks().map((w) => ({
      ...w,
      url: `${BASE}/works/${w.id}/${w.entry}`,
      files: w.files.map((f) => `${BASE}/works/${w.id}/${f}`),
    })),
  }
}

export function apply(ctx) {
  // 注册 skill 提供方
  ctx.effect(() => ctx.skills.registerProvider(() => createSkillProvider()))

  // 注册工具（放进 ctx.effect，插件热重载时旧工具会随 fiber 一起注销）
  for (const tool of TOOLS) ctx.effect(() => ctx.tools.register(tool))

  // HTTP 路由
  ctx.effect(() =>
    ctx.webServer.register({
      kind: 'prefix',
      path: BASE,
      auth: routeAdmission,
      async handler(req, res) {
        const url = new URL(req.url || '/', 'http://x')
        const rest = decodeURIComponent(url.pathname.slice(BASE.length)) || '/'

        if (rest === '/api/catalog') return sendJson(res, 200, catalog())

        if (rest === '/api/assets/add') {
          try {
            const body = await readJson(req, 256 * 1024)
            const asset = addAsset(body)
            return sendJson(res, 200, { ok: true, asset })
          } catch (e) {
            return sendJson(res, e.status || 400, { ok: false, error: e.message })
          }
        }

        if (rest === '/api/assets/remove') {
          try {
            const body = await readJson(req)
            return sendJson(res, 200, { ok: removeAsset(String(body.id || '')) })
          } catch (e) {
            return sendJson(res, e.status || 400, { ok: false, error: e.message })
          }
        }

        if (rest === '/api/works/remove') {
          try {
            const body = await readJson(req)
            return sendJson(res, 200, { ok: removeWork(String(body.id || '')) })
          } catch (e) {
            return sendJson(res, e.status || 400, { ok: false, error: e.message })
          }
        }

        if (rest === '/api/works/add') {
          try {
            const body = await readJson(req, 64 * 1024)
            const work = addWork(String(body.path || ''), {
              skill: '3dppt',
              title: String(body.title || ''),
              scene: String(body.scene || ''),
              note: String(body.note || ''),
            })
            return sendJson(res, 200, { ok: true, work })
          } catch (e) {
            return sendJson(res, e.status || 400, { ok: false, error: e.message })
          }
        }

        // 只读接口从这往下
        if (req.method !== 'GET' && req.method !== 'HEAD') return notFound(res)

        let m

        // skill 的 assets 和 examples：模板代码、验证脚本
        if ((m = rest.match(/^\/assets\/(.+)$/))) {
          const f = safeFile(join(SKILL_DIR, 'assets'), m[1])
          return f ? serveFile(req, res, f) : notFound(res)
        }
        if ((m = rest.match(/^\/examples\/(.+)$/))) {
          const f = safeFile(join(SKILL_DIR, 'examples'), m[1])
          return f ? serveFile(req, res, f) : notFound(res)
        }

        // 案例预览（案例是 3dppt 里登记过的示范 deck，暂用 examples 里的）
        if ((m = rest.match(/^\/cases\/(.+)$/))) {
          const f = safeFile(join(ROOT, 'cases'), m[1])
          return f ? serveFile(req, res, f) : notFound(res)
        }

        // 作品文件
        if ((m = rest.match(/^\/works\/([\w-]+)\/(.+)$/))) {
          const work = listWorks().find((w) => w.id === m[1])
          const f = work && safeFile(work.root, m[2])
          return f ? serveFile(req, res, f) : notFound(res)
        }

        // 面板页面
        const f = safeFile(join(ROOT, 'gallery'), rest === '/' ? 'index.html' : rest.slice(1))
        return f ? serveFile(req, res, f) : notFound(res)
      },
    }),
  )
}
