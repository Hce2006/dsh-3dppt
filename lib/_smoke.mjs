/**
 * 模拟 DSH 加载插件的完整过程。
 *
 * 目的：在重启 DSH 之前，先在 Node 里跑一遍，确认
 *   - tools.register 不会抛异常
 *   - webServer.register 能注册成功
 *   - skills.registerProvider 正常
 *   - HTTP 路由真的返回 200
 *
 * 用法：node lib/_smoke.mjs
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { checkToolDefinition } from './_schema-check.mjs'

const ROOT = fileURLToPath(new URL('..', import.meta.url))

console.log('=== 模拟 DSH 加载 ' + ROOT + ' ===\n')

// ---------------------------------------------------------------- 1. 静态检查
const pj = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
console.log('package:', pj.name, 'v' + pj.version)

const yml = readFileSync(join(ROOT, 'cordis.patch.yml'), 'utf8')
const ymlHasCR = yml.includes('\r')
console.log('cordis.patch.yml 无 CR:', !ymlHasCR)
if (ymlHasCR) {
  console.log('  ✗ patch 文件含回车符，DSH 会解析出错误的包名（这就是白屏的元凶）')
  process.exit(1)
}

// ---------------------------------------------------------------- 2. import
const mod = await import('file://' + ROOT.replace(/\\/g, '/') + '/lib/index.js')
console.log('Host 半边:', mod.name, '| inject:', JSON.stringify(mod.inject))

const { TOOLS } = await import('file://' + ROOT.replace(/\\/g, '/') + '/lib/tools.js')

// ---------------------------------------------------------------- 3. 假 ctx
let toolRegs = 0
const routes = []
const skillProviders = []

const fakeCtx = {
  effect(fn) {
    // DSH 的 effect 会立刻执行一次并在卸载时回滚
    return fn()
  },
  tools: {
    register(def) {
      // 复刻 DSH 的校验
      const problems = checkToolDefinition(def)
      if (problems.length) {
        throw new TypeError(problems.join('; '))
      }
      toolRegs++
      return () => {}
    },
  },
  webServer: {
    register(opts) {
      routes.push(opts)
      return () => {}
    },
  },
  skills: {
    registerProvider(fn) {
      skillProviders.push(fn)
      return () => {}
    },
  },
}

// ---------------------------------------------------------------- 4. apply
try {
  mod.apply(fakeCtx)
  console.log('\n✓ apply() 没抛异常')
} catch (e) {
  console.log('\n✗ apply() 抛异常：', e.message)
  process.exit(1)
}

console.log('  注册工具:', toolRegs, '个')
console.log('  注册路由:', routes.length, '条')
console.log('  注册 skill provider:', skillProviders.length, '个')

if (toolRegs !== TOOLS.length) {
  console.log(`  ✗ 工具数不符：期望 ${TOOLS.length}，实际 ${toolRegs}`)
  process.exit(1)
}

// ---------------------------------------------------------------- 5. 路由能跑
if (!routes.length) {
  console.log('  ✗ 没有注册路由')
  process.exit(1)
}

const route = routes[0]
console.log('\n路由 path:', route.path, '| kind:', route.kind)

// DSH 0.3.0 的 WebServer 路由按 auth 规则准入门禁：静态只读资源允许匿名，
// 目录 API / 用户作品 / 写接口必须是已认证的 Peer。
if (typeof route.auth !== 'function') {
  console.log('  ✗ 路由没有显式声明 auth 准入策略（新版 DSH 默认 required，静态页面会 401）')
  process.exit(1)
}
const admission = [
  ['GET', route.path + '/', 'anonymous'],
  ['HEAD', route.path + '/app.js', 'anonymous'],
  ['GET', route.path + '/preview.html?id=fuselage', 'anonymous'],
  ['GET', route.path + '/thumbs/turbofan.jpg', 'anonymous'],
  ['GET', route.path + '/cases/three.min.js', 'anonymous'],
  ['GET', route.path + '/api/catalog', 'required'],
  ['GET', route.path + '/works/w1/index.html', 'required'],
  ['POST', route.path + '/api/works/remove', 'required'],
  ['GET', route.path + '/%61pi/catalog', 'required'],
  ['GET', route.path + '/%77orks/w1/index.html', 'required'],
  ['GET', route.path + '/%E0%A4%A', 'deny'],
]
console.log('\n检查 auth 准入策略:')
let authBad = 0
for (const [method, u, want] of admission) {
  let got
  try {
    got = route.auth({ method, url: new URL(u, 'http://x') })
  } catch (e) {
    got = 'THREW ' + e.message
  }
  const ok = got === want
  if (!ok) authBad++
  console.log(`  ${ok ? '✓' : '✗'} ${method} ${u.slice(route.path.length)} → ${got}（期望 ${want}）`)
}
if (authBad) {
  console.log('  ✗ auth 准入策略不符合预期')
  process.exit(1)
}

// 造一个假的 req/res 跑一次 /api/catalog
const req = { method: 'GET', url: route.path + '/api/catalog', headers: { host: 'x' } }

// 注意：插件的 sendJson 用的是 res.writeHead(status, headers) 两参数形式，
// 假 res 必须两个都接受，否则状态码永远是 0。
let status = 0
let headers = null
const parts = []
const res = {
  writeHead(code, hdrs) {
    status = code
    if (hdrs) headers = hdrs
    return this
  },
  end(chunk) {
    if (chunk) parts.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)))
    return this
  },
  write(chunk) {
    if (chunk) parts.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)))
    return true
  },
  on() {
    return this
  },
  once() {
    return this
  },
  emit() {
    return false
  },
  pipe(src) {
    src.on('data', (c) => parts.push(Buffer.isBuffer(c) ? c : Buffer.from(String(c))))
    return this
  },
  writableEnded: false,
}

const reqHeaders = {}
try {
  await route.handler(req, res)
  await new Promise((r) => setTimeout(r, 250))
  const body = Buffer.concat(parts).toString('utf8')
  console.log('  /api/catalog → HTTP', status, '| 长度', body.length)
  console.log('  content-type:', headers && headers['content-type'])

  if (status !== 200) throw new Error('状态码不是 200')

  const cat = JSON.parse(body)
  console.log('  catalog 内容:')
  console.log('    version:', cat.version)
  console.log('    scenes:', cat.scenes?.length)
  console.log('    templates:', cat.templates?.length)
  console.log('    categories:', cat.categories?.length)
  console.log('    assets:', cat.assets?.length)
  console.log('    cases:', cat.cases?.length)
  console.log('    works:', cat.works?.length)
  console.log('    skill:', cat.skill ? cat.skill.name : '未加载 ⚠')

  const pits = (cat.assets || []).reduce((n, a) => n + (a.pitfalls || []).length, 0)
  console.log('    素材记的坑:', pits, '个')
} catch (e) {
  console.log('  ✗ 路由挂了：', e.message)
  process.exit(1)
}

// ---------------------------------------------------------------- 6. 面板页面
const req2 = { method: 'GET', url: route.path + '/', headers: { host: 'x' } }
let status2 = 0
const parts2 = []
const res2 = {
  writeHead(code, hdrs) {
    status2 = code
    return this
  },
  end(chunk) {
    if (chunk) parts2.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)))
    return this
  },
  write(chunk) {
    if (chunk) parts2.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)))
    return true
  },
  on() {
    return this
  },
  once() {
    return this
  },
  emit() {
    return false
  },
  pipe(src) {
    src.on('data', (c) => parts2.push(Buffer.isBuffer(c) ? c : Buffer.from(String(c))))
    return this
  },
  writableEnded: false,
}

try {
  await route.handler(req2, res2)
  await new Promise((r) => setTimeout(r, 300))
  const html = Buffer.concat(parts2).toString('utf8')
  console.log('\n  / (面板页面) → HTTP', status2, '| 长度', html.length)
  if (status2 !== 200) throw new Error('面板页面不是 200')
  if (!html.includes('3D')) throw new Error('面板页面内容不对（没有 3D 字样）')
  console.log('  含 3D 标题:', html.includes('3D'))
} catch (e) {
  console.log('  ✗ 面板页面挂了：', e.message)
  process.exit(1)
}

console.log('\n★ 全流程通过 —— 重启 DSH 后应该正常')
