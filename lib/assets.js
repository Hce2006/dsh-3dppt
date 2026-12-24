// 素材库：做 deck 时可以复用的零件。
//
// 和「作品」的区别：
//   作品 = 做好的完整 deck，登记路径
//   素材 = 可复用的零件 —— 建模函数、贴图画法、布局套路、踩坑记录
//
// 两部分合并展示：
//   BUILTIN  插件自带的（写在这个文件里）
//   用户素材  $DSH_HOME/3dppt/assets.json（模型用 deck_forge_asset_add 登记）
//
// 设计原则：每条素材必须带「为什么这么做」和「踩过什么坑」。
// 只有代码没有说明的素材，下次没人敢用。

import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { EXTRA_ASSETS } from './assets-extra.js'
import { EXTRA2_ASSETS } from './assets-extra2.js'
import { EXTRA3_ASSETS } from './assets-extra3.js'

export const dataDir = () =>
  join(process.env.DSH_HOME || join(homedir(), '.dsh'), '3dppt')
const assetsFile = () => join(dataDir(), 'assets.json')

export const CATEGORIES = [
  {
    id: 'model',
    label: '建模',
    blurb: 'Three.js 几何体的做法。飞机、建筑、地面设施。',
    icon: 'model',
  },
  {
    id: 'texture',
    label: '贴图',
    blurb: 'Canvas 画出来的表面：跑道、屏幕、丝印、标线。',
    icon: 'texture',
  },
  {
    id: 'layout',
    label: '版面',
    blurb: '页面骨架、配色分层、面板宽度、字号阶梯。',
    icon: 'layout',
  },
  {
    id: 'interaction',
    label: '交互',
    blurb: '相机取景、拆解、聚焦、降级、键盘。',
    icon: 'interaction',
  },
  {
    id: 'pitfall',
    label: '踩坑',
    blurb: '已经栽过的跟头。看到这些坑就别再踩一遍。',
    icon: 'pitfall',
  },
]

/* ============================================================================
   内置素材
   ==========================================================================*/
