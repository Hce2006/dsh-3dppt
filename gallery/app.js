/* ============================================================================
   3D 演示页锻造 · 面板逻辑
   - 拉 /3dppt/api/catalog 拿模板、场景、案例、作品
   - hash 路由：#/ #/templates #/cases #/works #/method
   - 点模板：postMessage 给宿主，开新对话并填草稿
   ==========================================================================*/

const BASE = '/3dppt'
const $ = (s) => document.querySelector(s)
const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

let catalog = null
let filter = 'all'
let assetFilter = 'all'
let openAsset = null

const PREVIEW_META = window.DECK_FORGE_PREVIEW_META || {}
const previewMeta = (id) => PREVIEW_META[id] || null
const previewUrl = (id) => `${BASE}/preview.html?id=${encodeURIComponent(id)}`
const previewThumb = (id) => `${BASE}/thumbs/${encodeURIComponent(id)}.jpg`

/* ---------------- 预览浮层 ---------------- */
function escapeClose(e) {
  if (e.key === 'Escape') closePreview()
}
function closePreview() {
  const el = document.querySelector('#preview-layer')
  if (el) el.remove()
  removeEventListener('keydown', escapeClose)
}
function openPreview(url, title) {
  if (!url) return toast('没有可预览的文件')
  closePreview()
  const layer = document.createElement('div')
  layer.className = 'preview-layer'
  layer.id = 'preview-layer'
  layer.innerHTML = `<div class="preview-frame-wrap">
      <div class="preview-bar">
        <span class="title">${esc(title || '预览')}</span>
        <a href="${esc(url)}" target="_blank" rel="noopener">在新窗口打开</a>
        <button type="button" class="btn ghost" id="preview-close">关闭</button>
      </div>
      <div class="preview-body">
        <iframe src="${esc(url)}" allow="fullscreen" title="${esc(title || '预览')}"></iframe>
      </div>
    </div>`
  document.body.appendChild(layer)
  layer.addEventListener('click', (e) => {
    if (e.target === layer) closePreview()
  })
  layer.querySelector('#preview-close').addEventListener('click', closePreview)
  addEventListener('keydown', escapeClose)
}

/* ---------------- 图标 ---------------- */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  book: '<path d="M3 5.5c3-1 6-1 9 1 3-2 6-2 9-1v13c-3-1-6-1-9 1-3-2-6-2-9-1z"/><path d="M12 6.5v13"/>',
  works: '<rect x="3" y="4" width="18" height="14" rx="1.5"/><path d="M7 21h10"/>',
  doc: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4"/><path d="M9 12h7M9 15.5h7"/>',
  assets: '<path d="M12 2 3 7l9 5 9-5z"/><path d="M3 12l9 5 9-5"/><path d="M3 17l9 5 9-5"/>',
}

