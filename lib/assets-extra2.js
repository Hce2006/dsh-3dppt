// 第二轮新增素材：文档 / 热点案例 / 预览浮层 / SVG 示意图 / 交互小件。
// 仍然是「有代码、有要点、有踩过的坑」的格式；追加在这个文件里，不动老素材。

export const EXTRA2_ASSETS = [
  {
    id: 'inline-svg-diagram',
    cat: 'model',
    title: '内联 SVG 示意图：不引库、可缩放、可做描线动画',
    blurb:
      'deck 里讲机理 / 尺度 / 流程时，手写一个内联 SVG 比贴截图更清晰：矢量缩放不糊，浅底深底都能改色，' +
      '还能用 stroke-dasharray 做「描线生长」动画。',
    tags: ['svg', '示意图', '动画', 'deck'],
    source: '2026-12 热点案例（嫦娥六号 / HIAF / C919）实践',
    code: `<figure class="diagram">
  <svg viewBox="0 0 460 360" width="460" height="360" role="img" aria-label="形成顺序示意">
    <rect width="460" height="360" fill="#fafaf8"/>
    <!-- 主体形状：截面 / 流程 / 尺度，先把坐标算准 -->
    <polyline class="draw" points="50,180 180,140 300,170" fill="none" stroke="#002FA7" stroke-width="2"/>
    <circle class="pulse" cx="300" cy="170" r="5" fill="#002FA7"/>
    <g font-family="JetBrains Mono,Consolas,monospace" font-size="11" fill="#555">
      <text x="24" y="40">① 裂隙</text><text x="190" y="40">② 流体进入</text><text x="360" y="40">③ 沉淀</text>
    </g>
  </svg>
  <figcaption>示意图 · 据公开资料绘制（非按比例）</figcaption>
</figure>
/* CSS：只在当前页激活时播放 */
.slide.on .draw { stroke-dasharray: 520; stroke-dashoffset: 520;
  animation: draw 2s .4s cubic-bezier(.2,0,.2,1) forwards; }
@keyframes draw { to { stroke-dashoffset: 0; } }
.slide.on .pulse { animation: pulse 1.8s ease-in-out infinite alternate; }
@keyframes pulse { from { opacity: .25; } to { opacity: 1; } }`,
    notes: [
      'SVG 的 viewBox 就是坐标系，所有坐标在 0..460 / 0..360 里先算好，再交给 CSS 缩放。',
      '文字用 <text> 而不是 HTML 叠层：缩放时一起缩放，不会错位。',
      '描线动画只在 .slide.on 时触发；翻回来要重置就靠重新加类或先 remove 再 add。',
      '浅色 deck 给 SVG 自带一个 #fafaf8 底，否则透明区在深色主题下会串色。',
      '标注「示意 · 非按比例」：示意图不是实测图，别让观众误会。',
    ],
    pitfalls: [
      '不要把 <text> 直接放在 <polyline> 上做标签——坐标会撞；宁愿拉一根引线再写字。',
      '描线长度（dasharray）要大于路径总长；随便写个小值，后半段会先画完再跳。',
      '动画加在 .slide 上没问题，但截图工具直接改 class 时动画会重播——验证时等 500ms 再截。',
    ],
  },
  {
    id: 'deck-shell-hot-topic',
    cat: 'layout',
    title: '热点选题 deck 骨架：结论先行 → 数字 → 时间线 → 局限',
    blurb:
      '用一条 2026-12 的新闻做 deck，稳定骨架是：封面 → 结论先行（一句话 + 三个数字）→ 细节/机理 → ' +
      '「为什么不是别的」→ 局限页 → 收束。照这个顺序套，五到九页就能落地。',
    tags: ['deck', '版式', '热点', '骨架'],
    source: '2026-12 热点案例（moon-water / hiaf / c919 / tongzi）',
    code: `<!-- 每页带 data-note；翻页脚本只做四件事：切换 .on、进度条、页码、讲稿 -->
<section class="slide cover on" data-note="开场：一句话说清今天讲什么、为什么值得讲。">
  <div class="kicker">主题 · 日期</div>
  <h1>标题里放结论</h1>
</section>
<section class="slide" data-note="这页要讲的具体事实。">
  <div class="kicker">01 · 结论先行</div>
  <h1>一句话结论</h1>
  <div class="facts">
    <div class="f"><div class="v">数字<small>单位</small></div><div class="l">含义</div></div>
    <div class="f"><div class="v">数字<small>单位</small></div><div class="l">含义</div></div>
    <div class="f"><div class="v">数字<small>单位</small></div><div class="l">含义</div></div>
  </div>
</section>
<section class="slide" data-note="证据 / 机理 / 时间线。">
  <div class="kicker">02 · 为什么</div>
  <h1>把因果讲成三步</h1>
  <div class="two"><div class="card">…</div><div class="card">…</div></div>
</section>
<section class="slide" data-note="主动交代没证明的部分。">
  <div class="kicker">03 · 别说过头</div>
  <h1>它证明了什么 / 没证明什么</h1>
</section>
<section class="slide cover" data-note="收束一句，停三秒。">
  <div class="kicker">04 · 收束</div>
  <h1>一句能记住的话</h1>
</section>`,
    notes: [
      '热点 deck 最容易犯的错是先铺背景——观众只关心「跟我有什么关系」，结论必须第一屏。',
      '「数字页」只放 3-4 个数字，每个数字下面写清口径（是哪天、哪来的）。',
      '「局限页」是可信度来源：主动写「报道没给的数字不补」比多写一页亮点有用。',
      '结尾不要总结三条，剪成一句话。剪存的句子才有人记住。',
      '来源写在页脚或结尾，用 mono 小字，不要抢内容。',
    ],
    pitfalls: [
      '标题写成名词短语（「嫦娥六号月壤」）没有信息量；要写成结论句（「月壤里发现了液态水留下的矿物印记」）。',
      '数字页字号不够大——字号要占总宽 18-22%，否则看起来像正文。',
      '正文里出现「据称」「可能」却放在结论位置，观众会当成定论；不确定就挪到局限页。',
    ],
  },
  {
    id: 'deck-preview-modal',
    cat: 'interaction',
    title: 'iframe 预览浮层：案例 / 作品本地预览 + ESC 关闭',
    blurb:
      '面板里点案例 / 作品，不要直接 window.open 跳走——用全屏浮层 + iframe，' +
      '标题栏留「在新窗口打开」和「关闭」，ESC 和点背景也能关。',
    tags: ['iframe', '预览', '浮层', '交互'],
    source: '2026-12 deck-forge 面板修复',
    code: `function openPreview(url, title) {
  if (!url) return toast('没有可预览的文件')
  closePreview()
  const layer = document.createElement('div')
  layer.className = 'preview-layer'
  layer.id = 'preview-layer'
  layer.innerHTML = '<div class="preview-frame-wrap">'
    + '<div class="preview-bar">'
    + '<span class="title">' + esc(title || '预览') + '</span>'
    + '<a href="' + esc(url) + '" target="_blank" rel="noopener">在新窗口打开</a>'
    + '<button type="button" id="preview-close">关闭</button>'
    + '</div>'
    + '<div class="preview-body"><iframe src="' + esc(url) + '" allow="fullscreen"></iframe></div>'
    + '</div>'
  document.body.appendChild(layer)
  layer.addEventListener('click', (e) => { if (e.target === layer) closePreview() })
  layer.querySelector('#preview-close').addEventListener('click', closePreview)
  addEventListener('keydown', (e) => { if (e.key === 'Escape') closePreview() })
}
function closePreview() {
  const el = document.querySelector('#preview-layer')
  if (el) el.remove()
}
/* CSS */
.preview-layer { position: fixed; inset: 0; z-index: 200;
  background: rgba(10,10,10,.55); display: flex; }
.preview-frame-wrap { flex: 1; margin: 24px; display: flex;
  flex-direction: column; background: var(--paper); }
.preview-body { flex: 1; min-height: 0; }
.preview-body iframe { width: 100%; height: 100%; border: 0; display: block; }`,
    notes: [
      'iframe 一定是地址不是 file://——DSH 的 webServer 已经挂了同源路由，直接用 URL 最省事。',
      '浮层里 Flex 容器一定要 min-height: 0，否则 iframe 会撑破到 100% 高度之外。',
      '给弹窗留「在新窗口打开」兜底：万一 iframe 因为别的限制打不开，用户还能看。',
      'Esc 监听在 open 时加、close 时 remove，不然反复开关会累积监听。',
    ],
    pitfalls: [
      'window.open 在 DSH 的 iframe 里经常被拦成空白新窗口；改成同窗口浮层后问题消失。',
      '只监听 Escape 不监听点击背景：用户点外面关不掉，感觉卡住。',
      'close 没有幂等：多次按 Esc 会重复 remove，没事但监听没清干净会泄漏。',
    ],
  },
  {
    id: 'hot-topic-fact-guard',
    cat: 'pitfall',
    title: '热点题材不编数字：只写来源里出现过的数和口径',
    blurb:
      '热点 deck 的说服力全在数字。做法：每个数字都标来源与日期；报道没给的量（利用率、国产化率、部署规模）' +
      '宁可不展开，并单独写一页「报道没给的数字」。',
    tags: ['数据', '可信度', '热点', '局限'],
    source: '2026-12 热点案例实践（C919 / 轨道数据中心）',
    code: `// ✅ 写在 deck 上的口径
截至 2026-12-10，C919 安全承运旅客突破 1000 万人次
（来源：人民日报 2026-12-12）

// ✅ 自己粗算要标明
1000 万 ÷ 70 余条航线 ≈ 14 万/条「粗算，官方未公布单航线数据」

// ✅ 主动交代没有的
机队规模、日利用率、客座率、国产化率 —— 本 deck 不补

// ❌ 不要写
「日均执行约 200 班」          // 无来源
「已进入全球主流市场」          // 结论性表述，无依据
「在轨算力达到 XX PFLOPS」     // 报道没给具体数`,
    notes: [
      '数字有来源，才有分量；「据估算」要写出是怎么算的。',
      '同一页里不同量级不要混讲：139 万票（得票）和 1977 万（总投票人次）是两件事。',
      '「发布」不等于「建成」；新闻里说推出平台，就只写推出平台。',
      '不确定的表述挪到局限页，别用弱化词混在结论里。',
    ],
    pitfalls: [
      '把「报道里的推测」写成肯定句——例如「液态水在月表下 35 厘米」，原文是「推测，可能」。',
      '看别的二手文章转述后当一手来源；回到央视 / 人民日报 / 官方通稿的原文核对。',
    ],
  },
  {
    id: 'share-authorship-strip',
    cat: 'texture',
    title: '浅底弱纹理：用 SVG 画极简地形 / 云层当背景',
    blurb:
      '人文 / 地理类 deck 不想用照片时，可以用几笔 SVG 画极简山、林、海，' +
      '透明度压到 8-15%，既给页面「在地感」又不抢字。',
    tags: ['svg', '背景', '纹理', '人文'],
    source: '2026-12 最佳旅游乡村案例',
    code: `<!-- 四村卡片里的极简地形：一屏一图，同一种线宽和色 -->
<svg viewBox="0 0 200 110" aria-label="山">
  <polygon points="0,105 40,45 70,70 100,25 140,80 170,50 200,105"
           fill="#e3e8dd" stroke="#4f6b47" stroke-width="1.4"/>
  <line x1="100" y1="25" x2="100" y2="95" stroke="#7c9a6d"/>
</svg>

<!-- 海：一条水面曲线 + 两个圆当树冠 -->
<svg viewBox="0 0 200 110" aria-label="海">
  <path d="M0 85 Q 60 75 100 88 T 200 80" fill="none" stroke="#4f6b47" stroke-width="1.6"/>
  <circle cx="70" cy="45" r="18" fill="#7c9a6d"/>
</svg>`,
    notes: [
      '同一页里所有这种小图的 stroke-width / 颜色必须一致，不然像拼贴。',
      'fill 用低饱和中间色，不要用纯色；卡片本来就有留白，背景只需要一点点“地”。',
      '标题压在图上时，文字区域给一层很轻的渐变或多留一侧空白，别让线条穿字。',
    ],
    pitfalls: [
      '别把写实照片和这种抽象 SVG 混在同一组卡片里——两种视觉重量差太多。',
      '每个 SVG 都要有 aria-label / figcaption，读屏和「这图是什么」都能对上。',
    ],
  },
]