const BASE_BUILTIN = [
  {
    id: 'wing-section',
    cat: 'model',
    title: '机翼：翼型截面 + 沿展向缩放',
    blurb:
      '用 8 点截面沿展向分段，每段按参数缩放，得到「翼根厚、翼尖薄、前缘后掠」的真机翼。' +
      '比扁盒子像得多。',
    tags: ['three.js', '飞机', '机翼', '建模'],
    source: '珠海航展 deck（2026-12）',
    code: `function makeWing(opt){
  var span = opt.span, rootChord = opt.rootChord, tipChord = opt.tipChord;
  var sweep = opt.sweep, thick = opt.thick, dihedral = opt.dihedral || 0;
  var seg = opt.seg || 6, color = opt.color, matOpt = opt.mat || {};
  var g = new THREE.Group();
  var pos = [];

  for (var i = 0; i <= seg; i++){
    var t = i / seg;                        // 0 = 翼根, 1 = 翼尖
    var z = t * span;
    var chord = rootChord + (tipChord - rootChord) * t;
    var lead = sweep * t;                   // 前缘后移
    var thr = chord * thick * (1 - 0.55*t); // 越靠翼尖越薄
    var y = Math.tan(dihedral) * z;

    // 翼型截面 8 点：x = 弦向（前缘在 +x），y = 厚度
    var x0 = lead - chord/2, x1 = lead + chord/2;
    var pts = [
      [x1,               0       ],   // 前缘
      [x1 - chord*0.18,  thr*0.62],
      [x1 - chord*0.55,  thr*1.00],
      [x0 + chord*0.12,  thr*0.42],
      [x0,               0       ],   // 后缘
      [x0 + chord*0.12, -thr*0.30],
      [x1 - chord*0.55, -thr*0.55],
      [x1 - chord*0.18, -thr*0.50]
    ];
    pos.push(pts.map(function(p){ return new THREE.Vector3(p[0], p[1] + y, z); }));
  }

  // 相邻两圈连成三角面
  var verts = [];
  for (var s = 0; s < seg; s++){
    var a = pos[s], b = pos[s+1];
    for (var k = 0; k < 8; k++){
      var k2 = (k+1) % 8;
      verts.push(a[k], b[k], b[k2]);
      verts.push(a[k], b[k2], a[k2]);
    }
  }
  // 翼尖封口
  var tip = pos[seg], tc = new THREE.Vector3();
  tip.forEach(function(v){ tc.add(v); });
  tc.multiplyScalar(1/8);
  for (var k3 = 0; k3 < 8; k3++) verts.push(tip[k3], tc, tip[(k3+1)%8]);

  var geo = new THREE.BufferGeometry().setFromPoints(verts);
  geo.computeVertexNormals();
  var m = new THREE.Mesh(geo, mat(color, matOpt));
  m.castShadow = true;
  g.add(m);
  return g;
}

// 左右对称：克隆后 scale.z = -1
function mirrorWing(wingGroup){
  var g = new THREE.Group();
  g.add(wingGroup);
  var left = wingGroup.clone();
  left.scale.z = -1;
  g.add(left);
  return g;
}`,
    notes: [
      '截面是 8 个点：前缘、上下弧各 3 点、后缘。上下弧不对称（上凸下平），这样才有翼型感。',
      '厚度按 `chord * thick * (1 - 0.55t)` 递减，翼尖只有翼根的 45% 厚。',
      '垂尾也用这个函数：`rotation.x = -Math.PI/2` 把展向从 z 转到 y，再加外倾角。',
      '调用后要 `computeVertexNormals()`，否则光照全黑。',
    ],
    pitfalls: [
      '别用 `ExtrudeGeometry` + `Shape` 画机翼 —— Shape 在 XY 平面，挤出方向是 Z，' +
        '再旋转就容易搞错轴向。第一版就是这么做出「两根交叉棍子」的。',
      '镜像用 `clone()` + `scale.z = -1`，别用 `scale.x = -1`（会把前后也翻转）。',
    ],
    starter: `/3dppt 我要做带机翼的模型，用素材「机翼：翼型截面 + 沿展向缩放」的做法。

【我要建的东西】
（说清楚是飞机、风车、直升机还是别的）

【参数】
展长：    翼根弦长：    翼尖弦长：
后掠量：    相对厚度：    上反角：

按素材里的 makeWing 写，注意：
1. 翼型截面 8 点，上下弧不对称
2. 厚度沿展向递减到 45%
3. 左右用 clone + scale.z=-1 镜像
4. 建完截图看一眼轮廓对不对`,
  },

  {
    id: 'fuselage',
    cat: 'model',
    title: '机身：12 边形柱逐段变半径',
    blurb:
      '机头用 2.6 次方曲线收尖，中段保持半径，尾段收窄到 26%。' +
      '比圆柱 + 圆锥拼出来的自然。',
    tags: ['three.js', '飞机', '机身', '建模'],
    source: '珠海航展 deck（2026-12）',
    code: `function makeFuselage(opt){
  var len = opt.len, r = opt.r, color = opt.color, matOpt = opt.mat || {};
  var nose = opt.nose || 0.18, tail = opt.tail || 0.22;
  var seg = 16, pos = [];

  for (var i = 0; i <= seg; i++){
    var t = i / seg;
    var x = -len/2 + t*len;
    var rad;
    if (t < nose){
      // 机头：2.6 次方曲线，尖而不钝
      var u = t / nose;
      rad = r * Math.pow(Math.max(0, 1 - Math.pow(1-u, 2.6)), 0.62);
    } else if (t > 1 - tail){
      // 尾段：收窄到 26%
      var v = (t - (1-tail)) / tail;
      rad = r * (1 - 0.74 * Math.pow(v, 0.85));
    } else {
      rad = r;
    }
    var ring = [];
    for (var k = 0; k < 12; k++){
      var a = k / 12 * Math.PI * 2;
      // 稍微压扁（飞机截面横向更宽）
      ring.push(new THREE.Vector3(x, Math.sin(a)*rad*0.90, Math.cos(a)*rad));
    }
    pos.push(ring);
  }

  var verts = [];
  for (var s = 0; s < seg; s++){
    var a2 = pos[s], b2 = pos[s+1];
    for (var k4 = 0; k4 < 12; k4++){
      var n = (k4+1) % 12;
      verts.push(a2[k4], b2[k4], b2[n]);
      verts.push(a2[k4], b2[n], a2[n]);
    }
  }
  var geo = new THREE.BufferGeometry().setFromPoints(verts);
  geo.computeVertexNormals();
  var m = new THREE.Mesh(geo, mat(color, matOpt));
  m.castShadow = true;
  return m;
}`,
    notes: [
      '`nose` 和 `tail` 是长度占比，不是绝对值。战斗机 nose 0.28、tail 0.30；运输机 nose 0.20、tail 0.24。',
      '截面 12 边形，y 方向乘 0.90 压扁一点，机身看起来更宽。',
      '段数 16 够用，再多肉眼看不出区别。',
    ],
    pitfalls: [
      '机头曲线用 2.6 次方。改成 2.0 会显得钝，像被切平了。',
      '`Math.pow(1-u, 2.6)` 在 u=1 时是 0，要套 `Math.max(0, ...)` 防负数。',
    ],
    starter: `/3dppt 我要做机身/主体，用素材「机身：12 边形柱逐段变半径」。

【我要建的东西】
（飞机机身 / 导弹弹体 / 潜艇 / 火箭）

【参数】
长度：    半径：    机头占比：    尾段占比：
压扁系数：

按素材里的 makeFuselage 写，截面 12 边形，机头用 2.6 次方曲线收尖。`,
  },

  {
    id: 'runway-texture',
    cat: 'texture',
    title: '跑道贴图：沥青 + 板缝 + 轮胎橡胶痕',
    blurb:
      '干净的黑带子没人认得出是跑道。加上混凝土板缝和两端接地区的轮胎橡胶痕，' +
      '一眼就能看出来。',
    tags: ['canvas', '贴图', '跑道', '机场'],
    source: '珠海航展 deck（2026-12）',
    code: `var rwyTex = makeTex(4096, 128, function(g, w, h){
  // 1. 沥青底色
  g.fillStyle = '#393b3f';
  g.fillRect(0, 0, w, h);

  // 2. 混凝土板缝：横向每 40m 一道，纵向 3 道
  g.strokeStyle = 'rgba(16,17,19,.50)';
  g.lineWidth = 1.2;
  for (var sx = 0; sx <= w; sx += w/100){
    g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, h); g.stroke();
  }
  [0.25, 0.5, 0.75].forEach(function(f){
    g.beginPath(); g.moveTo(0, h*f); g.lineTo(w, h*f); g.stroke();
  });

  // 3. ★ 轮胎橡胶痕：两端接地区最黑，带纵向条纹
  [[540, 1120], [w-1120, w-540]].forEach(function(seg){
    var gr = g.createLinearGradient(seg[0], 0, seg[1], 0);
    gr.addColorStop(0,    'rgba(10,10,11,0)');
    gr.addColorStop(0.28, 'rgba(10,10,11,.48)');
    gr.addColorStop(0.60, 'rgba(10,10,11,.36)');
    gr.addColorStop(1,    'rgba(10,10,11,0)');
    g.fillStyle = gr;
    g.fillRect(seg[0], h*0.15, seg[1]-seg[0], h*0.70);
    g.fillStyle = 'rgba(10,10,11,.15)';
    for (var k = 0; k < 15; k++){
      g.fillRect(seg[0] + (seg[1]-seg[0])*0.14, h*0.19 + k*(h*0.044),
                 (seg[1]-seg[0])*0.62, 2);
    }
  });

  // 4. 白色标线
  g.fillStyle = 'rgba(252,252,250,.97)';
  for (var i = 0; i < 10; i++){          // 入口斑马线
    g.fillRect(52, 8+i*12, 130, 6);
    g.fillRect(w-182, 8+i*12, 130, 6);
  }
  g.font = 'bold 78px sans-serif';      // 跑道号
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(330, h/2); g.rotate(-Math.PI/2); g.fillText('05', 0, 0); g.restore();
  g.save(); g.translate(w-330, h/2); g.rotate(Math.PI/2); g.fillText('23', 0, 0); g.restore();
  for (var x = 500; x < w-500; x += 128) g.fillRect(x, h/2-3.5, 74, 7);  // 中心虚线
  g.fillRect(0, 5, w, 5); g.fillRect(0, h-10, w, 5);                     // 边线
  for (var k2 = 0; k2 < 3; k2++){        // 接地区 + 瞄准点
    var o2 = k2 * 166;
    g.fillRect(650+o2, 24, 92, 11);  g.fillRect(650+o2, h-35, 92, 11);
    g.fillRect(w-742-o2, 24, 92, 11); g.fillRect(w-742-o2, h-35, 92, 11);
  }
  g.fillRect(1130, 22, 96, 17); g.fillRect(1130, h-39, 96, 17);          // 瞄准点
  g.fillRect(w-1226, 22, 96, 17); g.fillRect(w-1226, h-39, 96, 17);
});

// ★ 贴图当 map 用（受光照和阴影），不要用 MeshBasicMaterial
var rwy = new THREE.Mesh(
  new THREE.BoxGeometry(40, 0.10, 0.9),
  new THREE.MeshStandardMaterial({ map: rwyTex, roughness: 0.93, metalness: 0 })
);`,
    notes: [
      '橡胶痕是「像不像跑道」的关键。位置在两端接地区，用横向渐变 + 15 条纵向细线。',
      '板缝用半透明深色，别用纯黑，否则太抢眼。',
      '贴图宽高比要匹配几何体：40:0.9 的跑道用 4096×128（约 32:1），拉伸后线条才均匀。',
      '★ 贴图当 `map` 用（`MeshStandardMaterial`），不要用 `MeshBasicMaterial` —— 后者不受光照和阴影，像发光贴纸。',
    ],
    pitfalls: [
      '跑道号要旋转 90°：`rotate(-Math.PI/2)` 让字头朝进场方向。',
      '贴图平面必须放在几何体顶面**之上**，否则被盒子本身挡住。' +
        '盒子中心 y + 高/2 之上 0.005 就够。',
    ],
    starter: `/3dppt 我要画跑道/道路贴图，用素材「跑道贴图：沥青 + 板缝 + 轮胎橡胶痕」。

【我要画的】
（跑道 / 滑行道 / 马路 / 停车场）

【尺寸】
长宽比：    贴图分辨率：

按素材里的做法：
1. 沥青底色 + 半透明板缝
2. 两端接地区加轮胎橡胶痕（渐变 + 纵向细线）
3. 白色标线（斑马线、中心虚线、边线）
4. 贴图当 map 用，不要用 MeshBasicMaterial`,
  },

  {
    id: 'building-detail',
    cat: 'model',
    title: '建筑：女儿墙 + 屋面 + 勒脚 + 开窗带',
    blurb:
      '光秃秃的盒子没人认得出是建筑。加屋面、女儿墙、勒脚和横向开窗带，' +
      '轮廓和层次立刻出来。',
    tags: ['three.js', '建筑', '展馆', '建模'],
    source: '珠海航展 deck（2026-12）',
    code: `// 一栋建筑 = 主体 + 屋面 + 女儿墙 + 勒脚 + 开窗带
var W = 1.62, D = 2.72, topY = 0.96;   // 宽、深、高

// 主体
addO('hall', box(W, topY, D, 0xc2c2bc, { roughness: 0.76 }),
     x, topY/2, z, 0x0a0a0a, 0.34);

// ★ 屋面：与主体**完全同宽**（窄 0.02 会露出白边）
add('hall', box(W, 0.045, D, 0x96968f, { roughness: 0.85 }),
    x, topY + 0.022, z);

// 女儿墙：只做前后长边（两侧与邻馆相邻，做了会有阴影缝）
add('hall', box(W - 0.04, 0.075, 0.045, 0x9e9e98, { roughness: 0.82 }),
    x, topY + 0.075, z - D/2 + 0.025);
add('hall', box(W - 0.04, 0.075, 0.045, 0x9e9e98, { roughness: 0.82 }),
    x, topY + 0.075, z + D/2 - 0.025);

// 勒脚：底部一圈深色
add('hall', box(W + 0.01, 0.075, D + 0.01, 0x8a8a84, { roughness: 0.85 }),
    x, 0.037, z);

// 横向开窗带（航展馆最明显的特征）
add('hall', box(W - 0.14, 0.155, 0.028, 0x8fa6bd, { roughness: 0.22, metalness: 0.45 }),
    x, 0.735, z - D/2 - 0.002);
add('hall', box(W - 0.14, 0.155, 0.028, 0x8fa6bd, { roughness: 0.22, metalness: 0.45 }),
    x, 0.735, z + D/2 + 0.002);

// 屋面设备：空调机组（颜色比屋面深一档）
add('hall', box(0.42, 0.085, 0.30, 0x8e8e88, { roughness: 0.82 }),
    x - 0.30, topY + 0.065, z + 0.78);`,
    notes: [
      '屋面颜色要比墙面深一档（墙面 0xc2c2bc / 屋面 0x96968f），才分得开。',
      '开窗带用带金属度的蓝色（0x8fa6bd，metalness 0.45），会反光，看起来像玻璃。',
      '勒脚比主体宽 0.01，是为了让底部有一道深色边。',
      '馆与馆之间留 0.10 的缝，比 0.14 更像连成一排。',
    ],
    pitfalls: [
      '★ 屋面盖板必须和主体**完全同宽**。我用了 `W - 0.02`，结果主体顶面露出一圈白边，' +
        '像盖了块板。',
      '女儿墙只在不与邻馆相邻的边上做。相邻的边做了会产生阴影缝，看起来像分开积木。',
      '屋顶编号平面不能横跨多栋 —— 一整块 11.9 宽的平面放在 y=1.005，' +
        '而馆顶只有 1.0，会从馆顶穿出去（这就是「穿模」的真相）。每栋用自己的小平面。',
    ],
    starter: `/3dppt 我要建建筑群，用素材「建筑：女儿墙 + 屋面 + 勒脚 + 开窗带」。

【我要建的】
（展馆 / 厂房 / 航站楼 / 住宅楼）

【参数】
单体宽深高：    数量：    间距：
墙面颜色：    屋面颜色：

按素材里的做法，每栋要有：主体、屋面（与主体同宽）、女儿墙、勒脚、横向开窗带。
★ 屋面必须和主体完全同宽，否则会露白边。`,
  },

  {
    id: 'merge-by-material',
    cat: 'interaction',
    title: '性能：按材质分组合并几何',
    blurb:
      '591 个 mesh 就是 634 次 draw call，在集显或高分屏上会卡。' +
      '按材质分组合并后降到 70 次，画面不变。',
    tags: ['three.js', '性能', '优化', 'draw call'],
    source: '珠海航展 deck（2026-12）',
    code: `function mergeModuleGeometries(){
  // ★ 不能用 has3D 判断 —— init() 里它在 merge 之后才置 true
  if (!scene || !modGroups) return;
  var totalBefore = 0, totalAfter = 0;

  MODULES.forEach(function(m){
    var g = modGroups[m.id];
    if (!g) return;

    scene.updateMatrixWorld(true);   // ★ 必须先更新整棵树
    g.updateMatrixWorld(true);
    var inv = new THREE.Matrix4().copy(g.matrixWorld).invert();

    var groups = {};
    var keepAsIs = [];   // ★ 带贴图的原样保留

    g.traverse(function(o){
      if (!o.isMesh) return;
      totalBefore++;
      if (o.userData.isOutline) return;
      var mm = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!mm || !mm.color) return;

      // ★ 带贴图的**不合并，但必须保留**
      //   BoxGeometry 的 UV 是每面 0..1，多个带贴图的盒子合一起 UV 全错乱
      if (mm.map){ keepAsIs.push(o); return; }

      // 签名：颜色 + 粗糙度 + 金属度 + 透明 + 贴图 uuid + 材质类型
      var sig = mm.color.getHexString() + '|' +
                (mm.roughness !== undefined ? mm.roughness.toFixed(2) : '0.85') + '|' +
                (mm.metalness !== undefined ? mm.metalness.toFixed(2) : '0.00') + '|' +
                (mm.transparent ? 't' + (mm.opacity||1).toFixed(2) : 'o') + '|' +
                (mm.map ? mm.map.uuid : 'nomap') + '|' +
                (mm.isMeshBasicMaterial ? 'basic' : 'std');
      if (!groups[sig]) groups[sig] = { geos: [], mat: mm.clone() };

      var geo = o.geometry.clone();
      geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      var keep = new THREE.BufferGeometry();
      keep.setAttribute('position', geo.attributes.position);
      if (geo.attributes.normal) keep.setAttribute('normal', geo.attributes.normal);
      else keep.computeVertexNormals();
      if (geo.index) keep.setIndex(geo.index);
      else {
        var n = keep.attributes.position.count, idx = new Uint32Array(n);
        for (var i=0;i<n;i++) idx[i]=i;
        keep.setIndex(new THREE.BufferAttribute(idx, 1));
      }
      if (!keep.attributes.uv){
        keep.setAttribute('uv',
          new THREE.BufferAttribute(new Float32Array(keep.attributes.position.count*2), 2));
      }
      groups[sig].geos.push(keep);
    });

    // 先把要保留的摘出来（clone 几何避免被清空影响）
    var preserved = keepAsIs.map(function(o){
      var c = new THREE.Mesh(o.geometry.clone(), o.material);
      c.position.copy(o.position); c.quaternion.copy(o.quaternion); c.scale.copy(o.scale);
      c.castShadow = true; c.receiveShadow = true; c.userData.mod = m.id;
      return c;
    });

    while (g.children.length) g.remove(g.children[0]);

    var newMeshes = [];
    preserved.forEach(function(c){ g.add(c); newMeshes.push(c); });

    Object.keys(groups).forEach(function(sig){
      var grp = groups[sig];
      if (!grp.geos.length) return;
      var merged = null;
      try {
        merged = grp.geos.length === 1 ? grp.geos[0]
               : THREE.BufferGeometryUtils.mergeBufferGeometries(grp.geos, false);
      } catch(e) { merged = null; }
      if (!merged){
        // 合并失败就逐个加回去，保证不丢东西
        grp.geos.forEach(function(gg){
          var mm2 = new THREE.Mesh(gg, grp.mat);
          mm2.castShadow = true; mm2.receiveShadow = true; mm2.userData.mod = m.id;
          g.add(mm2); newMeshes.push(mm2);
        });
        return;
      }
      var mesh = new THREE.Mesh(merged, grp.mat);
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.mod = m.id;
      g.add(mesh); newMeshes.push(mesh);
    });

    modMeshes[m.id] = newMeshes;
    totalAfter += newMeshes.length;
  });

  console.log('[merge] mesh ' + totalBefore + ' → ' + totalAfter);
  if (renderer) renderer.shadowMap.needsUpdate = true;
}`,
    notes: [
      '实测：591 mesh → 69 mesh，draw call 634 → 72，三角形数完全不变（30078）。',
      '★ 关键是**按材质分组**，不是全部合成一个。第一版全合成后模型变成灰色剪影 —— 性能是快了，画面毁了。',
      '签名要带 `map.uuid`。跑道道面和停止道都是「带 map 的标准材质」，只写 `map` 会误合成一个。',
      '带贴图的 mesh 数量很少（跑道 3 个 + 展馆编号 7 个），不合并也不影响性能。',
    ],
    pitfalls: [
      '★ 写 `if (mm.map) return;` 会让带贴图的模型**全部消失** —— 那个 return 在收集阶段，' +
        '几何没进任何分组，重建 Group 时被清空。必须进 `keepAsIs` 再加回去。',
      '★ 不能用 `if (!has3D) return;` —— `init()` 里 `has3D = true` 是在 merge **之后**赋值的，' +
        '一个都合并不了。改成判断 `scene && modGroups`。',
      '刚 `buildScene()` 完还没渲染过，`matrixWorld` 全是单位矩阵。' +
        '必须先 `scene.updateMatrixWorld(true)` 再算相对变换。',
      '合并前要把每个几何的 `uv` 补上（没有就补全零），否则 `mergeBufferGeometries` 返回 null。',
    ],
    starter: `/3dppt 我的 Three.js 场景很卡，用素材「性能：按材质分组合并几何」优化。

【现状】
mesh 数量：    draw call：    帧率：

按素材里的 mergeModuleGeometries 改：
1. 按材质签名分组（颜色+粗糙度+金属度+透明+贴图uuid+材质类型）
2. 带贴图的**不合并但必须保留**（进 keepAsIs 数组）
3. 合并前先 scene.updateMatrixWorld(true)
4. 不要用 has3D 判断是否执行

改完量一下 draw call 降了多少。`,
  },

  {
    id: 'camera-fit',
    cat: 'interaction',
    title: '相机取景：按包围盒真实投影算距离',
    blurb:
      '不能用包围球（扁平模块会被推太远）。按包围盒 8 个角在相机右/上轴的投影反推。' +
      '面板占半屏时要传可用宽度占比。',
    tags: ['three.js', '相机', '取景', '包围盒'],
    source: 'deck-craft（2026-12）',
    code: `function fitDistance(center, size, dir, fovDeg, margin, usableW){
  var mg = margin === undefined ? 1.0 : margin;
  var fov = (fovDeg || camera.fov) * Math.PI / 180;
  // ★ usableW：可用画宽占比。面板占右半屏时传 0.5
  var aspect = (innerWidth * (usableW === undefined ? 1 : usableW)) / innerHeight;

  var right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0,1,0)).normalize();
  var up = new THREE.Vector3().crossVectors(right, dir).normalize();

  var hw = size.x/2, hh = size.y/2, hd = size.z/2;
  var pts = [[-hw,-hh,-hd],[hw,-hh,-hd],[-hw,hh,-hd],[hw,hh,-hd],
             [-hw,-hh, hd],[hw,-hh, hd],[-hw,hh, hd],[hw,hh, hd]];
  var w = 0, h = 0;
  pts.forEach(function(p){
    var v = new THREE.Vector3(p[0], p[1], p[2]);
    w = Math.max(w, Math.abs(v.dot(right)) * 2);
    h = Math.max(h, Math.abs(v.dot(up)) * 2);
  });

  var distH = (w/2) / Math.tan(fov * aspect / 2);
  var distV = (h/2) / Math.tan(fov / 2);
  return Math.max(distH, distV) * mg + 1.5;
}

// 线状模块（长宽比 > 6）改成「沿长轴看」：相机放在一端上方，看向另一端
var longest = Math.max(b.size.x, b.size.z);
var shortest = Math.max(0.01, Math.min(b.size.x, b.size.z));
if (longest / shortest > 6){
  var d = longest / 2 * 1.18;
  var pos = new THREE.Vector3(b.center.x + d, d*0.62, b.center.z + d*0.44);
  var tgt = b.center.clone();
  tgt.x -= longest * 0.16;   // 看向 1/3 处，画面有纵深
  flyTo(pos, tgt, 1.6);
}`,
    notes: [
      '包围球半径对扁平模块（22×1.6×1.6 的电源轨、40×0.1×0.9 的跑道）会严重高估，' +
        '算出来模块只占画面 4.7%。',
      '面板占右半屏时 `usableW` 传 0.52，不传的话镜头按全宽算，模块被面板切掉一半。',
      'margin 0.8-1.1 之间调。越小越满，但可能贴边。',
      '线状模块（长宽比 > 6）俯视只能看到一条细线，改成沿长轴看才有纵深。',
    ],
    pitfalls: [
      '跑道是 40:0.9 ≈ 44:1，无论怎么调距离，俯视都只能是一条细线。' +
        '这是几何约束，不是 bug —— 必须换视角。',
      '扁平模块按包围盒算出来的距离是「刚好装满」，但装满后上下全是空白，' +
        '反而显得小。收紧到 0.7 倍更饱满。',
    ],
    starter: `/3dppt 我的 Three.js 取景不对，用素材「相机取景：按包围盒真实投影算距离」。

【问题】
（模块太小 / 被面板切掉 / 只看到一条线 / 上下大片空白）

【场景】
模块尺寸：    面板占屏比例：    视角：

按素材里的 fitDistance 改，注意：
1. 用包围盒 8 角投影，不用包围球
2. 面板占半屏时传 usableW = 0.5
3. 长宽比 > 6 的改成沿长轴看`,
  },

  {
    id: 'overexposure',
    cat: 'pitfall',
    title: '白底场景过曝：中灰被照成纯白',
    blurb:
      '材质是中灰 #c9c9c3，渲染出来 94% 是纯白。根因是总光强 1.49，' +
      '中灰 × 1.49 直接被削到 1.0。',
    tags: ['three.js', '灯光', '过曝', '白底'],
    source: '珠海航展 deck（2026-12）',
    code: `// ✗ 错：总光强 1.49，中灰被削成纯白
scene.add(new THREE.HemisphereLight(0xffffff, 0xdcdcd6, 0.55));
var key = new THREE.DirectionalLight(0xffffff, 0.68);
var fill = new THREE.DirectionalLight(0xdfe8ff, 0.26);
// 0.55 + 0.68 + 0.26 = 1.49 > 1.0

// ✓ 对：总光强 < 1.0，材质本色能透出来
scene.add(new THREE.HemisphereLight(0xffffff, 0xdcdcd6, 0.42));
var key = new THREE.DirectionalLight(0xffffff, 0.40);
var fill = new THREE.DirectionalLight(0xdfe8ff, 0.12);
// 0.42 + 0.40 + 0.12 = 0.94

// 环境贴图也要压低（它也贡献亮度）
mk(160,160,0xffffff,0.55,[0,50,0],[Math.PI/2,0,0]);   // 顶棚
mk(100,50,0xffffff,0.85,[60,16,40],[0,-Math.PI/3,0]); // 右前主灯
mk(90,44,0xdfe8ff,0.70,[-60,16,-30],[0,Math.PI/3,0]); // 左后冷光

// 实测：纯白 94.3% → 73.5%，中间调 0% → 26%`,
    notes: [
      '颜色 × 光照强度 > 1.0 会被截断到 1.0，中灰就变纯白了。',
      '白底场景必须让总光强 < 1.0，材质本色才透得出来。',
      '环境贴图（PMREM）也算亮度来源，要一起压。',
      '检查方法：渲染一帧读像素，统计纯白占比。94% 就是过曝。',
    ],
    pitfalls: [
      '我先怀疑材质，改了配色常量没用；又怀疑硬编码颜色，也不是。' +
        '**真正的原因是灯光过曝** —— 量像素分布才发现的。',
      '深色背景不会暴露这个问题（深色本来就被压暗），只有白底会。',
    ],
    starter: `/3dppt 我的 Three.js 场景在白底上全是白的，用素材「白底场景过曝」排查。

【现象】
（建筑/模型全是白的，看不出轮廓 / 颜色和代码里写的不一样）

按素材里的做法：
1. 渲染一帧读像素，统计纯白占比（> 90% 就是过曝）
2. 把总光强压到 1.0 以下（半球 + 主光 + 补光 + 环境贴图）
3. 复测纯白占比，应该降到 75% 左右`,
  },

  {
    id: 'has3d-early-return',
    cat: 'pitfall',
    title: 'has3D 早退陷阱：整个功能被拦掉',
    blurb:
      '函数第一行写 `if(!has3D) return;`，3D 一挂连面板、图片、文字全没了。' +
      '降级后用户看到一片空白。',
    tags: ['three.js', '降级', 'WebGL', 'bug'],
    source: '珠海航展 deck（2026-12）',
    code: `// ✗ 错：3D 只是表现层，挂了不该影响内容
function selectModule(id){
  if (!has3D) return;        // ← 面板、图片、文字全被拦掉
  selected = id;
  setDim(id);
  // ... 填面板内容
}

// ✓ 对：3D 部分单独用 has3D 拦，内容照常
function selectModule(id){
  selected = id;             // ← 内容不受影响
  if (has3D){
    setDim(id);
    applyViewOffset(true);
  }
  var b = has3D ? modBounds(id) : null;
  if (b) flyTo(...);         // 只有相机飞行需要 3D
  // ... 填面板内容（不依赖 3D）
}

// ★ 还有个陷阱：init() 里的顺序
function init(){
  try {
    buildScene();
    mergeModuleGeometries();  // ← 这里 has3D 还是 false！
    // ...
    has3D = true;             // ← 太晚了
  } catch(err) { has3D = false; }
}

// 所以 merge 里不能用 has3D 判断
function mergeModuleGeometries(){
  if (!scene || !modGroups) return;   // ✓ 用 scene 判断
}`,
    notes: [
      '这个坑在同一个项目里踩了**三次**（selectModule、merge、init 顺序）。',
      '核心交互和重资源必须解耦。3D 是表现层，内容是核心。',
      '降级模式要真的能用：模拟 WebGL 不可用（打掉 `canvas.getContext`）后测一遍。',
      '降级后应该有个纯图文界面：左侧模块清单，右侧图文内容。',
    ],
    pitfalls: [
      '我以为「有提示条就够了」，结果实测发现 `panelOpen: false`、`panelText: 0` —— ' +
        '**一个字都看不到**。差点把这个问题发给同学。',
      '模拟降级要**在页面加载前**打掉 `getContext`，不是加载后。' +
        '加载后打掉只能测到 `buildScene` 抛异常，测不到真实的降级路径。',
    ],
    starter: `/3dppt 我的 Three.js 页面在 WebGL 不可用时白屏，用素材「has3D 早退陷阱」排查。

【现象】
（提示说已降级，但什么都看不到 / 面板打不开）

按素材里的做法：
1. 找所有 \`if(!has3D) return;\`，判断它拦掉的是不是核心内容
2. 把 3D 操作单独用 has3D 包围，内容照常执行
3. 检查 init() 里 has3D = true 的位置，不要有函数在它之前依赖它
4. 在页面加载前打掉 canvas.getContext('webgl')，实测降级后能不能看`,
  },

  {
    id: 'panel-width',
    cat: 'layout',
    title: '讲解面板：50vw 宽度与取景联动',
    blurb:
      '面板宽度改了，3D 取景的可用宽度也要跟着改，否则模型被面板切掉一半。',
    tags: ['布局', '面板', 'CSS', '取景'],
    source: '珠海航展 deck（2026-12）',
    code: `/* CSS：面板宽度 */
:root { --panel-w: min(50vw, 900px); }   /* 46vw→50vw，上限 660→900 */
#panel {
  position: fixed; top: 0; right: 0; bottom: 0;
  width: var(--panel-w);
  transform: translateX(100%);
  transition: transform .55s cubic-bezier(.2,0,.3,1);
}
#panel.open { transform: translateX(0); }

// JS：取景时把面板宽度算进去
function applyViewOffset(on){
  var panel = document.getElementById('panel');
  var pw = 0;
  if (on && innerWidth > 980){
    pw = panel.getBoundingClientRect().width || 0;
  }
  if (pw > 0){
    // 画面整体左移半个面板宽，模型在剩余空间里居中
    camera.setViewOffset(innerWidth, innerHeight, pw/2, NAV_H*0.62, innerWidth, innerHeight);
  } else {
    camera.setViewOffset(innerWidth, innerHeight, 0, NAV_H*0.62, innerWidth, innerHeight);
  }
  camera.updateProjectionMatrix();
}

// ★ 取景时同步改 usableW（面板占 50% → 0.48，留点缝）
var dist = fitDistance(b.center, b.size, VIEW_DIR, camera.fov, 1.02, 0.48);

// ★ 底部导航条会压住画面，用 offsetY 把内容上移
var NAV_H = 96;`,
    notes: [
      '面板从 46vw 改到 50vw，取景的 `usableW` 要从 0.52 改成 0.48，否则模型被面板压住。',
      '`setViewOffset` 的 offsetX 是「视窗右移」，等于画面内容左移。offsetY 同理。',
      '底部导航条约 96px 高，用 offsetY 把内容上移约 60px，视觉上才居中。',
    ],
    pitfalls: [
      '改了 CSS 后面板宽度不变 —— 浏览器缓存。Playwright 要先 `Network.clearBrowserCache` 再 reload。',
      '只改 CSS 不改取景参数，模型会被面板切掉一半，看起来像「3D 区域太小」。',
    ],
    starter: `/3dppt 我要调整讲解面板的宽度，用素材「讲解面板：50vw 宽度与取景联动」。

【需求】
面板宽度：    3D 区域占比：

按素材里的做法：
1. CSS 改 --panel-w
2. JS 里 applyViewOffset 同步算面板宽度
3. 取景的 usableW 跟着改（面板 50% → 0.48）
4. 底部导航条用 offsetY 上移`,
  },

  {
    id: 'toplevel-view',
    cat: 'interaction',
    title: '平面布局场景：用接近俯视的角度',
    blurb:
      '机场是平面布局，不是立体堆叠。45° 斜视会把跑道压成对角线、' +
      '把停机坪拉成平行四边形。',
    tags: ['three.js', '相机', '视角', '机场'],
    source: '珠海航展 deck（2026-12）',
    code: `// ★ 平面布局型场景统一用接近俯视的角度
//    dir 的 y 分量越大越接近正上方。0.98 → 约 70° 俯角
var VIEW_DIR = new THREE.Vector3(0.16, 0.98, 0.34).normalize();

// 45° 斜视（适合立体堆叠，比如电路板）
var VIEW_DIR_45 = new THREE.Vector3(0.34, 0.72, 1).normalize();

// 初始机位也用俯视
camera.position.set(6, 58, 26);
controls.target.set(0, 0, -1);

// 允许更陡的俯角
controls.minPolarAngle = 0.08;
controls.maxPolarAngle = Math.PI/2 - 0.02;`,
    notes: [
      '判断依据：场景是「平面铺开」还是「立体堆叠」。',
      '平面铺开（机场、地图、电路板背面、平面图）→ 俯视 65-72°，像看地图。',
      '立体堆叠（建筑群、设备装配）→ 斜视 40-50°，能看到高度关系。',
      '俯视仍保留一点角度，是为了建筑有厚度、物体有影子。',
    ],
    pitfalls: [
      '40×0.9 的跑道用 45° 斜视，会被压成一条对角线细线。' +
        '27×9 的停机坪会被拉成平行四边形，看起来很怪。',
      '这个错误我在同一个项目里犯了两轮 —— 第一版和第二版都是斜视，' +
        '直到看图才发现不对。',
    ],
    starter: `/3dppt 我的 Three.js 场景看起来被压扁了，用素材「平面布局场景：用接近俯视的角度」。

【场景类型】
（机场 / 地图 / 平面图 / 电路板 / 建筑群 / 设备装配）

【现象】
（跑道变成一条斜线 / 物体被拉成平行四边形 / 看不出布局）

按素材里的做法判断：平面铺开用 VIEW_DIR（俯视 70°），立体堆叠用 VIEW_DIR_45。`,
  },
]

