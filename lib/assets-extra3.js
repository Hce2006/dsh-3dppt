// 第三轮新增素材（2026-12）：地形沙盘 / 剖切面 / 3D 标注引线 / 程序化材质。
// 这四条都对应 gallery/preview-demos-extra.js 里的可交互预览；
// 仍然按老规矩：有代码、有要点、有踩过的坑、有能直接用的 starter。

export const EXTRA3_ASSETS = [
  /* ====================================================================== */
  {
    id: 'terrain-stepped',
    cat: 'model',
    title: '地形沙盘：高程场分阶 + 等高线',
    blurb:
      '把 0..1 的高程场按层数量化成一级一级的台地，再叠一层浅水，山脉、岸线、山脊一次读清。' +
      '比贴一张地形图更有体积感，也比光滑地形更像沙盘。',
    tags: ['three.js', '地形', '等高线', '沙盘', '地理'],
    source: '2026-12 deck-forge 第三轮素材（地形沙盘实验）',
    starter:
      '/3dppt 我要做一个地形 / 等高线沙盘，用素材「地形沙盘：高程场分阶 + 等高线」的做法。\n\n' +
      '【我要表现的地方】\n（山脉 / 岛屿 / 火山 / 校园地形 / 抽象数据地形）\n\n' +
      '【参数】\n长宽：    最高海拔：    分阶层数：    是否要水面：    等高线：\n\n' +
      '先给我看模型结构，再写成可拆解的 deck 页。',
    code: `// 1) 连续高程场 → 归一化到 0..1（N=88，SIZE=6.2，MAXH=1.5）
var V = N + 1, MAXH = 1.5
var field = new Float32Array(V * V)
for (var iz = 0; iz < V; iz++) for (var ix = 0; ix < V; ix++)
  field[iz * V + ix] = raw((ix / N - 0.5) * SIZE, (iz / N - 0.5) * SIZE)
// ... 找 min/max，把 field 全部映射到 0..1

// 2) 量化高度 + 用连续 h 取色带（青绿 → 草甸 → 沙岩 → 雪）
var positions = new Float32Array(V * V * 3), colors = new Float32Array(V * V * 3)
for (var iz = 0; iz < V; iz++) for (var ix = 0; ix < V; ix++) {
  var i = iz * V + ix, h = field[i], j = i * 3
  positions[j]     = (ix / N - 0.5) * SIZE
  positions[j + 1] = Math.round(h * levels) / levels * MAXH   // ← 分阶在这里
  positions[j + 2] = (iz / N - 0.5) * SIZE
  var c = ramp(h)                                              // ← 颜色看连续 h，不看 y
  colors[j] = c.r; colors[j + 1] = c.g; colors[j + 2] = c.b
}
// 3) 索引绕序向上：a=(iz,ix), b=a+1, c=a+V, d=c+1 → (a,c,b) 与 (b,c,d)
//    顶点数 89*89=7921 < 65536，用 Uint16Array 索引就够

// 4) 水面：略高于 0 的平面，把 0 高程的平地盖住，岸线自然出现
var water = new THREE.Mesh(new THREE.PlaneGeometry(SIZE + 0.02, SIZE + 0.02),
  new THREE.MeshStandardMaterial({ color: 0x356a72, roughness: 0.42, metalness: 0.05 }))
water.rotation.x = -Math.PI / 2; water.position.y = 0.035; root.add(water)

// 5) 等高线：marching squares。阈值 t = k / levels，在每格四条边上找交点
for (var k = 1; k < levels; k++) {
  var t = k / levels, y = t * MAXH + 0.006
  // 格子四角 h00 h10 h01 h11；某条边两端跨过 t 就线性插值出 (x,z)
  // 2 个交点 → 一段 line；4 个交点 → 按顺序连两段
  // seg.push(ax, y, az, bx, y, bz)，最后 LineSegments(BufferGeometry, LineBasicMaterial)
}
// 6) 改层数：只更新 position/color 属性，再 geo.computeVertexNormals()
//    needsUpdate = true；不要每次 new BufferGeometry 把旧几何漏在显存里`,
    notes: [
      '高程先归一化到 0..1 再统一乘 MAXH，换一座山、换一个数据源都不会出画。',
      '量化用 Math.round(h * levels) / levels：同一层落在同一高度，自然出现台地和陡坎。',
      '颜色用连续 h 取色带，不用量化后的 y——台阶边缘不会出现一圈一圈的断色，走势更顺。',
      '浅水不是“把地面涂蓝”，是一张略高于 0 的平面：海岸线自己长出来，还顺手盖住了大片 0 高度平地的 z-fighting。',
      '等高线在原始连续场上找阈值，y 取 t*MAXH + 0.006，抬一点点避免与台阶边共面。',
      '底座 plinth 顶面与包边 lip 顶面不能共面：lip.position.y = 0 比 plinth 的 0 高出 0.02，条纹噪点就没了。',
      '16–24 阶是甜点：40 阶跟光滑差不多，8 阶以下山形会变成方块积木。',
    ],
    pitfalls: [
      '地形最低点贴着底座顶面 → 一层灰/青相间的条纹噪点，这不是“材质脏”，是 z-fighting；加 0.01–0.02 的间隙或加水盖住。',
      '先量化再取色 → 色带变成一条条硬色阶，像填色地图；要拿未量化的 h 去 ramp。',
      '等高线直接画在台阶高度上 → 与地形边重合闪烁；y 抬高 0.006~0.01，用透明细线。',
      '三角形绕序写反 → 从上方看整座山背面消失。要么按 (a,c,b)/(b,c,d) 出索引，要么 DoubleSide（但阴影会慢）。',
      '水面和地形同高、或底座和包边同高 → 都会 z-fighting；所有共面的顶面之间留 2cm 级的高度差。',
    ],
  },

  /* ====================================================================== */
  {
    id: 'section-clip',
    cat: 'interaction',
    title: '剖切面滑杆：clippingPlanes 切开总装看内部',
    blurb:
      '不拆散模型，用一张裁剪平面把朝向观众的那半边切掉——风扇、压气机、燃烧室、涡轮一眼全露出来。' +
      '滑杆调切面位置，开关一键还原完整总装。',
    tags: ['three.js', '剖切', 'clippingPlanes', '剖视图', '交互'],
    source: '2026-12 deck-forge 第三轮素材（涡扇剖切实验）',
    starter:
      '/3dppt 我要给模型加一个「剖切面滑杆」，用素材「剖切面滑杆：clippingPlanes 切开总装看内部」的做法。\n\n' +
      '【模型】\n（涡扇 / 电池包 / 电机 / 建筑…）\n\n' +
      '【要露出的内部】\n（列出 3–5 个模块）\n\n' +
      '要求滑杆调切面位置，另有一个开关还原完整模型。',
    code: `// 相机放在 +x 侧；法线 (-1,0,0) + constant=c 时保留 x <= c。
// c=0 切掉朝向观众的 +x 半边 → 从 +x 侧看进去就是剖视图。
renderer.localClippingEnabled = true
var plane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0)
var cutValue = 0, OFF = 1e6

// 只给模型材质挂裁剪平面，地面、阴影接收面不受影响
model.traverse(function (o) {
  if (!o.isMesh) return
  var mats = Array.isArray(o.material) ? o.material : [o.material]
  mats.forEach(function (m) {
    m.clippingPlanes = [plane]
    m.clipShadows = true
    m.needsUpdate = true
  })
})

// 滑杆：直接改 plane.constant
slider.addEventListener('input', function () {
  cutValue = Number(slider.value); plane.constant = cutValue
})
// 开关：不要反复清空/装回 clippingPlanes（会重编译 shader）
// 关 = 给一个大常数 1e6，所有片元都在保留侧；开 = 恢复 cutValue
toggle.addEventListener('click', function () {
  clipOn = !clipOn
  plane.constant = clipOn ? cutValue : OFF
})`,
    notes: [
      'Three.js 的裁剪平面保留 normal·p + constant >= 0 的一侧。法线 (-1,0,0)、constant=c → 保留 x ≤ c。',
      '机位要在被切掉的那一侧（这里是 +x）：相机在 +x 看过去，切掉近半边才看得到内部；相机在 -x 只能看到外壳。',
      '用 renderer.localClippingEnabled + 逐材质 clippingPlanes；不要用 renderer.clippingPlanes 全局切，否则地面和阴影被斜着切一刀。',
      '开关别切数组长度（0↔1 会重编译 shader）：始终保持一个 plane，关闭时把 constant 设成 1e6。',
      'Box3 不认裁剪：fitObject 仍按完整模型算，剖开后画面会偏空。把 target 往保留的半边挪一点（x -= 0.12），别为了填满再推近，机匣会出画。',
      '给材质设 clipShadows = true，地面阴影也跟着缺一条，剖切的真实感才对得上。',
      '没有切面封盖（capping）：空心壳体会看到内壁背面；讲“内部有哪些模块”足够，要一刀平的实体截面得另画 cap。',
    ],
    pitfalls: [
      '法线方向搞反 → 切掉的是远侧，镜头前仍是完整外壳，还以为“没生效”。把 normal 取反或 constant 取反试一次。',
      '用 renderer.clippingPlanes 全局切 → 地面出现一条斜的明暗分界，像跑进了另一个场景；局部切只挂在模型材质上。',
      '切换开关时反复把 m.clippingPlanes 设成 [] / [plane]，又没有 needsUpdate → 闪烁甚至不生效；用 constant=1e6 最稳。',
      '忘了 m.needsUpdate = true → 材质没有按裁剪版本编译，滑杆怎么拉都不变。',
      '剖切演示还开 autoRotate → 转到背面看到的是保留半边的外壁，不是剖面；用固定机位 + 手动拖拽。',
    ],
  },

  /* ====================================================================== */
  {
    id: 'callout-labels',
    cat: 'interaction',
    title: '3D 标注引线：把 HTML 标签钉在模型上',
    blurb:
      '在模型表面选几个点，每帧用 Vector3.project(camera) 把世界坐标投到屏幕，再用 SVG 引线连到 HTML 标签。' +
      '拖拽旋转时标注跟着走，文字仍然清晰、不被 WebGL 分辨率糊掉。',
    tags: ['three.js', '标注', 'callout', '投影', 'HTML叠层'],
    source: '2026-12 deck-forge 第三轮素材（涡扇五个模块标注实验）',
    starter:
      '/3dppt 我要给 3D 模型加「标注引线」，用素材「3D 标注引线：把 HTML 标签钉在模型上」的做法。\n\n' +
      '【模型】\n\n【要标注的 3–5 个点】\n1. 名称：    一句话说明：    大概位置：\n2. ...\n\n' +
      '标签要随相机旋转跟手，不挡住拖拽；给我初始机位排好的那一版。',
    code: `// 1) 模型建好、dropToGround 之后：锚点存局部坐标，再转一次世界坐标
var items = [
  { title: '风扇', sub: '20 片宽弦转子叶片', at: [0.73, -1.75, 0.61], dx: -70, dy: -67 },
  { title: '压气机', sub: '3 级 · 逐级增压', at: [0.52, -0.12, 0.34], dx: -58, dy: -118 }
  // ... 3–5 个，at 是模型局部坐标
]
root.updateMatrixWorld(true)
items.forEach(function (it) { it.world = root.localToWorld(new THREE.Vector3().fromArray(it.at)) })

// 2) HTML 标签 + 全屏 SVG 引线层（pointer-events:none，绝不挡拖拽）
var layer = document.createElement('div')       // position:absolute; inset:0; pointer-events:none; z-index:6
layer.innerHTML = '<svg class="cl-lines"></svg>'
stage.appendChild(layer)
// ... 每个 item 生成 <div class="cl-label"><i>1</i><div><b>风扇</b><span>…</span></div></div>
//     svg 里放一条 <line> + 一个 <circle r=4>，每帧改属性

// 3) 每帧：世界 → NDC → 屏幕像素
var tmp = new THREE.Vector3()
function tick() {
  requestAnimationFrame(tick)
  var w = layer.clientWidth, h = layer.clientHeight, k = h / 540
  camera.updateMatrixWorld()
  items.forEach(function (it) {
    tmp.copy(it.world).project(camera)
    var sx = (tmp.x * 0.5 + 0.5) * w
    var sy = (-tmp.y * 0.5 + 0.5) * h
    // ndc.z ∈ [-1,1] 以外或出画 → display:none
    var lx = clamp(sx + it.dx * k, 8, w - it.el.offsetWidth - 8)
    var ly = clamp(sy + it.dy * k, 8, h - it.el.offsetHeight - 8)
    it.el.style.transform = 'translate(' + lx + 'px,' + ly + 'px)'
    // 标签在锚点上方（dy<0）→ 线连底边中点；在下方 → 连顶边中点
    var ex = lx + it.el.offsetWidth / 2
    var ey = it.dy < 0 ? ly + it.el.offsetHeight : ly
    it.line.setAttribute('x1', sx); it.line.setAttribute('y1', sy)
    it.line.setAttribute('x2', ex); it.line.setAttribute('y2', ey)
    it.dot.setAttribute('cx', sx); it.dot.setAttribute('cy', sy)
  })
}`,
    notes: [
      '锚点存模型局部坐标，用 root.localToWorld() 转世界坐标；模型 dropToGround 或换位置后都不用重算。',
      'project(camera) 得到 NDC；x=(ndc.x*0.5+0.5)*w，y=(-ndc.y*0.5+0.5)*h；ndc.z 超出 [-1,1] 或出画就隐藏。',
      '标签用 HTML（清晰、可选中、可换行），引线用一层 pointer-events:none 的全屏 SVG；层放在 canvas 上方但不能吃掉指针事件。',
      '偏移按 h/540 缩放：1280×720 调好的标签，到 960×540 缩略图才不会互相撞。',
      '线要连到标签的底边/顶边中点（看标签在锚点上方还是下方），不是连到标签中心；让线止于盒子边缘，不横穿文字。',
      '初始机位是排过版的（这里是 (0.98,0.64,1.28) 方向、autoRotate 关）：标注重叠时先调机位/偏移，别急着加算法。',
    ],
    pitfalls: [
      '把标注点写成世界坐标：dropToGround 之后模型上移，标签全飘在原地。必须 localToWorld。',
      '覆盖层忘了 pointer-events:none → 整个模型拖不动，还以为是 WebGL 卡了。',
      '每帧用 left/top 改定位 → 触发大量布局；用 transform: translate()。标签数量少时每帧读 offsetWidth 可以接受。',
      '标签不做边界 clamp → 右侧「尾喷管」在窄屏被裁掉；clamp 到 w-lw-8 / h-lh-8。',
      '不按 h/540 缩放偏移 → 720p 上排好的标签到 540p 缩略图里全叠在一起。',
    ],
  },

  /* ====================================================================== */
  {
    id: 'procedural-materials',
    cat: 'texture',
    title: '程序化材质：Canvas 噪声画大理石 / 木纹 / 拉丝金属',
    blurb:
      '不下载一张贴图：用几行 fbm 噪声在 512² 画布上画大理石细脉、车削木年轮和横向拉丝金属，' +
      '再 CanvasTexture 贴到标准材质球上。换色、调粗糙度都只是代码里的一个数。',
    tags: ['three.js', 'CanvasTexture', '噪声', '程序化纹理', 'PBR'],
    source: '2026-12 deck-forge 第三轮素材（材质球三联实验）',
    starter:
      '/3dppt 我要给模型配程序化材质，用素材「程序化材质：Canvas 噪声画大理石 / 木纹 / 拉丝金属」的做法。\n\n' +
      '【要做的东西】\n（样本 / 产品 / 展厅 / 地面…）\n\n' +
      '【风格】\n偏石材 / 木材 / 金属：    主色：    要多少种材质：\n\n' +
      '先出三颗材质球让我选，再应用到模型。',
    code: `// 确定性哈希 + 平滑值噪声 + 4 倍频 fbm：不依赖图片，每次刷新都一样
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)) }
function mix(a, b, t) { t = clamp(t, 0, 1); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] }
function hash2(x, y) { var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n) }
function noise2(x, y) {
  var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
  var u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf)
  var a = hash2(xi, yi), b = hash2(xi + 1, yi), c = hash2(xi, yi + 1), d = hash2(xi + 1, yi + 1)
  return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w
}
function fbm(x, y) { var s = 0, a = 0.5, f = 1; for (var i = 0; i < 4; i++) { s += a * noise2(x * f, y * f); a *= 0.5; f *= 2.02 } return s }

// 三个 painter 都只用圆柱坐标 (cos(2πu), sin(2πu)) 采样 → 贴到球上背面没有竖缝
function marble(u, v) {
  var ang = u * Math.PI * 2, cx = Math.cos(ang), sz = Math.sin(ang)
  var turb = fbm(cx * 1.7 + 4.3, sz * 1.7 + v * 3.6)
  var wave = Math.sin((v * 3.4 + cx * 1.9 + sz * 0.9 + turb * 3.2) * 2.0)
  var base = mix([236,232,223], [196,189,176], clamp(fbm(cx * 1.2 + 2, sz * 1.2 + v * 2.4 + 5.5) * 1.2 - 0.15, 0, 1))
  var c = mix(base, [74,76,82], clamp(Math.pow(1 - Math.abs(wave), 12) * 0.85, 0, 1))
  return mix(c, [181,138,86], Math.pow(1 - Math.abs(Math.sin((cx * 1.4 + v * 2.8 - sz * 0.8 + turb * 4) * 2.0 + 1.3)), 22) * 0.35)
}
function wood(u, v) {
  var ang = u * Math.PI * 2, cx = Math.cos(ang), sz = Math.sin(ang)
  var warp = fbm(cx * 1.8 + 3.1, sz * 1.8 + v * 2.6) * 0.9 + 0.3 * fbm(cx * 4.2 + 7.3, sz * 4.2 + v * 5)
  var rr = Math.abs(v - 0.5) * 2.0
  var t = 0.5 + 0.5 * Math.sin((rr * 12 + warp * 2) * Math.PI)
  var c = mix([96,62,38], [204,159,108], clamp(t * 0.82 + 0.18 * fbm(cx * 5 + 9, sz * 5 + v * 9), 0, 1))
  return mix(c, [150,103,62], 0.26)
}
function metal(u, v, px, py) {
  var ang = u * Math.PI * 2
  var streak = noise2(Math.cos(ang) * 2.4 + 11.3, Math.sin(ang) * 1.6 + py * 0.5)
  var row = hash2(0, py * 0.37 + 1.3), grain = hash2(Math.cos(ang) * 31 + 5, py * 0.25) * 0.12
  var c = mix([96,100,108], [224,228,232], clamp(0.35 + 0.35 * streak + 0.25 * row + grain, 0, 1))
  var band = Math.exp(-Math.pow((v - 0.5) / 0.24, 2)) * 22
  return [Math.min(255, c[0] + band), Math.min(255, c[1] + band), Math.min(255, c[2] + band)]
}

// 512² → ImageData → CanvasTexture
function canvasTex(size, painter) {
  var cv = document.createElement('canvas'); cv.width = cv.height = size
  var g = cv.getContext('2d'), img = g.createImageData(size, size), d = img.data
  for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
    var rgb = painter(x / size, y / size, x, y), j = (y * size + x) * 4
    d[j] = rgb[0]; d[j + 1] = rgb[1]; d[j + 2] = rgb[2]; d[j + 3] = 255
  }
  g.putImageData(img, 0, 0)
  var tex = new THREE.CanvasTexture(cv)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.encoding = THREE.sRGBEncoding      // r152+ 叫 tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  return tex
}
// 三颗球：roughness 0.34/0.04（大理石）· 0.58/0（木）· 0.3/0.62（金属）
new THREE.MeshStandardMaterial({ map: canvasTex(512, marble), roughness: 0.34, metalness: 0.04 })`,
    notes: [
      'hash2 是确定性的 sin 哈希：刷新、缩略图、live 预览三处的纹路完全一致，不用存图。',
      '大理石是“域扭曲 + 细脉”：先让 sin 的相位被 fbm 扭歪，再用 pow(1-|wave|, 12) 把过零点提成细线，叠一条金脉。',
      '木球是车削年轮：rr=|v-0.5|*2 只看纬度，u 只通过 cos/sin 进入扰动，所以绕球一圈连续、背面没接缝。',
      '拉丝金属用沿 u 拉长的噪声 + 每行随机亮度，metalness 0.62 而不是 1.0：没有 envMap 时纯金属球会黑得只剩高光。',
      'u 一律只通过 cos(2πu)/sin(2πu) 采样，球面 UV 接缝处首尾相接；否则木纹背面会出现一条明显的竖线。',
      'CanvasTexture 是彩色贴图，r132 要 tex.encoding = sRGBEncoding；新版本用 colorSpace。512²×3 张约 0.8M 像素，浏览器 ~100ms 内。',
      '三颗球共用一份 SphereGeometry；材质数组只在初始化建一次，交互时只动相机，别每帧重画 Canvas。',
    ],
    pitfalls: [
      '直接 x=u*4 喂 fbm → 球体 u=0/1 接缝出现一条硬竖线，木纹最明显；改成圆柱坐标采样后消失。',
      '忘了设 tex.encoding/colorSpace → 贴图发灰、颜色比 painter 里的 RGB 暗一截。',
      'metalness=1 又没配环境贴图 → 球是黑的只有高光点；降到 0.6 左右并保留基础色，或另上 envMap。',
      '用 Math.random() 画纹理 → 每次刷新材质都不一样，缩略图和预览对不上、也无法复现 bug。',
      '每帧重建 CanvasTexture 或每颗球 new 一份 512² 画布 → 首屏卡顿、显存涨；三张纹理初始化一次复用。',
    ],
  },
]