function paintIcons() {
  document.querySelectorAll('[data-icon]').forEach((el) => {
    const k = el.getAttribute('data-icon')
    if (!ICONS[k]) return
    el.outerHTML = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" stroke-width="1.5" stroke-linecap="round"
      stroke-linejoin="round">${ICONS[k]}</svg>`
  })
}

/* ---------------- Toast ---------------- */
let toastTimer = null
function toast(msg) {
  const el = $('#toast')
  el.textContent = msg
  el.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('on'), 2400)
}

/* ---------------- 与宿主通信 ---------------- */
function startSession(prompt, label) {
  try {
    window.parent.postMessage({ type: '3dppt:start', prompt }, location.origin)
    toast(label ? `已开新对话：${label}` : '已开新对话')
  } catch (e) {
    toast('开新对话失败：' + e.message)
  }
}

// 宿主报告失败
addEventListener('message', (e) => {
  if (e.origin !== location.origin) return
  const m = e.data
  if (m && m.type === '3dppt:start-failed') toast('开新对话失败：' + m.message)
})

// 宿主推配色
addEventListener('message', (e) => {
  if (e.origin !== location.origin) return
  const m = e.data
  if (m && m.type === '3dppt:scheme') {
    document.documentElement.setAttribute('data-theme', m.scheme === 'dark' ? 'ink' : 'paper')
  }
})

/* ---------------- 场景辅助 ---------------- */
function sceneOf(id) {
  if (!catalog) return null
  if (id === 'any') return { id: 'any', label: '跨场景', color: 'var(--muted)' }
  return catalog.scenes.find((s) => s.id === id) || null
}
function sceneColor(id) {
  const s = sceneOf(id)
  if (!s) return 'var(--muted)'
  return `var(--c-${id === 'engineering' ? 'eng' : id === 'humanities' ? 'hum' : 'pro'})`
}

/* ---------------- 视图：概览 ---------------- */
function viewHome() {
  const tplCount = catalog.templates.length
  const caseCount = catalog.cases.length
  const workCount = catalog.works.length

  const sceneCards = catalog.scenes
    .map((s) => {
      const n = catalog.templates.filter((t) => t.scene === s.id).length
      return `
      <article class="scene-card" style="--sc:${sceneColor(s.id)}" data-scene="${s.id}">
        <div class="family">${esc(s.family)}</div>
        <h3>${esc(s.label)}</h3>
        <div class="short">${esc(s.short)}</div>
        <p>${esc(s.blurb)}</p>
        <div class="meta">${n} 个模板 · 密度${esc(s.density)}</div>
      </article>`
    })
    .join('')

  const hot = catalog.templates.filter((t) =>
    ['a-full', 'b-full', 'c-full', 'x-audit'].includes(t.id),
  )

  const hotCards = hot.map(tplCard).join('')

  const recentWorks = catalog.works.slice(0, 3)
  const workSection = recentWorks.length
    ? `<div class="work-grid">${recentWorks.map(workCard).join('')}</div>`
    : `<div class="empty">
        还没有作品。做好的 deck 让模型调用 <code>deck_forge_add</code> 登记进来，
        或者直接在对话里说「把它登记进 3D 演示页锻造」。
       </div>`

  return `
    <div class="eyebrow">3D 演示页锻造 · 演示页锻造</div>
    <h1 class="page-title">先定版面骨架，再填内容</h1>
    <p class="page-lede">
      三类场景三套语言。工科讲证据，人文讲留白，产品讲数字。
      点一个模板，就在新对话里把结构填好，你补内容再发。
    </p>

    <div class="stats">
      <div class="stat"><div class="v">${tplCount}</div><div class="k">模板</div></div>
      <div class="stat"><div class="v">3</div><div class="k">场景</div></div>
      <div class="stat"><div class="v">${caseCount}</div><div class="k">案例</div></div>
      <div class="stat"><div class="v">${workCount}</div><div class="k">我的作品</div></div>
    </div>

    <section class="section">
      <div class="section-head"><h2>01 先选场景</h2><span class="idx">SCENE</span></div>
      <div class="scene-grid">${sceneCards}</div>
    </section>

    <section class="section">
      <div class="section-head"><h2>02 常用模板</h2><span class="idx">TEMPLATE</span></div>
      <div class="tpl-grid">${hotCards}</div>
    </section>

    <section class="section">
      <div class="section-head"><h2>03 最近作品</h2><span class="idx">WORK</span></div>
      ${workSection}
    </section>
  `
}

/* ---------------- 视图：模板库 ---------------- */
function tplCard(t) {
  const sc = sceneOf(t.scene)
  const cls =
    t.badge === '主模板'
      ? 'main'
      : t.badge === '★ 核心'
        ? 'core'
        : t.badge === '易翻车' || t.badge === '急救'
          ? 'warn'
          : 'plain'

  return `
    <article class="tpl">
      <div class="tpl-head">
        <h3>${esc(t.title)}</h3>
        ${t.badge ? `<span class="badge ${cls}">${esc(t.badge)}</span>` : ''}
      </div>
      <p>${esc(t.blurb)}</p>
      <div class="tpl-foot">
        <span class="scene-tag" style="--sc:${sceneColor(t.scene)}">${esc(sc ? sc.label : '跨场景')}</span>
        <button class="btn" data-tpl="${t.id}">用这个</button>
      </div>
    </article>`
}

function viewTemplates() {
  const chips = [
    { id: 'all', label: '全部' },
    ...catalog.scenes.map((s) => ({ id: s.id, label: s.label })),
    { id: 'any', label: '跨场景' },
  ]
    .map(
      (c) =>
        `<button class="chip ${filter === c.id ? 'on' : ''}" data-filter="${c.id}">${esc(c.label)}</button>`,
    )
    .join('')

  const list =
    filter === 'all'
      ? catalog.templates.filter((t) => t.scene !== 'any')
      : catalog.templates.filter((t) => t.scene === filter)

  const anyTemplates =
    filter === 'all' ? catalog.templates.filter((t) => t.scene === 'any') : []

  const body = list.length
    ? `<div class="tpl-grid">${list.map(tplCard).join('')}</div>`
    : `<div class="empty">这个场景还没有模板。</div>`

  const extra = anyTemplates.length
    ? `<section class="section" style="margin-top:34px">
         <div class="section-head"><h2>跨场景</h2><span class="idx">ANY</span></div>
         <div class="tpl-grid">${anyTemplates.map(tplCard).join('')}</div>
       </section>`
    : ''

  return `
    <div class="eyebrow">模板库</div>
    <h1 class="page-title">按场景选模板</h1>
    <p class="page-lede">
      模板不是填空游戏。先判断场景，再选模板，最后按实际情况删减。
      点「用这个」会在新对话里填好草稿，你补上内容再发。
    </p>
    <div class="tpl-toolbar">${chips}</div>
    ${body}
    ${extra}
  `
}

/* ---------------- 视图：案例 ---------------- */
function viewCases() {
  const cards = catalog.cases
    .map(
      (c) => `
    <article class="case">
      <div class="case-thumb" style="--cs:${sceneColor(c.scene)}">
        <span>${esc(c.title.slice(0, 6))}</span>
      </div>
      <div class="case-body">
        <h3>${esc(c.title)}</h3>
        <div class="case-meta">${esc(c.scene)} · ${c.pages} 页 · ${esc(c.date)}</div>
        <p>${esc(c.blurb)}</p>
        <ul class="case-keys">
          ${c.keypoints.map((k) => `<li>${esc(k)}</li>`).join('')}
        </ul>
        <div class="tpl-foot">
          <button class="btn ghost" data-case-view="${c.id}">预览</button>
          <button class="btn" data-case-reuse="${c.id}">复用结构</button>
        </div>
      </div>
    </article>`,
    )
    .join('')

  return `
    <div class="eyebrow">案例</div>
    <h1 class="page-title">做过的东西</h1>
    <p class="page-lede">
      真实项目 + 近期热点选题，三类场景都有。看结构就够了 —— 关键做法比截图有用。
      「复用结构」会在新对话里填好同场景的模板。
    </p>
    <div class="case-grid">${cards}</div>
  `
}

/* ---------------- 视图：作品 ---------------- */
function workCard(w) {
  const thumb = w.kind === 'image'
    ? `<img src="${esc(w.url)}" alt="">`
    : `${esc(w.kind.toUpperCase())}`

  return `
    <article class="work">
      <div class="work-thumb">${thumb}</div>
      <div class="work-body">
        <h3>${esc(w.title)}</h3>
        <div class="work-meta">
          ${esc(w.scene || '未分类')} · ${esc((w.updatedAt || '').slice(0, 10))}
        </div>
        ${w.note ? `<div class="note">${esc(w.note)}</div>` : ''}
        ${w.missing ? `<div class="work-missing">⚠ 文件已不在原位置</div>` : ''}
        <div class="work-actions">
          <button class="btn ghost" data-work-open="${esc(w.url)}">打开</button>
          <button class="btn ghost del" data-work-del="${esc(w.id)}" title="从作品库移除">移除</button>
        </div>
      </div>
    </article>`
}

function viewWorks() {
  const body = catalog.works.length
    ? `<div class="work-grid">${catalog.works.map(workCard).join('')}</div>`
    : `<div class="empty">
        还没有登记作品。<br>
        做好 deck 以后，让模型调用 <code>deck_forge_add</code>，
        或者在对话里说「把这个登记进 3D 演示页锻造」。
       </div>`

  return `
    <div class="eyebrow">我的作品</div>
    <h1 class="page-title">做过的东西都在这里</h1>
    <p class="page-lede">
      只记路径，不复制文件。同一个文件重复登记只会更新。
    </p>
    ${body}
  `
}

/* ---------------- 视图：方法论 ---------------- */
function viewMethod() {
  return `
    <div class="eyebrow">方法论</div>
    <h1 class="page-title">为什么是「演示图为基底」</h1>
    <p class="page-lede">
      做了三类 deck 之后，踩过的坑指向同一个结论。
    </p>

    <div class="method">
      <blockquote>先定版面骨架，再填内容，最后调文字。</blockquote>

      <p>
        反过来的做法（先写文案，再排）几乎必然失败，因为：文字长度不可预知、
        视觉重心无处安放、改一次要动全部。
      </p>

      <p><b>正确顺序：</b></p>
      <ul>
        <li>① 定这一页的「视觉主体」是什么（图 / 数字 / 一句话 / 空）</li>
        <li>② 按主体选版式（全幅图 / 左图右文 / 数字大字报 / 纯文字留白）</li>
        <li>③ 版式框死内容区的宽高</li>
        <li>④ 再往里填字，字数由框决定，超了就删</li>
        <li>⑤ 最后统一排版细节（字号阶梯、间距、对齐）</li>
      </ul>

      <p>
        <b>版面是容器，内容是被装进去的东西</b>，不是反过来。
      </p>

      <h3>三类场景，三套语言</h3>
      <p>
        不是「同一个模板换配色」，而是完全不同的版式逻辑。判断方法：问一句
        「这一页观众最该记住的是什么？」
      </p>
      <ul>
        <li>「某个模块怎么实现的」→ 工科</li>
        <li>「这句诗在说什么」→ 人文</li>
        <li>「我们做到了多少」→ 产品</li>
      </ul>

      <h3>三条最重要的原则</h3>

      <div class="note-box">
        <b>1. 验证要分层，别指望「看一眼」</b><br>
        大部分模型读不了图。所以验证分三层：<br>
        ① DOM 量测（越界、重叠、字号）—— 精确到像素，零误报<br>
        ② 像素诊断（空白页、对比度、深色页没亮点）—— 先识别底色再判断<br>
        ③ 人眼观感 —— 交给用户，问具体问题
      </div>

      <div class="note-box">
        <b>2. 任何第三方库初始化都要 try/catch</b><br>
        WebGL 拿不到、字体加载失败 —— 这些都不该让整页的事件绑定失效。
        核心交互和重资源必须解耦。
      </div>

      <div class="note-box">
        <b>3. 诚实报告未验证的部分</b><br>
        不要说「已完成」，要说：检查了什么、结果是什么、<b>什么没检查</b>。
        「我读不了图，视觉没验证」比假装全都验证了更专业。
      </div>

      <h3>可复用的三个资产</h3>
      <ul>
        <li><code>deck-core.js</code> —— 翻页骨架（翻页/进度/总览/讲稿）</li>
        <li><code>deck.css</code> —— 样式骨架 + 三套主题 token</li>
        <li><code>visual-audit.py</code> —— 读不了图时的像素诊断</li>
      </ul>
      <p>
        这三个文件在插件目录的 <code>skills/3dppt/assets/</code> 下，
        模型做 deck 时会自己引用。
      </p>

      <h3>常见翻车点</h3>
      <ul>
        <li>先写满文案再排版 → 必然溢出，只能删或缩</li>
        <li>用 <code>aspect-ratio</code> 撑图片容器 → 会撑破父容器</li>
        <li>每页都用同一个入场动效 → 视觉疲劳，像模板</li>
        <li>一个 deck 中途换配色 → 立刻廉价</li>
        <li>大字用 700 粗 → 中文会糊成一块</li>
        <li>靠读代码判断版面 → 单位错、折行、遮挡都看不见</li>
        <li>交付多文件结构 → 用户只发 index.html 就白屏</li>
      </ul>
    </div>
  `
}

/* ---------------- 视图：素材库 ---------------- */
function catOf(id) {
  if (!catalog) return null
  return catalog.categories.find((c) => c.id === id) || null
}

function assetCard(a) {
  const cat = catOf(a.cat)
  const isOpen = openAsset === a.id
  const pitCount = (a.pitfalls || []).length
  const noteCount = (a.notes || []).length
  const meta = previewMeta(a.id)
  const canPreview = !!meta

  const thumb = canPreview
    ? `<button type="button" class="asset-thumb" data-asset-preview="${esc(a.id)}"
         title="${esc(meta.caption || '打开实时预览')}" aria-label="预览：${esc(a.title)}">
         <span class="asset-thumb-ph"><span>${esc(cat ? cat.label : '素材')}</span></span>
         <img src="${esc(previewThumb(a.id))}" alt="" loading="lazy">
         <span class="asset-thumb-play">▶ 预览</span>
       </button>`
    : `<div class="asset-thumb none">
         <span class="asset-thumb-ph"><span>${esc(cat ? cat.label : '素材')}</span><em>暂无预览</em></span>
       </div>`

  const detail = isOpen
    ? `
      <div class="asset-detail">
        ${
          a.code
            ? `<div class="asset-block">
                 <div class="asset-block-h">代码</div>
                 <pre class="asset-code"><code>${esc(a.code)}</code></pre>
               </div>`
            : ''
        }
        ${
          noteCount
            ? `<div class="asset-block">
                 <div class="asset-block-h">要点</div>
                 <ul class="asset-list">${a.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
               </div>`
            : ''
        }
        ${
          pitCount
            ? `<div class="asset-block warn">
                 <div class="asset-block-h">⚠ 已踩过的坑</div>
                 <ul class="asset-list">${a.pitfalls.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
               </div>`
            : ''
        }
      </div>`
    : ''

  return `
    <article class="asset ${isOpen ? 'open' : ''}">
      <div class="asset-main">
        ${thumb}
        <div class="asset-head" data-asset-toggle="${esc(a.id)}">
          <div class="asset-head-main">
            <div class="asset-title">
              <h3>${esc(a.title)}</h3>
              <span class="asset-cat">${esc(cat ? cat.label : a.cat)}</span>
              ${a.builtin ? '' : '<span class="asset-user">用户登记</span>'}
            </div>
            <p>${esc(a.blurb)}</p>
            <div class="asset-meta">
              ${(a.tags || []).map((t) => `<span class="asset-tag">${esc(t)}</span>`).join('')}
              ${noteCount ? `<span class="asset-stat">${noteCount} 要点</span>` : ''}
              ${pitCount ? `<span class="asset-stat warn">${pitCount} 个坑</span>` : ''}
              ${a.source ? `<span class="asset-src">${esc(a.source)}</span>` : ''}
            </div>
          </div>
          <span class="asset-arrow">${isOpen ? '−' : '+'}</span>
        </div>
      </div>
      ${detail}
      <div class="asset-foot">
        ${canPreview ? `<button class="btn ghost preview-btn" data-asset-preview="${esc(a.id)}">▶ 预览</button>` : ''}
        <button class="btn ghost" data-asset-toggle="${esc(a.id)}">${isOpen ? '收起' : '看代码和坑'}</button>
        ${a.starter ? `<button class="btn" data-asset-use="${esc(a.id)}">用这个</button>` : ''}
        ${a.builtin ? '' : `<button class="btn ghost del" data-asset-del="${esc(a.id)}">删除</button>`}
      </div>
    </article>`
}

function viewAssets() {
  const chips = [
    { id: 'all', label: '全部' },
    ...catalog.categories.map((c) => ({ id: c.id, label: c.label })),
  ]
    .map(
      (c) =>
        `<button class="chip ${assetFilter === c.id ? 'on' : ''}" data-asset-filter="${c.id}">${esc(c.label)}</button>`,
    )
    .join('')

  const all = catalog.assets || []
  const list = assetFilter === 'all' ? all : all.filter((a) => a.cat === assetFilter)

  const sections = catalog.categories
    .map((c) => {
      const items = list.filter((a) => a.cat === c.id)
      if (!items.length) return ''
      return `
        <section class="section">
          <div class="section-head">
            <h2>${esc(c.label)}</h2>
            <span class="idx">${items.length}</span>
          </div>
          <p class="section-lede">${esc(c.blurb)}</p>
          <div class="asset-list-wrap">${items.map(assetCard).join('')}</div>
        </section>`
    })
    .join('')

  const body = list.length
    ? sections
    : `<div class="empty">
         这个分类下还没有素材。<br>
         做 deck 时用 <code>deck_forge_asset_add</code> 登记，
         或者在对话里说「把这个做法登记进素材库」。
       </div>`

  const pitTotal = all.reduce((n, a) => n + (a.pitfalls || []).length, 0)

  return `
    <div class="eyebrow">素材库</div>
    <h1 class="page-title">可复用的零件</h1>
    <p class="page-lede">
      素材不是成品 deck，是<b>做 deck 时能直接拿来的零件</b> ——
      建模函数、贴图画法、布局套路，以及踩过的坑。
      内置的每条都配了缩略图与<b>可交互预览</b>：能转、能拉滑杆、能看前后对比。
      ${all.length} 条素材，记了 ${pitTotal} 个坑。
    </p>
    <div class="tpl-toolbar">${chips}</div>
    ${body}
  `
}

/* ---------------- 路由 ---------------- */
const VIEWS = {
  home: viewHome,
  templates: viewTemplates,
  assets: viewAssets,
  cases: viewCases,
  works: viewWorks,
  method: viewMethod,
}

function currentView() {
  const m = (location.hash || '#/').match(/^#\/(\w*)/)
  const k = (m && m[1]) || 'home'
  return VIEWS[k] ? k : 'home'
}

function render() {
  if (!catalog) return
  const k = currentView()

  document.querySelectorAll('.nav a').forEach((a) => {
    a.classList.toggle('on', a.getAttribute('data-view') === k)
  })

  $('#app').innerHTML = VIEWS[k]()
  bindActions()
}

function bindActions() {
  // 缩略图加载失败：撤掉 img，露出底下的占位
  document.querySelectorAll('.asset-thumb img').forEach((img) => {
    const drop = () => img.remove()
    if (img.complete && img.naturalWidth === 0) drop()
    else img.addEventListener('error', drop, { once: true })
  })

  // 点模板
  document.querySelectorAll('[data-tpl]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-tpl')
      const t = catalog.templates.find((x) => x.id === id)
      if (!t) return
      startSession(t.starter, t.title)
    })
  })

  // 筛选
  document.querySelectorAll('[data-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      filter = btn.getAttribute('data-filter')
      render()
    })
  })

  // 场景卡 → 跳到模板库并筛选
  document.querySelectorAll('[data-scene]').forEach((card) => {
    card.addEventListener('click', () => {
      filter = card.getAttribute('data-scene')
      location.hash = '#/templates'
      render()
    })
  })

  // 素材：展开 / 收起
  document.querySelectorAll('[data-asset-toggle]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation()
      const id = el.getAttribute('data-asset-toggle')
      openAsset = openAsset === id ? null : id
      render()
    })
  })

  // 素材：打开实时预览浮层
  document.querySelectorAll('[data-asset-preview]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation()
      const id = el.getAttribute('data-asset-preview')
      if (!previewMeta(id)) return toast('这条素材还没有预览')
      const a = (catalog.assets || []).find((x) => x.id === id)
      openPreview(previewUrl(id), (a && a.title) || '素材预览')
    })
  })

  // 素材：分类筛选
  document.querySelectorAll('[data-asset-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      assetFilter = btn.getAttribute('data-asset-filter')
      openAsset = null
      render()
    })
  })

  // 素材：用这个（开新对话）
  document.querySelectorAll('[data-asset-use]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation()
      const id = btn.getAttribute('data-asset-use')
      const a = (catalog.assets || []).find((x) => x.id === id)
      if (!a || !a.starter) return toast('这条素材没有草稿')
      startSession(a.starter, a.title)
    })
  })

  // 素材：删除（只删用户登记的）
  document.querySelectorAll('[data-asset-del]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation()
      const id = btn.getAttribute('data-asset-del')
      if (!confirm('从素材库删除这一条？')) return
      try {
        const r = await fetch(BASE + '/api/assets/remove', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id }),
        })
        const j = await r.json()
        if (j.ok) {
          toast('已删除')
          openAsset = null
          await load()
          render()
        } else {
          toast('删除失败：' + (j.error || '未知'))
        }
      } catch (err) {
        toast('删除失败：' + err.message)
      }
    })
  })

  // 案例：预览 / 复用
  document.querySelectorAll('[data-case-view]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-case-view')
      const c = catalog.cases.find((x) => x.id === id)
      if (!c) return
      if (c.available === false) return toast('这份案例的预览文件还没有随插件提供')
      openPreview(c.url, c.title)
    })
  })
  document.querySelectorAll('[data-case-reuse]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-case-reuse')
      const c = catalog.cases.find((x) => x.id === id)
      if (!c) return
      const t = catalog.templates.find(
        (x) => x.scene === c.scene && x.badge === '主模板',
      )
      if (!t) return toast('这个场景没有主模板')
      startSession(t.starter, `${c.title} → ${t.title}`)
    })
  })

  // 作品：打开 / 移除
  document.querySelectorAll('[data-work-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const url = btn.getAttribute('data-work-open')
      const w = catalog.works.find((x) => x.url === url)
      if (w && w.missing) return toast('文件已不在原位置，无法预览')
      openPreview(url, (w && w.title) || '预览')
    })
  })
  document.querySelectorAll('[data-work-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-work-del')
      if (!confirm('从作品库移除这一份？（不会删除文件）')) return
      try {
        const r = await fetch(BASE + '/api/works/remove', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id }),
        })
        const j = await r.json()
        if (j.ok) {
          toast('已移除')
          await load()
          render()
        } else {
          toast('移除失败：' + (j.error || '未知'))
        }
      } catch (e) {
        toast('移除失败：' + e.message)
      }
    })
  })
}

/* ---------------- 启动 ---------------- */
async function load() {
  const r = await fetch(BASE + '/api/catalog', { cache: 'no-store' })
  catalog = await r.json()
  const tplCount = catalog.templates.length
  const workCount = catalog.works.length
  const assetCount = (catalog.assets || []).length
  const el1 = $('#tpl-count')
  const el2 = $('#work-count')
  const el3 = $('#asset-count')
  if (el1) el1.textContent = tplCount
  if (el2) el2.textContent = workCount || ''
  if (el3) el3.textContent = assetCount || ''

  const foot = $('#rail-foot')
  if (foot) {
    foot.innerHTML = [
      `v${catalog.version}`,
      `${catalog.scenes.length} 场景 · ${tplCount} 模板 · ${assetCount} 素材`,
      catalog.skill ? 'skill 已加载' : 'skill 未找到 ⚠',
    ].join('<br>')
  }
}

async function boot() {
  paintIcons()
  try {
    await load()
  } catch (e) {
    $('#app').innerHTML = `<div class="empty">加载失败：${esc(e.message)}</div>`
    return
  }
  render()
  addEventListener('hashchange', render)
}

boot()
