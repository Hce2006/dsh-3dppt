/* ============================================================================
   3D 演示页锻造 · 素材预览元信息
   - 键：内置素材 id
   - 缩略图：gallery/thumbs/<id>.jpg
   - 交互预览：/3dppt/preview.html?id=<id>
   app.js 与 preview.html 共用这份说明（预览页顶部的说明卡）。
   ========================================================================== */
window.DECK_FORGE_PREVIEW_META = {
  'wing-section': {
    caption: '按 J-35 参考外形：8 点翼型截面沿展向 8 段缩放，前缘后掠、后缘接近平直、翼尖切平；左右镜像。',
    hint: '拖动旋转 · 滚轮缩放 · 切换只看翼面',
  },
  fuselage: {
    caption: '按 J-35 参考外形：12 边形截面沿机身逐段变半径，带 chine 棱线；机头收尖、中段最宽、尾部收窄。',
    hint: '拖动旋转 · 切换全机 / 截面环',
  },
  'building-detail': {
    caption: '主体 + 屋面 + 女儿墙 + 勒脚 + 开窗带，一栋展馆的轮廓和层次立刻出来。',
    hint: '拖动旋转 · 开关细节对比',
  },
  turbofan: {
    caption: 'Lathe 轮廓绕轴转成机匣与燃烧室；8 点翼型叶片扭转后实例化，224 片只有几份几何。',
    hint: '拖动旋转 · 拉滑杆拆解',
  },
  'blender-headless': {
    caption: 'Blender 4.3 无界面 bpy：EEVEE 渲总装 / 拆解，同时导出 GLB。269 个 mesh、13,216 个唯一三角面。',
    hint: '切换总装 / 拆解',
  },
  'runway-texture': {
    caption: '4096×128 画布：沥青底 + 半透明板缝 + 两端轮胎橡胶痕 + 白色标线。',
    hint: '拖动旋转 · 滚轮放大看标线',
  },
  'merge-by-material': {
    caption: '同一个画面：288 个 mesh 按材质分组后只剩 4 个，三角形一个不少。',
    hint: '拖动旋转 · 切换合并前后',
  },
  'camera-fit': {
    caption: '同一根 22×1.6×1.6 的电源轨：包围球取景会推得太远，包围盒 8 角投影才刚好。',
    hint: '切换取景算法看模型大小',
  },
  overexposure: {
    caption: '左边灯光超量（再加环境光），中灰 #c9c9c3 被照成纯白；右边压回 0.94，材质本色透得出来。',
    hint: '左右对照看明暗',
  },
  'has3d-early-return': {
    caption: '模拟 WebGL 挂掉：左边在函数开头 return，面板整个空白；右边把 3D 单独判断，内容照常。',
    hint: '点两边模块看差异',
  },
  'panel-width': {
    caption: '面板改到 50vw，取景的可用宽度也必须跟着改成 0.48，否则模型被面板压住。',
    hint: '拉面板宽度 · 切换取景联动',
  },
  'toplevel-view': {
    caption: '同一个机场平面：70° 俯视像地图；45° 斜视会把跑道压成对角线。',
    hint: '切换俯视 / 斜视',
  },
  'explode-slider': {
    caption: '五个模块各挂一个 Group，改 position.y 就能拆解；机匣和轴在拆开时隐藏。',
    hint: '拉滑杆拆解 · 拖动旋转',
  },
  'blender-axis-y-up': {
    caption: 'Blender 轴向直接照抄，发动机会立起来；整组 root.rotation.x = -π/2 才躺下。',
    hint: '左右对照两种朝向',
  },
  'inline-svg-diagram': {
    caption: '纯内联 SVG：描线生长动画 + 脉冲点，不引任何库，缩放不糊。',
    hint: '点「重播」再看一次',
  },
  'deck-shell-hot-topic': {
    caption: '封面 → 结论先行 → 因果 → 局限 → 收束：五页装下一条热点选题。',
    hint: '← → 翻页',
  },
  'deck-preview-modal': {
    caption: '同源 iframe 浮层：标题栏、ESC、点背景都能关，还留「在新窗口打开」兜底。',
    hint: '点「预览」打开浮层',
  },
  'hot-topic-fact-guard': {
    caption: '只写来源里出现过的数和口径；报道没给的量，单独交代、不补。',
    hint: '对照左右两页',
  },
  'share-authorship-strip': {
    caption: '几笔 SVG 画地形 / 海 / 林，透明度压到 8–15%：有在地感，又不抢字。',
    hint: '悬停卡片看纹理',
  },
  'terrain-stepped': {
    caption: '0..1 高程场按 16 阶量化成台地，叠一层浅水；等高线在连续场上用 marching squares 找。水面略高于 0，岸线和 z-fighting 一起解决。',
    hint: '拖动旋转 · 调层数 · 开关等高线 · 切分阶 / 光滑',
  },
  'section-clip': {
    caption: '一张 Plane 法线 (-1,0,0)：保留 x ≤ cut 的一半。局部裁剪只挂在发动机材质上，地面和阴影都不切。',
    hint: '拉滑杆切 · 开关剖切 · 拖动看内部',
  },
  'callout-labels': {
    caption: '五个锚点是模型局部坐标，每帧 localToWorld → project(camera) 投到屏幕；HTML 标签 + SVG 引线跟着相机走。',
    hint: '拖动旋转 · 标注跟手 · 开关标注',
  },
  'procedural-materials': {
    caption: '512² Canvas 噪声：大理石细脉 / 车削木年轮 / 横向拉丝金属；u 只用 cos/sin 采样，球面背面没有竖缝。',
    hint: '拖动旋转 · 点材质按钮拉近看',
  },
}
