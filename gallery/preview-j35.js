/* ============================================================================
   J-35 参考模型（从独立建模实验室 E:\工作站4\j35-lab\j35.js 同步）
   参考素材图：舰影观察 J-35 多视角图（用于比例/轮廓参考，不是精确复刻）
   坐标：+x 机尾方向，-x 机头方向；+y 向上；+z 右侧。
   单位：机身总长约 11.4（-6.0 → +5.4），不含喷口；翼展约 8.9。
   ========================================================================== */
(function () {
  'use strict'
  var T = window.THREE

  var PALETTE = {
    body: 0x74807a,       // 海军灰绿
    bodyDark: 0x66726c,
    bodyLight: 0x808c85,
    dark: 0x2f3436,
    glass: 0x2b3937,
    frame: 0x39413d,
    nozzle: 0x2c3032,
    nozzleInner: 0x0d0f10,
    accent: 0x58c9c2,
    marking: 0xc6ccc4,
  }

  function mat(color, opt) {
    return new T.MeshStandardMaterial(
      Object.assign({ color: color, roughness: 0.6, metalness: 0.25, flatShading: true }, opt || {}),
    )
  }

  function makeMaterials() {
    return {
      body: mat(PALETTE.body, { roughness: 0.58, metalness: 0.30 }),
      bodyDark: mat(PALETTE.bodyDark, { roughness: 0.62, metalness: 0.28 }),
      bodyLight: mat(PALETTE.bodyLight, { roughness: 0.55, metalness: 0.32 }),
      dark: mat(PALETTE.dark, { roughness: 0.5, metalness: 0.45 }),
      frame: mat(PALETTE.frame, { roughness: 0.55, metalness: 0.4 }),
      nozzle: mat(PALETTE.nozzle, { roughness: 0.4, metalness: 0.7 }),
      nozzleInner: mat(PALETTE.nozzleInner, { roughness: 0.85, metalness: 0.2, flatShading: false }),
      accent: new T.MeshStandardMaterial({
        color: PALETTE.accent, emissive: PALETTE.accent, emissiveIntensity: 0.55,
        roughness: 0.45, metalness: 0.1,
      }),
      glass: new T.MeshStandardMaterial({
        color: PALETTE.glass, roughness: 0.12, metalness: 0.55, flatShading: false,
      }),
    }
  }

  /* --------------------------------------------------------------------------
     通用：放样（一圈圈截面连成面）
     rings: [[Vector3 x n], ...]，每个环 n 个点
     -------------------------------------------------------------------------- */
  function loftGeometry(rings, opts) {
    opts = opts || {}
    var n = rings[0].length
    var pos = []
    var idx = []
    for (var i = 0; i < rings.length; i++) {
      for (var k = 0; k < n; k++) {
        var p = rings[i][k]
        pos.push(p.x, p.y, p.z)
      }
    }
    for (var s = 0; s < rings.length - 1; s++) {
      for (var k2 = 0; k2 < n; k2++) {
        var k3 = (k2 + 1) % n
        var a = s * n + k2, b = s * n + k3, c = (s + 1) * n + k3, d = (s + 1) * n + k2
        idx.push(a, b, c, a, c, d)
      }
    }
    function cap(ring, reverse) {
      var cx = 0, cy = 0, cz = 0
      ring.forEach(function (p) { cx += p.x; cy += p.y; cz += p.z })
      cx /= ring.length; cy /= ring.length; cz /= ring.length
      var ci = pos.length / 3
      pos.push(cx, cy, cz)
      var base = (reverse ? (rings.length - 1) * n : 0)
      if (reverse) base = (rings.length - 1) * n
      for (var k = 0; k < n; k++) {
        var kk = (k + 1) % n
        if (reverse) idx.push(ci, base + k, base + kk)
        else idx.push(ci, base + kk, base + k)
      }
    }
    if (opts.capStart) cap(rings[0], false)
    if (opts.capEnd) cap(rings[rings.length - 1], true)
    var geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return geo
  }

  function makeLoftMesh(rings, material, opts) {
    var m = new T.Mesh(loftGeometry(rings, opts), material)
    m.castShadow = true
    m.receiveShadow = true
    return m
  }

  /* --------------------------------------------------------------------------
     机翼 / 尾翼：8 点翼型截面 + 沿展向分段
     与原素材 makeWing 同一思路；截面略改尖，适合超音速薄翼。
     -------------------------------------------------------------------------- */
  function makeWing(opt) {
    var span = opt.span
    var rootChord = opt.rootChord
    var tipChord = opt.tipChord
    var sweep = opt.sweep
    var thick = opt.thick
    var dihedral = opt.dihedral || 0
    var seg = opt.seg || 6
    var g = new T.Group()
    var pos = []
    var frac = opt.frac || 0.55

    for (var i = 0; i <= seg; i++) {
      var t = i / seg
      var z = t * span
      var chord = rootChord + (tipChord - rootChord) * t
      var lead = sweep * t
      var thr = chord * thick * (1 - frac * t)
      var y = Math.tan(dihedral) * z
      var x0 = lead - chord / 2
      var x1 = lead + chord / 2
      var pts = [
        [x1, 0],
        [x1 - chord * 0.16, thr * 0.55],
        [x1 - chord * 0.52, thr * 1.0],
        [x0 + chord * 0.14, thr * 0.36],
        [x0, 0],
        [x0 + chord * 0.14, -thr * 0.32],
        [x1 - chord * 0.52, -thr * 0.58],
        [x1 - chord * 0.16, -thr * 0.46],
      ]
      pos.push(pts.map(function (p) { return new T.Vector3(p[0], p[1] + y, z) }))
    }

    var verts = []
    for (var s = 0; s < seg; s++) {
      var a = pos[s], b = pos[s + 1]
      for (var k = 0; k < 8; k++) {
        var k2 = (k + 1) % 8
        verts.push(a[k], b[k], b[k2])
        verts.push(a[k], b[k2], a[k2])
      }
    }
    // 翼尖封口
    var tip = pos[seg], tc = new T.Vector3()
    tip.forEach(function (v) { tc.add(v) })
    tc.multiplyScalar(1 / 8)
    for (var k3 = 0; k3 < 8; k3++) verts.push(tip[k3], tc, tip[(k3 + 1) % 8])

    var geo = new T.BufferGeometry().setFromPoints(verts)
    geo.computeVertexNormals()
    var material = opt.material || mat(opt.color, { roughness: 0.55, metalness: 0.3, side: T.DoubleSide })
    var m = new T.Mesh(geo, material)
    m.castShadow = true
    m.receiveShadow = true
    g.add(m)
    return g
  }

  /* --------------------------------------------------------------------------
     机身：12 边形截面，沿 x 逐段变半径
     截面带 chine（菱形折线），顶部 5 点、底部 5 点，左右对称 —— 隐身机身的棱线。
     -------------------------------------------------------------------------- */
  function fuselageProfile(t) {
    var w, hT, hB
    if (t < 0.50) {
      var u = t / 0.50
      var s = Math.sin((u * Math.PI) / 2)
      w = 1.02 * Math.pow(s, 1.35)
      hT = 0.60 * Math.pow(s, 1.25)
      hB = 0.52 * Math.pow(s, 1.15)
    } else {
      var v = (t - 0.50) / 0.50
      w = 1.02 - 0.32 * Math.pow(v, 1.3)
      hT = 0.60 - 0.30 * Math.pow(v, 1.4)
      hB = 0.52 + 0.02 * Math.sin(v * Math.PI * 0.9) - 0.14 * Math.pow(v, 1.8)
    }
    return { w: w, hT: hT, hB: hB }
  }

  function fuselageRing(x, w, hT, hB) {
    var cy = 0.0
    return [
      new T.Vector3(x, hT, 0),
      new T.Vector3(x, hT * 0.94, 0.38 * w),
      new T.Vector3(x, hT * 0.64, 0.78 * w),
      new T.Vector3(x, cy, w),
      new T.Vector3(x, -hB * 0.54, 0.70 * w),
      new T.Vector3(x, -hB * 0.9, 0.32 * w),
      new T.Vector3(x, -hB, 0),
      new T.Vector3(x, -hB * 0.9, -0.32 * w),
      new T.Vector3(x, -hB * 0.54, -0.70 * w),
      new T.Vector3(x, cy, -w),
      new T.Vector3(x, hT * 0.64, -0.78 * w),
      new T.Vector3(x, hT * 0.94, -0.38 * w),
    ]
  }

  function makePanelLineMaterial(opacity) {
    return new T.LineBasicMaterial({ color: 0x3d4641, transparent: true, opacity: opacity || 0.5 })
  }

  function fuselagePanelLines() {
    var pos = []
    ;[0.085, 0.86].forEach(function (t) {
      var x = -6.0 + t * 11.4
      var p = fuselageProfile(t)
      var ring = fuselageRing(x, p.w * 1.006 + 0.005, p.hT * 1.006 + 0.005, p.hB * 1.006 + 0.005)
      for (var k = 0; k < ring.length; k++) {
        var a = ring[k]
        var b = ring[(k + 1) % ring.length]
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z)
      }
    })
    var geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    return new T.LineSegments(geo, makePanelLineMaterial(0.42))
  }

  function buildFuselage(M) {
    var group = new T.Group()
    group.name = 'fuselage'
    var N = 34
    var rings = []
    for (var i = 0; i < N; i++) {
      var t = i / (N - 1)
      var x = -6.0 + t * 11.4
      var p = fuselageProfile(t)
      rings.push(fuselageRing(x, p.w, p.hT, p.hB))
    }
    var mesh = makeLoftMesh(rings, M.body, { capStart: false, capEnd: true })
    group.add(mesh)

    // 机头雷达罩：颜色略深的小段（前 1.1 单位）
    var noseRings = []
    for (var j = 0; j < 8; j++) {
      var tn = (j / 7) * 0.08
      var xn = -6.0 + tn * 11.4
      var pn = fuselageProfile(tn)
      noseRings.push(fuselageRing(xn, pn.w * 1.004, pn.hT * 1.004, pn.hB * 1.004))
    }
    var nose = makeLoftMesh(noseRings, M.bodyDark, { capStart: false, capEnd: false })
    group.add(nose)
    group.add(fuselagePanelLines())
    return group
  }

  /* -------------------------------------------------------------------------- */
  function wingPanelLines(opt) {
    var pos = []
    var segs = opt.seg || 6
    var frac = opt.frac || 0.55
    function pt(t, k, lift) {
      var span = opt.span
      var chord = opt.rootChord + (opt.tipChord - opt.rootChord) * t
      var lead = opt.sweep * t
      var thr = chord * opt.thick * (1 - frac * t)
      var y0 = Math.tan(opt.dihedral || 0) * span * t
      var x0 = lead - chord / 2
      var x1 = lead + chord / 2
      var P = [
        [x1, 0],
        [x1 - chord * 0.16, thr * 0.55],
        [x1 - chord * 0.52, thr * 1.0],
        [x0 + chord * 0.14, thr * 0.36],
        [x0, 0],
        [x0 + chord * 0.14, -thr * 0.32],
        [x1 - chord * 0.52, -thr * 0.58],
        [x1 - chord * 0.16, -thr * 0.46],
      ]
      return new T.Vector3(P[k][0], P[k][1] + y0 + (lift || 0), span * t)
    }
    function line(points) {
      for (var i = 0; i < points.length - 1; i++) {
        pos.push(points[i].x, points[i].y, points[i].z, points[i + 1].x, points[i + 1].y, points[i + 1].z)
      }
    }
    function spanLine(k, lift, t0, t1, n) {
      var pts = []
      for (var i = 0; i <= (n || 10); i++) {
        var t = (t0 || 0.08) + (((t1 || 0.96) - (t0 || 0.08)) * i) / (n || 10)
        pts.push(pt(t, k, lift))
      }
      line(pts)
    }
    function chordLine(t, lift) {
      var top = []
      for (var k = 0; k <= 4; k++) top.push(pt(t, k, lift))
      line(top)
      var bot = []
      for (var j = 4; j <= 8; j++) bot.push(pt(t, j % 8, -lift))
      line(bot)
    }
    // 沿翼展的蒙皮折线（接近前缘 / 最厚处）
    spanLine(1, 0.006, 0.10, 0.96, 12)
    spanLine(2, 0.006, 0.10, 0.96, 12)
    // 座舱后方的翼面分割线
    chordLine(0.56, 0.005)
    chordLine(0.86, 0.005)
    var geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    return new T.LineSegments(geo, makePanelLineMaterial(0.5))
  }

  function buildWings(M) {
    var group = new T.Group()
    group.name = 'wings'

    var opt = {
      span: 3.55, rootChord: 3.8, tipChord: 1.2, sweep: 1.4,
      thick: 0.052, dihedral: -0.009, seg: 8, material: M.body,
    }
    var base = makeWing(opt)
    // 翼尖挂轨
    var rail = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 1.7, 10), M.dark)
    rail.rotation.z = Math.PI / 2
    rail.position.set(opt.sweep + 0.02, Math.tan(opt.dihedral) * opt.span + 0.01, opt.span)
    rail.castShadow = true
    base.add(rail)

    // 机翼上表面低可视度机徽
    var decal = new T.Mesh(new T.PlaneGeometry(0.64, 0.64), makeRoundelMaterial())
    decal.rotation.x = -Math.PI / 2
    decal.position.set(
      opt.sweep * 0.62 + 0.05,
      Math.tan(opt.dihedral) * opt.span * 0.62 + 0.06,
      opt.span * 0.62,
    )
    base.add(decal)
    base.add(wingPanelLines(opt))

    var right = base.clone()
    right.position.set(1.0, -0.02, 0.52)
    var left = base.clone()
    left.position.set(1.0, -0.02, -0.52)
    left.scale.z = -1
    group.add(right, left)

    // 翼根前缘延伸（LERX），从进气道后方过渡到主翼前缘
    var sOpt = {
      span: 0.45, rootChord: 1.5, tipChord: 0.25, sweep: 0.55,
      thick: 0.02, dihedral: 0, seg: 2, material: M.body,
    }
    var sBase = makeWing(sOpt)
    var sR = sBase.clone()
    sR.position.set(-0.85, -0.02, 0.55)
    var sL = sBase.clone()
    sL.position.set(-0.85, -0.02, -0.55)
    sL.scale.z = -1
    group.add(sR, sL)

    return group
  }

  function buildTailplanes(M) {
    var group = new T.Group()
    group.name = 'tailplanes'
    var opt = {
      span: 1.65, rootChord: 1.6, tipChord: 0.5, sweep: 0.9,
      thick: 0.05, dihedral: 0.0, seg: 5, material: M.body,
    }
    var base = makeWing(opt)
    var right = base.clone()
    right.position.set(4.15, 0.06, 0.5)
    var left = base.clone()
    left.position.set(4.15, 0.06, -0.5)
    left.scale.z = -1
    group.add(right, left)
    return group
  }

  function buildFins(M) {
    var group = new T.Group()
    group.name = 'fins'
    var cant = (26 * Math.PI) / 180
    var opt = {
      span: 2.15, rootChord: 2.05, tipChord: 0.52, sweep: 1.0,
      thick: 0.075, dihedral: 0, seg: 5, material: M.body,
    }
    var right = makeWing(opt)
    right.rotation.x = -Math.PI / 2 + cant
    right.position.set(4.1, 0.30, 0.78)

    var left = makeWing(opt)
    left.rotation.x = -Math.PI / 2 - cant
    left.position.set(4.1, 0.30, -0.78)
    group.add(right, left)
    return group
  }

  /* -------------------------------------------------------------------------- */
  function buildCanopy(M) {
    var group = new T.Group()
    group.name = 'canopy'
    var geo = new T.SphereGeometry(1, 40, 20)
    var glass = new T.Mesh(geo, M.glass)
    glass.scale.set(1.18, 0.38, 0.46)
    glass.position.set(-3.45, 0.27, 0)
    glass.castShadow = true
    group.add(glass)

    // 座舱盖底座框
    var frame = new T.Mesh(new T.TorusGeometry(1, 0.018, 6, 48), M.frame)
    frame.rotation.x = Math.PI / 2
    frame.scale.set(1.18, 0.44, 1)
    frame.position.set(-3.45, 0.29, 0)
    group.add(frame)

    // 风挡弓形框
    var bow = new T.Mesh(new T.TorusGeometry(1, 0.016, 6, 32, Math.PI), M.frame)
    bow.rotation.y = Math.PI / 2
    bow.scale.set(0.396, 0.327, 1)
    bow.position.set(-4.05, 0.27, 0)
    group.add(bow)
    return group
  }

  /* -------------------------------------------------------------------------- */
  function buildIntakes(M) {
    var group = new T.Group()
    group.name = 'intakes'
    var V = function (x, y, z) { return new T.Vector3(x, y, z) }

    function shell(F, B, material) {
      var pos = []
      function quad(a, b, c, d) {
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
        pos.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z)
      }
      for (var i = 0; i < 4; i++) {
        var j = (i + 1) % 4
        quad(F[i], F[j], B[j], B[i])
      }
      var geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geo.computeVertexNormals()
      var m = new T.Mesh(geo, material)
      m.castShadow = true
      m.receiveShadow = true
      return m
    }
    function face(quadPts, material) {
      var pos = []
      var a = quadPts[0], b = quadPts[1], c = quadPts[2], d = quadPts[3]
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
      pos.push(a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z)
      var geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      geo.computeVertexNormals()
      var mat2 = material.clone()
      mat2.side = T.DoubleSide
      return new T.Mesh(geo, mat2)
    }

    var F = [
      V(-2.45, 0.06, 0.68),
      V(-1.85, 0.02, 1.04),
      V(-1.95, -0.42, 1.0),
      V(-2.5, -0.46, 0.72),
    ]
    var B = [
      V(-0.40, 0.16, 0.70),
      V(0.25, 0.10, 0.94),
      V(0.25, -0.36, 0.90),
      V(-0.45, -0.40, 0.70),
    ]

    var right = new T.Group()
    var bodyMat = M.body.clone()
    bodyMat.side = T.DoubleSide
    right.add(shell(F, B, bodyMat))

    // 深色进气口面（略内缩）
    var c = new T.Vector3()
    F.forEach(function (p) { c.add(p) })
    c.multiplyScalar(1 / 4)
    var Fd = F.map(function (p) {
      return p.clone().sub(c).multiplyScalar(0.88).add(c).add(new T.Vector3(0.025, 0, 0))
    })
    right.add(face([Fd[0], Fd[1], Fd[2], Fd[3]], new T.MeshStandardMaterial({
      color: 0x0d1113, roughness: 0.8, metalness: 0.15, side: T.DoubleSide,
    })))

    var left = right.clone()
    left.scale.z = -1
    group.add(right, left)
    return group
  }

  /* -------------------------------------------------------------------------- */
  function latheX(profile, material, segments) {
    var pts = profile.map(function (p) { return new T.Vector2(p[0], p[1]) })
    var geo = new T.LatheGeometry(pts, segments || 48)
    var m = new T.Mesh(geo, material)
    m.rotation.z = -Math.PI / 2
    m.castShadow = true
    m.receiveShadow = true
    return m
  }

  function buildEngines(M) {
    var group = new T.Group()
    group.name = 'engines'
    var sideZ = [0.48, -0.48]

    for (var s = 0; s < 2; s++) {
      var zc = sideZ[s]
      var eng = new T.Group()

      var nacelle = latheX(
        [[0.44, 1.9], [0.53, 2.35], [0.56, 3.0], [0.56, 4.1], [0.54, 4.8], [0.5, 5.35]],
        M.bodyDark,
        36,
      )
      nacelle.position.set(0, -0.30, zc)
      eng.add(nacelle)

      var nozzle = latheX(
        [[0.455, 5.35], [0.48, 5.55], [0.462, 5.95], [0.425, 6.18], [0.4, 6.26]],
        M.nozzle,
        40,
      )
      nozzle.position.set(0, -0.30, zc)
      eng.add(nozzle)

      // 喷口尾焰红外抑制：内腔 + 黑盘
      var inner = new T.Mesh(new T.CylinderGeometry(0.385, 0.4, 0.45, 28, 1, true), M.nozzleInner)
      inner.rotation.z = Math.PI / 2
      inner.position.set(6.0, -0.30, zc)
      eng.add(inner)

      var disc = new T.Mesh(new T.CircleGeometry(0.385, 28), M.nozzleInner)
      disc.rotation.y = Math.PI / 2
      disc.position.set(6.27, -0.30, zc)
      eng.add(disc)

      // 收敛喷口调节片（一圈 16 片）
      for (var i = 0; i < 16; i++) {
        var a = (i / 16) * Math.PI * 2
        var petal = new T.Mesh(new T.BoxGeometry(0.24, 0.03, 0.07), M.nozzle)
        petal.position.set(6.1, -0.30 + Math.cos(a) * 0.425, zc + Math.sin(a) * 0.425)
        petal.rotation.x = a
        petal.castShadow = true
        eng.add(petal)
      }

      group.add(eng)
    }
    return group
  }

  /* -------------------------------------------------------------------------- */
  function makeSerialTexture(text) {
    var c = document.createElement('canvas')
    c.width = 256
    c.height = 96
    var g = c.getContext('2d')
    g.clearRect(0, 0, c.width, c.height)
    g.fillStyle = 'rgba(198,204,196,0.92)'
    g.font = 'bold 58px "Arial Narrow", Arial, sans-serif'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(text, 128, 52)
    var tex = new T.CanvasTexture(c)
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding
    return tex
  }

  function makeRoundelTexture() {
    var c = document.createElement('canvas')
    c.width = 256
    c.height = 256
    var g = c.getContext('2d')
    g.clearRect(0, 0, 256, 256)
    g.strokeStyle = 'rgba(198,204,196,0.85)'
    g.lineWidth = 7
    g.beginPath()
    g.arc(128, 128, 94, 0, Math.PI * 2)
    g.stroke()
    // 五角星
    g.fillStyle = 'rgba(198,204,196,0.85)'
    g.beginPath()
    for (var i = 0; i < 10; i++) {
      var r = i % 2 === 0 ? 62 : 26
      var a = -Math.PI / 2 + (i * Math.PI) / 5
      var x = 128 + Math.cos(a) * r
      var y = 128 + Math.sin(a) * r
      if (i === 0) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    g.closePath()
    g.fill()
    // 两侧横条
    g.fillStyle = 'rgba(198,204,196,0.85)'
    g.fillRect(8, 118, 34, 20)
    g.fillRect(214, 118, 34, 20)
    var tex = new T.CanvasTexture(c)
    if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding
    return tex
  }

  function makeRoundelMaterial() {
    return new T.MeshBasicMaterial({
      map: makeRoundelTexture(), transparent: true, depthWrite: false, side: T.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })
  }

  function buildMarkings(M) {
    var group = new T.Group()
    group.name = 'markings'
    // 进气道外侧舷号
    ;[1, -1].forEach(function (sign) {
      var serial = new T.Mesh(
        new T.PlaneGeometry(0.82, 0.31),
        new T.MeshBasicMaterial({
          map: makeSerialTexture('3510'), transparent: true, depthWrite: false,
          side: T.DoubleSide, opacity: 0.78, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
        }),
      )
      serial.position.set(-0.62, -0.12, sign * 0.995)
      serial.rotation.y = sign > 0 ? 0 : Math.PI
      if (sign < 0) serial.scale.x = -1
      group.add(serial)
    })
    return group
  }

  function makeSectionRings() {
    var pos = []
    ;[0.12, 0.26, 0.40, 0.54, 0.68, 0.82, 0.94].forEach(function (t) {
      var x = -6.0 + t * 11.4
      var p = fuselageProfile(t)
      var ring = fuselageRing(x, p.w * 1.012 + 0.006, p.hT * 1.012 + 0.006, p.hB * 1.012 + 0.006)
      for (var k = 0; k < ring.length; k++) {
        var a = ring[k]
        var b = ring[(k + 1) % ring.length]
        pos.push(a.x, a.y, a.z, b.x, b.y, b.z)
      }
    })
    var geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    var rings = new T.LineSegments(
      geo,
      new T.LineBasicMaterial({ color: 0x4bb8b1, transparent: true, opacity: 0.85 }),
    )
    rings.name = 'section-rings'
    return rings
  }

  /* -------------------------------------------------------------------------- */
  function build() {
    var M = makeMaterials()
    var root = new T.Group()
    root.name = 'J35'

    var parts = {}
    parts.fuselage = buildFuselage(M)
    parts.wings = buildWings(M)
    parts.tailplanes = buildTailplanes(M)
    parts.fins = buildFins(M)
    parts.canopy = buildCanopy(M)
    parts.intakes = buildIntakes(M)
    parts.engines = buildEngines(M)
    parts.markings = buildMarkings(M)
    parts.rings = makeSectionRings()
    parts.rings.visible = false

    Object.keys(parts).forEach(function (k) { root.add(parts[k]) })
    root.userData.parts = parts
    root.userData.materials = M
    return root
  }

  window.J35 = {
    build: build,
    profile: fuselageProfile,
    makeWing: makeWing,
    materials: { make: makeMaterials, palette: PALETTE },
    parts: ['fuselage', 'wings', 'tailplanes', 'fins', 'canopy', 'intakes', 'engines', 'markings', 'rings'],
  }
  window.DF_J35 = window.J35
})()