// 后续新增的素材单独放 assets-extra.js，避免改动老条目、方便继续追加。
export const BUILTIN = [...BASE_BUILTIN, ...EXTRA_ASSETS, ...EXTRA2_ASSETS, ...EXTRA3_ASSETS]

/* ============================================================================
   用户素材（数据目录）
   ==========================================================================*/
export function readUserAssets() {
  try {
    const data = JSON.parse(readFileSync(assetsFile(), 'utf8'))
    return Array.isArray(data.assets) ? data.assets : []
  } catch {
    return []
  }
}

function writeUserAssets(assets) {
  mkdirSync(dataDir(), { recursive: true })
  const tmp = assetsFile() + '.' + process.pid
  writeFileSync(tmp, JSON.stringify({ assets }, null, 2) + '\n')
  renameSync(tmp, assetsFile())
}

const str = (v, max = 400) => String(v ?? '').slice(0, max)
const arr = (v, max = 40, itemMax = 600) =>
  (Array.isArray(v) ? v : []).slice(0, max).map((x) => str(x, itemMax)).filter(Boolean)

export function addAsset(input = {}) {
  const title = str(input.title, 120).trim()
  if (!title) throw new Error('素材要有标题')

  const cat = CATEGORIES.some((c) => c.id === input.cat) ? input.cat : 'model'
  const assets = readUserAssets()

  // 同标题同分类：更新，不新增
  const old = assets.find((a) => a.title === title && a.cat === cat)

  const asset = {
    id: old?.id || 'u-' + randomUUID().slice(0, 8),
    cat,
    title,
    blurb: str(input.blurb, 400),
    tags: arr(input.tags, 12, 40),
    source: str(input.source, 120) || '用户登记',
    code: str(input.code, 20000),
    notes: arr(input.notes, 20, 800),
    pitfalls: arr(input.pitfalls, 20, 800),
    starter: str(input.starter, 4000),
    builtin: false,
    createdAt: old?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  writeUserAssets([asset, ...assets.filter((a) => a !== old)])
  return asset
}

export function removeAsset(id) {
  const assets = readUserAssets()
  const next = assets.filter((a) => a.id !== id)
  if (next.length === assets.length) return false
  writeUserAssets(next)
  return true
}

/* 合并：内置在前，用户素材在后 */
export const listAssets = () => [
  ...BUILTIN.map((a) => ({ ...a, builtin: true })),
  ...readUserAssets(),
]
