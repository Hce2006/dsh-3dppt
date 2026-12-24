/* ============================================================================
   3D 演示页锻造 · 素材预览：前 19 条内置素材的演示（新增 4 条在 preview-demos-extra.js）
   每条 demo 签到 DF.demos[id]，由 preview-boot.js 调起。
   3D 演示统一走 DF.makeViewer（灯光总强度 < 1）；HTML 类直接搭 DOM。
   ========================================================================== */
(function () {
  'use strict'

  var T = window.THREE
  var DF = window.DF

  /* ==========================================================================
     几何体构造函数（与对应素材里的代码保持一致；素材改了这里也要跟着改）
     ========================================================================== */

  function wingMat(color, opt) {
    return new T.MeshStandardMaterial(
      Object.assign(
        { color: color, roughness: 0.55, metalness: 0.15, side: T.DoubleSide },
        opt || {},
      ),
    )
  }

  function std(color, opt) {
    return new T.MeshStandardMaterial(
      Object.assign({ color: color, roughness: 0.75, metalness: 0.05 }, opt || {}),
    )
  }

  function makeWing(opt) {
    var span = opt.span
    var rootChord = opt.rootChord
    var tipChord = opt.tipChord
    var sweep = opt.sweep
    var thick = opt.thick
    var dihedral = opt.dihedral || 0
    var seg = opt.seg || 6
    var color = opt.color
    var matOpt = opt.mat || {}
    var g = new T.Group()
    var pos = []

    for (var i = 0; i <= seg; i++) {
      var t = i / seg
      var z = t * span
      var chord = rootChord + (tipChord - rootChord) * t
      var lead = sweep * t
      var thr = chord * thick * (1 - 0.55 * t)
      var y = Math.tan(dihedral) * z
      var x0 = lead - chord / 2
      var x1 = lead + chord / 2
      var pts = [
        [x1, 0],
        [x1 - chord * 0.18, thr * 0.62],
        [x1 - chord * 0.55, thr * 1.0],
        [x0 + chord * 0.12, thr * 0.42],
        [x0, 0],
        [x0 + chord * 0.12, -thr * 0.3],
        [x1 - chord * 0.55, -thr * 0.55],
        [x1 - chord * 0.18, -thr * 0.5],
      ]
      pos.push(
        pts.map(function (p) {
          return new T.Vector3(p[0], p[1] + y, z)
        }),
      )
    }

    var verts = []
    for (var s = 0; s < seg; s++) {
      var a = pos[s]
      var b = pos[s + 1]
      for (var k = 0; k < 8; k++) {
        var k2 = (k + 1) % 8
        verts.push(a[k], b[k], b[k2])
        verts.push(a[k], b[k2], a[k2])
      }
    }
    var tip = pos[seg]
    var tc = new T.Vector3()
    tip.forEach(function (v) {
      tc.add(v)
    })
    tc.multiplyScalar(1 / 8)
    for (var k3 = 0; k3 < 8; k3++) verts.push(tip[k3], tc, tip[(k3 + 1) % 8])

    var geo = new T.BufferGeometry().setFromPoints(verts)
    geo.computeVertexNormals()
    var m = new T.Mesh(geo, wingMat(color, matOpt))
    m.castShadow = true
    m.receiveShadow = true
    g.add(m)
    return g
  }

  function mirrorWing(wingGroup) {
    var g = new T.Group()
    g.add(wingGroup)
    var left = wingGroup.clone()
    left.scale.z = -1
    g.add(left)
    return g
  }

  function makeFuselage(opt) {
    var len = opt.len
    var r = opt.r
    var color = opt.color
    var matOpt = opt.mat || {}
    var nose = opt.nose || 0.18
    var tail = opt.tail || 0.22
    var seg = 16
    var pos = []

    for (var i = 0; i <= seg; i++) {
      var t = i / seg
      var x = -len / 2 + t * len
      var rad
      if (t < nose) {
        var u = t / nose
        rad = r * Math.pow(Math.max(0, 1 - Math.pow(1 - u, 2.6)), 0.62)
      } else if (t > 1 - tail) {
        var v = (t - (1 - tail)) / tail
        rad = r * (1 - 0.74 * Math.pow(v, 0.85))
      } else {
        rad = r
      }
      var ring = []
      for (var k = 0; k < 12; k++) {
        var a = (k / 12) * Math.PI * 2
        ring.push(new T.Vector3(x, Math.sin(a) * rad * 0.9, Math.cos(a) * rad))
      }
      pos.push(ring)
    }

    var verts = []
    for (var s = 0; s < seg; s++) {
      var a2 = pos[s]
      var b2 = pos[s + 1]
      for (var k4 = 0; k4 < 12; k4++) {
        var n = (k4 + 1) % 12
        verts.push(a2[k4], b2[k4], b2[n])
        verts.push(a2[k4], b2[n], a2[n])
      }
    }
    var geo = new T.BufferGeometry().setFromPoints(verts)
    geo.computeVertexNormals()
    var m = new T.Mesh(geo, wingMat(color, matOpt))
    m.castShadow = true
    return m
  }

  // ── 涡扇发动机（与素材 turbofan 的 makeTurbofan 保持一致） ────────────────
  var ENG = {
    shell: 0x9aa6b4,
    blade: 0x7e8fa3,
    comp: 0x93a1b1,
    hub: 0x4e5864,
    dark: 0x232830,
    brass: 0xa86e2e,
    turbine: 0x8c6a48,
    glow: 0xff7a22,
  }

  function makeMat(color, o) {
    return new T.MeshStandardMaterial(
      Object.assign({ color: color, roughness: 0.36, metalness: 0.75 }, o || {}),
    )
  }

  var mShell = makeMat(ENG.shell, { metalness: 0.62, roughness: 0.32, side: T.DoubleSide })
  var mHub = makeMat(ENG.hub, { metalness: 0.82, roughness: 0.34, side: T.DoubleSide })
  var mDark = makeMat(ENG.dark, { metalness: 0.82, roughness: 0.34, side: T.DoubleSide })
  var mBrass = makeMat(ENG.brass, { metalness: 0.62, roughness: 0.32, side: T.DoubleSide })
  var mGlow = makeMat(ENG.glow, {
    emissive: 0xff5a12,
    emissiveIntensity: 1.0,
    metalness: 0,
    roughness: 0.5,
    side: T.DoubleSide,
  })
  var mBlade = makeMat(ENG.blade, { metalness: 0.88, roughness: 0.22 })
  var mComp = makeMat(ENG.comp, { metalness: 0.88, roughness: 0.2 })
  var mTurb = makeMat(ENG.turbine, { metalness: 0.82, roughness: 0.28 })

  function lathe(profile, material) {
    var pts = profile.map(function (p) {
      return new T.Vector2(p[0], p[1])
    })
    var g = new T.LatheGeometry(pts, 72)
    var mesh = new T.Mesh(g, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }

  function bladeGeo(r0, r1, c0, c1, t0, t1, sweep, twistDeg, stations) {
    var sec = [
      [0.5, 0], [0.32, 0.5], [0.08, 0.58], [-0.22, 0.42],
      [-0.5, 0], [-0.22, -0.3], [0.08, -0.52], [0.32, -0.45],
    ]
    var n = sec.length
    var pos = []
    var idx = []
    function lerp(a, b, t) { return a + (b - a) * t }

    for (var i = 0; i <= stations; i++) {
      var t = i / stations
      var r = lerp(r0, r1, t)
      var chord = lerp(c0, c1, t)
      var thick = lerp(t0, t1, t)
      var yo = sweep * t * t
      var tw = (twistDeg * t * Math.PI) / 180
      var ct = Math.cos(tw)
      var st = Math.sin(tw)
      for (var k = 0; k < n; k++) {
        var y = sec[k][0] * chord
        var z = sec[k][1] * thick
        pos.push(r, y * ct - z * st + yo, y * st + z * ct)
      }
    }
    for (var s = 0; s < stations; s++) {
      var a = s * n
      var b = (s + 1) * n
      for (var k2 = 0; k2 < n; k2++) {
        var k3 = (k2 + 1) % n
        idx.push(a + k2, a + k3, b + k3, a + k2, b + k3, b + k2)
      }
    }
    var cRoot = pos.length / 3
    pos.push(r0, 0, 0)
    for (var k4 = 0; k4 < n; k4++) idx.push(cRoot, (k4 + 1) % n, k4)
    var cTip = pos.length / 3
    pos.push(r1, 0, 0)
    var base = stations * n
    for (var k5 = 0; k5 < n; k5++) idx.push(cTip, base + k5, base + ((k5 + 1) % n))

    var g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return g
  }

  function addBladeRow(group, geo, material, count, y, phase) {
    var im = new T.InstancedMesh(geo, material, count)
    var m = new T.Matrix4()
    for (var k = 0; k < count; k++) {
      var a = (phase || 0) + (k / count) * Math.PI * 2
      m.makeRotationY(-a)
      m.setPosition(0, y, 0)
      im.setMatrixAt(k, m)
    }
    im.castShadow = true
    im.receiveShadow = true
    group.add(im)
    return im
  }

  function makeTurbofan() {
    var root = new T.Group()
    function mod(name) {
      var g = new T.Group()
      g.name = name
      root.add(g)
      return g
    }

    var fan = mod('fan')
    fan.add(
      lathe([[0, -1.98], [0.035, -1.92], [0.08, -1.8], [0.14, -1.62], [0.19, -1.45], [0.23, -1.3], [0, -1.3]], mHub),
    )
    fan.add(lathe([[0, -1.36], [0.25, -1.36], [0.25, -1.08], [0, -1.08]], mHub))
    addBladeRow(fan, bladeGeo(0.225, 0.735, 0.3, 0.34, 0.034, 0.012, 0.12, 24, 10), mBlade, 20, -1.22, 0)

    var cowl = new T.Group()
    root.add(cowl)
    cowl.add(
      lathe(
        [[0.78, -2.04], [0.82, -2.08], [0.9, -2.06], [0.945, -2.0], [0.955, -1.9], [0.955, -1.35], [0.9, -1.3], [0.82, -1.3], [0.78, -1.35], [0.78, -2.04]],
        mShell,
      ),
    )
    cowl.add(lathe([[0.955, -2.0], [0.985, -1.96], [0.985, -1.88], [0.955, -1.86]], mBrass))

    var comp = mod('compressor')
    comp.add(
      lathe([[0, -0.5], [0.245, -0.5], [0.235, -0.2], [0.21, 0.2], [0.18, 0.6], [0.16, 0.95], [0, 0.95]], mHub),
    )
    var compRows = [
      [-0.12, 0.62, 26, 0.3, 0.16, 0.045, 0.012, 28],
      [0.28, 0.555, 32, 0.28, 0.15, 0.042, 0.011, 34],
      [0.68, 0.49, 38, 0.26, 0.14, 0.038, 0.01, 40],
    ]
    for (var i = 0; i < compRows.length; i++) {
      var q = compRows[i]
      addBladeRow(comp, bladeGeo(0.205, q[1], q[3], q[4], q[5], q[6], 0.05, q[7], 8), mComp, q[2], q[0], 0.11 * i)
      if (i < 2) {
        comp.add(lathe([[0.19, q[0] + 0.15], [0.235, q[0] + 0.15], [0.23, q[0] + 0.21], [0.185, q[0] + 0.21]], mDark))
      }
    }

    var comb = mod('combustor')
    comb.add(
      lathe([[0.3, 1.2], [0.4, 1.15], [0.5, 1.2], [0.53, 1.38], [0.505, 1.58], [0.43, 1.66], [0.33, 1.63], [0.295, 1.46], [0.3, 1.2]], mBrass),
    )
    comb.add(lathe([[0.535, 1.33], [0.545, 1.34], [0.545, 1.42], [0.535, 1.43]], mGlow))

    var nozzleGeo = new T.CylinderGeometry(0.024, 0.024, 0.12, 12)
    var nozzleIM = new T.InstancedMesh(nozzleGeo, mDark, 16)
    var capGeo = new T.SphereGeometry(0.03, 12, 8)
    var capIM = new T.InstancedMesh(capGeo, mBrass, 16)
    var up = new T.Vector3(0, 1, 0)
    for (var n = 0; n < 16; n++) {
      var ang = (n / 16) * Math.PI * 2
      var radial = new T.Vector3(Math.cos(ang), 0, Math.sin(ang))
      var quat = new T.Quaternion().setFromUnitVectors(up, radial)
      var m4 = new T.Matrix4()
      m4.compose(new T.Vector3(0.585 * Math.cos(ang), 1.26, 0.585 * Math.sin(ang)), quat, new T.Vector3(1, 1, 1))
      nozzleIM.setMatrixAt(n, m4)
      m4.compose(new T.Vector3(0.65 * Math.cos(ang), 1.26, 0.65 * Math.sin(ang)), new T.Quaternion(), new T.Vector3(1, 1, 1))
      capIM.setMatrixAt(n, m4)
    }
    nozzleIM.castShadow = capIM.castShadow = true
    comb.add(nozzleIM, capIM)

    var turb = mod('turbine')
    turb.add(lathe([[0, 1.78], [0.185, 1.78], [0.2, 2.0], [0.2, 2.4], [0.18, 2.62], [0, 2.62]], mDark))
    var turbRows = [
      [1.88, 0.43, 32, 28],
      [2.18, 0.51, 36, 34],
      [2.48, 0.58, 40, 38],
    ]
    for (var j = 0; j < turbRows.length; j++) {
      var u = turbRows[j]
      addBladeRow(turb, bladeGeo(0.185, u[1], 0.14, 0.18, 0.036, 0.016, 0.05, u[3], 8), mTurb, u[2], u[0], 0.23 * j)
    }

    var noz = mod('nozzle')
    noz.add(
      lathe(
        [[0.6, 2.75], [0.625, 2.78], [0.575, 2.98], [0.5, 3.3], [0.465, 3.46], [0.435, 3.46], [0.47, 3.28], [0.54, 2.98], [0.585, 2.78], [0.6, 2.75]],
        mShell,
      ),
    )
    noz.add(lathe([[0, 3.72], [0.045, 3.58], [0.095, 3.4], [0.145, 3.18], [0.185, 2.95], [0.2, 2.78], [0, 2.78]], mDark))

    var shaft = new T.Group()
    root.add(shaft)
    shaft.add(lathe([[0, -1.35], [0.065, -1.35], [0.065, 2.75], [0, 2.75]], mDark))

    root.rotation.x = -Math.PI / 2

    var OFFSETS = { fan: -0.65, compressor: 0.1, combustor: 0.55, turbine: 1.05, nozzle: 1.55 }
    function setExplode(t) {
      Object.keys(OFFSETS).forEach(function (id) {
        root.getObjectByName(id).position.y = OFFSETS[id] * t
      })
      cowl.visible = t < 0.04
      shaft.visible = t < 0.04
    }
    return { root: root, setExplode: setExplode, modules: OFFSETS }
  }

  function addGroundFor(v, color) {
    var g = v.addGround({ size: 80, color: color === undefined ? 0xe7e4dc : color })
    g.position.y = -0.002
    return g
  }

  function setSpin(v, on) {
    v.state.autoRotate = on
  }

  /* ==========================================================================
     DEMOS
     ========================================================================== */
  DF.demos = {}
  // 新增素材的演示放在 preview-demos-extra.js 里，复用这台涡扇模型
  DF.makeTurbofan = makeTurbofan

  /* ---------------- wing-section（J-35 参考外形版） ---------------- */
  DF.demos['wing-section'] = function (ctx) {
    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.85, phi: 1.0,
      autoRotate: !DF.THUMB, autoSpeed: 0.18,
      hemi: 0.42, key: 0.55, fill: 0.16,
    })
    addGroundFor(v, 0xe7e4dc)

    var j35 = window.DF_J35.build()
    v.scene.add(j35)
    v.dropToGround(j35)
    var parts = j35.userData.parts
    var wingOnly = false

    function visibleBox() {
      var box = new T.Box3()
      Object.keys(parts).forEach(function (k) {
        if (parts[k].visible) box.expandByObject(parts[k])
      })
      return box
    }
    function setMode(only) {
      wingOnly = only
      parts.fuselage.visible = !only
      parts.canopy.visible = !only
      parts.intakes.visible = !only
      parts.engines.visible = !only
      parts.markings.visible = !only
      parts.wings.visible = true
      parts.tailplanes.visible = true
      parts.fins.visible = true
      parts.rings.visible = false
      v.fitBox(visibleBox(), { margin: only ? 1.06 : 1.02 })
      v.applyCamera()
      btn.textContent = only ? '全机' : '只看翼面'
      btn.classList.toggle('on', only)
    }

    var btn = DF.button(ctx.dock, '只看翼面', function () { setMode(!wingOnly) })
    v.lookFromDir(new T.Vector3(-0.62, 0.58, 0.88), j35, { margin: 1.02 })
    setMode(false)
  }

  /* ---------------- fuselage（J-35 参考外形版） ---------------- */
  DF.demos.fuselage = function (ctx) {
    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.9, phi: 1.04,
      autoRotate: !DF.THUMB, autoSpeed: 0.16,
      hemi: 0.42, key: 0.55, fill: 0.16,
    })
    addGroundFor(v, 0xe7e4dc)

    var j35 = window.DF_J35.build()
    v.scene.add(j35)
    v.dropToGround(j35)
    var parts = j35.userData.parts
    var full = false
    var ringsOn = false

    function visibleBox() {
      var box = new T.Box3()
      Object.keys(parts).forEach(function (k) {
        if (parts[k].visible) box.expandByObject(parts[k])
      })
      return box
    }
    function refit() {
      v.fitBox(visibleBox(), { margin: 1.04 })
      v.applyCamera()
    }
    function applyMode(fullMode) {
      full = fullMode
      parts.fuselage.visible = true
      parts.canopy.visible = true
      parts.intakes.visible = true
      parts.engines.visible = true
      parts.fins.visible = true
      parts.markings.visible = true
      parts.wings.visible = full
      parts.tailplanes.visible = full
      btnMode.textContent = full ? '只看机身' : '看全机'
      btnMode.classList.toggle('on', full)
      refit()
    }
    var btnMode = DF.button(ctx.dock, '看全机', function () { applyMode(!full) })
    var btnRings = DF.button(ctx.dock, '截面环', function () {
      ringsOn = !ringsOn
      parts.rings.visible = ringsOn
      btnRings.classList.toggle('on', ringsOn)
      refit()
    })
    v.lookFromDir(new T.Vector3(-0.62, 0.58, 0.88), j35, { margin: 1.04 })
    applyMode(false)
  }

  /* ---------------- building-detail ---------------- */
  DF.demos['building-detail'] = function (ctx) {
    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.82, phi: 1.04,
      autoRotate: !DF.THUMB, autoSpeed: 0.16,
    })
    addGroundFor(v, 0xddd9cf)

    var root = new T.Group()
    v.scene.add(root)
    var details = []

    function box(w, h, d, color, opt) {
      return new T.Mesh(new T.BoxGeometry(w, h, d), std(color, opt))
    }
    function part(mesh, x, y, z, isDetail) {
      mesh.position.set(x, y, z)
      mesh.castShadow = true
      mesh.receiveShadow = true
      root.add(mesh)
      if (isDetail) details.push(mesh)
    }
    function hall(x) {
      var W = 1.62, D = 2.72, topY = 0.96
      // 主体
      part(box(W, topY, D, 0xc2c2bc, { roughness: 0.76 }), x, topY / 2, 0, false)
      // 屋面（与主体完全同宽）
      part(box(W, 0.045, D, 0x96968f, { roughness: 0.85 }), x, topY + 0.022, 0, true)
      // 女儿墙：只做前后长边
      part(box(W - 0.04, 0.075, 0.045, 0x9e9e98, { roughness: 0.82 }), x, topY + 0.075, -D / 2 + 0.025, true)
      part(box(W - 0.04, 0.075, 0.045, 0x9e9e98, { roughness: 0.82 }), x, topY + 0.075, D / 2 - 0.025, true)
      // 勒脚
      part(box(W + 0.01, 0.075, D + 0.01, 0x8a8a84, { roughness: 0.85 }), x, 0.037, 0, true)
      // 横向开窗带
      part(box(W - 0.14, 0.155, 0.028, 0x8fa6bd, { roughness: 0.22, metalness: 0.45 }), x, 0.735, -D / 2 - 0.002, true)
      part(box(W - 0.14, 0.155, 0.028, 0x8fa6bd, { roughness: 0.22, metalness: 0.45 }), x, 0.735, D / 2 + 0.002, true)
      // 屋面设备
      part(box(0.42, 0.085, 0.3, 0x8e8e88, { roughness: 0.82 }), x - 0.3, topY + 0.065, 0.78, true)
    }
    hall(-1.72)
    hall(0)
    hall(1.72)

    var showDetail = true
    var btn = DF.button(ctx.dock, '细节：开', function () {
      showDetail = !showDetail
      details.forEach(function (m) { m.visible = showDetail })
      btn.textContent = showDetail ? '细节：开' : '细节：关'
    })
    btn.classList.add('on')

    v.lookFromDir(new T.Vector3(0.95, 0.62, 1.35), root, { margin: 1.08 })
  }

  /* ---------------- turbofan / explode-slider 共用 ---------------- */
  function turbofanDemo(ctx, initial) {
    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.92, phi: 1.1,
      autoRotate: !DF.THUMB, autoSpeed: 0.15,
    })
    addGroundFor(v, 0xe7e4dc)

    var fan = makeTurbofan()
    v.scene.add(fan.root)
    v.dropToGround(fan.root)
    fan.setExplode(1)
    fan.root.updateMatrixWorld(true)
    v.lookFromDir(new T.Vector3(0.95, 0.7, 1.3), fan.root, { margin: 1.02 })
    fan.setExplode(initial / 100)

    DF.slider(ctx.dock, {
      label: '拆解', min: 0, max: 100, value: initial,
      onInput: function (val) { fan.setExplode(val / 100) },
      format: function (val) { return val + '%' },
    })
  }

  DF.demos.turbofan = function (ctx) { turbofanDemo(ctx, 0) }
  DF.demos['explode-slider'] = function (ctx) { turbofanDemo(ctx, 70) }

  /* ---------------- runway-texture ---------------- */
  DF.demos['runway-texture'] = function (ctx) {
    function makeTex(w, h, draw) {
      var c = document.createElement('canvas')
      c.width = w
      c.height = h
      var g = c.getContext('2d')
      draw(g, w, h)
      var tex = new T.CanvasTexture(c)
      if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding
      tex.anisotropy = 4
      return tex
    }

    var rwyTex = makeTex(4096, 128, function (g, w, h) {
      g.fillStyle = '#393b3f'
      g.fillRect(0, 0, w, h)
      g.strokeStyle = 'rgba(16,17,19,.50)'
      g.lineWidth = 1.2
      for (var sx = 0; sx <= w; sx += w / 100) {
        g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, h); g.stroke()
      }
      ;[0.25, 0.5, 0.75].forEach(function (f) {
        g.beginPath(); g.moveTo(0, h * f); g.lineTo(w, h * f); g.stroke()
      })
      ;[[540, 1120], [w - 1120, w - 540]].forEach(function (seg) {
        var gr = g.createLinearGradient(seg[0], 0, seg[1], 0)
        gr.addColorStop(0, 'rgba(10,10,11,0)')
        gr.addColorStop(0.28, 'rgba(10,10,11,.48)')
        gr.addColorStop(0.6, 'rgba(10,10,11,.36)')
        gr.addColorStop(1, 'rgba(10,10,11,0)')
        g.fillStyle = gr
        g.fillRect(seg[0], h * 0.15, seg[1] - seg[0], h * 0.7)
        g.fillStyle = 'rgba(10,10,11,.15)'
        for (var k = 0; k < 15; k++) {
          g.fillRect(seg[0] + (seg[1] - seg[0]) * 0.14, h * 0.19 + k * (h * 0.044), (seg[1] - seg[0]) * 0.62, 2)
        }
      })
      g.fillStyle = 'rgba(252,252,250,.97)'
      for (var i = 0; i < 10; i++) {
        g.fillRect(52, 8 + i * 12, 130, 6)
        g.fillRect(w - 182, 8 + i * 12, 130, 6)
      }
      g.font = 'bold 78px sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.save(); g.translate(330, h / 2); g.rotate(-Math.PI / 2); g.fillText('05', 0, 0); g.restore()
      g.save(); g.translate(w - 330, h / 2); g.rotate(Math.PI / 2); g.fillText('23', 0, 0); g.restore()
      for (var x = 500; x < w - 500; x += 128) g.fillRect(x, h / 2 - 3.5, 74, 7)
      g.fillRect(0, 5, w, 5)
      g.fillRect(0, h - 10, w, 5)
      for (var k2 = 0; k2 < 3; k2++) {
        var o2 = k2 * 166
        g.fillRect(650 + o2, 24, 92, 11); g.fillRect(650 + o2, h - 35, 92, 11)
        g.fillRect(w - 742 - o2, 24, 92, 11); g.fillRect(w - 742 - o2, h - 35, 92, 11)
      }
      g.fillRect(1130, 22, 96, 17); g.fillRect(1130, h - 39, 96, 17)
      g.fillRect(w - 1226, 22, 96, 17); g.fillRect(w - 1226, h - 39, 96, 17)
    })

    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.6, phi: 1.02,
      autoRotate: false,
    })
    addGroundFor(v, 0xcdd1c4)

    var rwy = new T.Mesh(
      new T.BoxGeometry(40, 0.1, 0.9),
      new T.MeshStandardMaterial({ map: rwyTex, roughness: 0.93, metalness: 0 }),
    )
    rwy.position.y = 0.05
    rwy.receiveShadow = true
    rwy.castShadow = true
    v.scene.add(rwy)

    var whole = { target: new T.Vector3(), radius: 45 }
    v.lookFromDir(new T.Vector3(0.25, 0.9, 0.4), rwy, { margin: 1.02 })
    whole.target.copy(v.state.target)
    whole.radius = v.state.radius

    function goto(where) {
      if (where === '05') {
        v.state.target.set(-15.6, 0.1, 0)
        v.state.radius = 14.5
      } else if (where === '23') {
        v.state.target.set(15.6, 0.1, 0)
        v.state.radius = 14.5
      } else {
        v.state.target.copy(whole.target)
        v.state.radius = whole.radius
      }
    }
    goto('05')
    DF.buttons(ctx.dock, [
      { id: '05', label: '05 端' },
      { id: '23', label: '23 端' },
      { id: 'all', label: '全览' },
    ], '05', goto)
  }

  /* ---------------- merge-by-material ---------------- */
  DF.demos['merge-by-material'] = function (ctx) {
    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.78, phi: 1.02,
      autoRotate: !DF.THUMB, autoSpeed: 0.14,
    })
    addGroundFor(v, 0xe9e6de)

    var palette = [0x5b6b7a, 0x8fa0b1, 0xa86e2e, 0x7c9a6d]
    var mats = palette.map(function (c) { return std(c, { roughness: 0.62, metalness: 0.18 }) })
    var nx = 16, nz = 18
    var unit = new T.BoxGeometry(1, 1, 1)
    var before = new T.Group()
    var after = new T.Group()
    var cells = []

    for (var ix = 0; ix < nx; ix++) {
      for (var iz = 0; iz < nz; iz++) {
        var x = (ix - (nx - 1) / 2) * 0.54
        var z = (iz - (nz - 1) / 2) * 0.54
        var h = 0.28 + (Math.sin(ix * 0.55) + Math.cos(iz * 0.5) + 2) * 0.34
        var c = (ix + iz * 3 + (ix * iz) % 4) % palette.length
        cells.push([x, h / 2, z, h, c])
        var mesh = new T.Mesh(unit, mats[c])
        mesh.position.set(x, h / 2, z)
        mesh.scale.set(0.44, h, 0.44)
        mesh.castShadow = true
        mesh.receiveShadow = true
        before.add(mesh)
      }
    }

    // 按材质合并
    function mergeBoxes(list) {
      var pos = [], norm = [], uv = [], idx = []
      var offset = 0
      list.forEach(function (it) {
        var g = unit.clone()
        var m = new T.Matrix4().compose(
          new T.Vector3(it[0], it[1], it[2]),
          new T.Quaternion(),
          new T.Vector3(0.44, it[3], 0.44),
        )
        g.applyMatrix4(m)
        var p = g.attributes.position
        var n = g.attributes.normal
        var u = g.attributes.uv
        var ixn = g.index
        for (var k = 0; k < p.count; k++) {
          pos.push(p.getX(k), p.getY(k), p.getZ(k))
          if (n) norm.push(n.getX(k), n.getY(k), n.getZ(k))
          if (u) uv.push(u.getX(k), u.getY(k))
        }
        for (var k2 = 0; k2 < ixn.count; k2++) idx.push(ixn.getX(k2) + offset)
        offset += p.count
        g.dispose()
      })
      var out = new T.BufferGeometry()
      out.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
      if (norm.length) out.setAttribute('normal', new T.Float32BufferAttribute(norm, 3))
      else out.computeVertexNormals()
      if (uv.length) out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      out.setIndex(idx)
      return out
    }
    for (var ci = 0; ci < palette.length; ci++) {
      var list = cells.filter(function (it) { return it[4] === ci })
      if (!list.length) continue
      var mesh2 = new T.Mesh(mergeBoxes(list), mats[ci])
      mesh2.castShadow = true
      mesh2.receiveShadow = true
      after.add(mesh2)
    }

    v.scene.add(before)
    v.scene.add(after)
    var mergedOn = true
    v.lookFromDir(new T.Vector3(0.95, 0.82, 1.25), before, { margin: 1.16 })
    before.visible = false
    after.visible = true

    var readout = document.createElement('span')
    readout.className = 'pp-readout'
    readout.textContent = 'mesh 288 → 4 · draw call 288 → 4'
    ctx.dock.appendChild(readout)

    var btn = DF.button(ctx.dock, '显示：合并后', function () {
      mergedOn = !mergedOn
      before.visible = !mergedOn
      after.visible = mergedOn
      btn.textContent = mergedOn ? '显示：合并后' : '显示：合并前'
      btn.classList.toggle('on', mergedOn)
      readout.textContent = mergedOn ? 'mesh 288 → 4 · draw call 288 → 4' : 'mesh 288 个 · draw call 288（未合并）'
    })
    btn.classList.add('on')

  }

  /* ---------------- camera-fit ---------------- */
  DF.demos['camera-fit'] = function (ctx) {
    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.9, phi: 1.0,
      autoRotate: false,
    })
    addGroundFor(v, 0xe8e5dd)

    var group = new T.Group()
    v.scene.add(group)

    var base = new T.Mesh(new T.BoxGeometry(22, 0.9, 1.6), std(0x5f6f80, { roughness: 0.55, metalness: 0.35 }))
    base.position.y = 0.45
    base.castShadow = true
    base.receiveShadow = true
    group.add(base)

    for (var i = 0; i < 9; i++) {
      var b = new T.Mesh(
        new T.BoxGeometry(1.9, 0.5, 1.1),
        std(i % 2 ? 0x9fb0c1 : 0x274a8f, { roughness: 0.5, metalness: 0.2 }),
      )
      b.position.set(-9.2 + i * 2.3, 1.15, 0)
      b.castShadow = true
      b.receiveShadow = true
      group.add(b)
    }
    var led = new T.Mesh(
      new T.BoxGeometry(21.2, 0.07, 0.12),
      new T.MeshStandardMaterial({ color: 0xffb347, emissive: 0xff8a00, emissiveIntensity: 0.6, roughness: 0.5 }),
    )
    led.position.set(0, 0.92, 0.81)
    group.add(led)

    group.updateMatrixWorld(true)
    var box = new T.Box3().setFromObject(group)
    var center = box.getCenter(new T.Vector3())
    var size = box.getSize(new T.Vector3())
    var dir = new T.Vector3(0.18, 0.6, 1.2).normalize()
    v.state.theta = Math.atan2(dir.x, dir.z)
    v.state.phi = DF.clamp(Math.acos(dir.y), v.state.minPhi, v.state.maxPhi)
    v.state.target.copy(center)

    var fov = (v.camera.fov * Math.PI) / 180
    var aspect = v.camera.aspect
    var sphereR = size.length() / 2
    var dSphere = sphereR / Math.sin(fov / 2)

    var right = new T.Vector3().crossVectors(dir, new T.Vector3(0, 1, 0)).normalize()
    var up = new T.Vector3().crossVectors(right, dir).normalize()
    var hw = size.x / 2, hh = size.y / 2, hd = size.z / 2
    var pts = [
      [-hw, -hh, -hd], [hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd],
      [-hw, -hh, hd], [hw, -hh, hd], [-hw, hh, hd], [hw, hh, hd],
    ]
    var w = 0, h = 0
    pts.forEach(function (p) {
      var vv = new T.Vector3(p[0], p[1], p[2])
      w = Math.max(w, Math.abs(vv.dot(right)) * 2)
      h = Math.max(h, Math.abs(vv.dot(up)) * 2)
    })
    var dBox = Math.max(
      (w / 2) / (Math.tan(fov / 2) * aspect),
      (h / 2) / Math.tan(fov / 2),
    ) * 1.12

    var readout = document.createElement('span')
    readout.className = 'pp-readout'
    ctx.dock.appendChild(readout)

    function setMode(mode) {
      var dist = mode === 'sphere' ? dSphere : dBox
      v.state.radius = dist
      v.applyCamera()
      var frac = w / (2 * dist * Math.tan(fov / 2) * aspect)
      readout.textContent =
        '占画面宽度 ' + Math.round(Math.min(1.3, frac) * 100) + '% · ' +
        (mode === 'sphere' ? '包围球' : '包围盒 8 角投影')
    }
    DF.buttons(ctx.dock, [
      { id: 'sphere', label: '包围球（太远）' },
      { id: 'box', label: '包围盒（刚好）' },
    ], 'box', setMode)
    setMode('box')
  }

  /* ---------------- overexposure ---------------- */
  DF.demos.overexposure = function (ctx) {
    var wrap = DF.el(
      '<div class="pp-panes">' +
        '<div class="pp-pane"><div class="pp-pane-view" id="ox-l"></div>' +
        '<div class="pp-pane-label bad">✗ 灯光超量 + 环境光 · 中灰 #c9c9c3 → 纯白</div></div>' +
        '<div class="pp-pane"><div class="pp-pane-view" id="ox-r"></div>' +
        '<div class="pp-pane-label good">✓ 总光强 0.94 · 本色透出来</div></div>' +
        '</div>',
    )
    ctx.stage.appendChild(wrap)

    function build(v) {
      var g = new T.Group()
      var colors = [0xc9c9c3, 0xb7bdb4, 0x9fb0c1, 0xc9a37a, 0x8f9a86]
      for (var i = 0; i < 5; i++) {
        var h = 1.1 + i * 0.36
        var bx = new T.Mesh(new T.BoxGeometry(1.2, h, 1.0), std(colors[i], { roughness: 0.8 }))
        bx.position.set(-2.4 + i * 1.2, h / 2, 0)
        bx.castShadow = true
        bx.receiveShadow = true
        g.add(bx)
        var roof = new T.Mesh(new T.BoxGeometry(1.2, 0.09, 1.05), std(0x96968f, { roughness: 0.85 }))
        roof.position.set(-2.4 + i * 1.2, h + 0.045, 0)
        roof.castShadow = true
        g.add(roof)
        var band = new T.Mesh(new T.BoxGeometry(1.06, 0.17, 0.03), std(0x8fa6bd, { roughness: 0.22, metalness: 0.45 }))
        band.position.set(-2.4 + i * 1.2, h * 0.72, 0.515)
        g.add(band)
      }
      var ball = new T.Mesh(new T.SphereGeometry(0.42, 32, 20), std(0xa86e2e, { roughness: 0.35, metalness: 0.4 }))
      ball.position.set(1.5, 0.42, 1.25)
      ball.castShadow = true
      g.add(ball)
      g.position.y = 0.001
      v.scene.add(g)
      v.addGround({ size: 40, color: 0xd9d6cc })
      v.lookFromDir(new T.Vector3(0.9, 0.62, 1.3), g, { margin: 1.05 })
    }

    var opts = {
      fov: 30, theta: 0.85, phi: 1.1,
      autoRotate: !DF.THUMB, autoSpeed: 0.12,
      bg: 0xfafaf8,
    }
    var left = DF.makeViewer(wrap.querySelector('#ox-l'), Object.assign({}, opts, {
      hemi: 0.55, key: 0.68, fill: 0.26,
    }))
    // 模拟环境贴图再叠一层亮度：1.49 之上继续加，才会像原项目那样削成纯白
    left.scene.add(new T.AmbientLight(0xffffff, 0.85))
    var right = DF.makeViewer(wrap.querySelector('#ox-r'), Object.assign({}, opts, {
      hemi: 0.42, key: 0.40, fill: 0.12,
    }))
    build(left)
    build(right)
  }

  /* ---------------- has3d-early-return ---------------- */
  DF.demos['has3d-early-return'] = function (ctx) {
    var MODS = [
      { id: 'fan', name: '风扇', text: '20 片扭转叶片，机匣只包住进气口段。', color: 0x9aa6b4 },
      { id: 'compressor', name: '压气机', text: '3 排叶片沿轴向直径递减，叶弦 0.30 → 0.26。', color: 0x93a1b1 },
      { id: 'combustor', name: '燃烧室', text: '黄铜环形燃烧室 + 16 个燃油喷嘴。', color: 0xa86e2e },
      { id: 'turbine', name: '涡轮', text: '3 排叶片，扭转角 28° → 38°，青铜色。', color: 0x8c6a48 },
      { id: 'nozzle', name: '尾喷管', text: '收缩喷口 + 中心锥，长度 3.0 单位。', color: 0x9aa6b4 },
    ]
    function listHtml(attr) {
      return MODS.map(function (m) {
        return '<button type="button" class="h3d-item" data-' + attr + '="' + m.id + '">' + m.name + '</button>'
      }).join('')
    }
    var wrap = DF.el(
      '<div class="h3d">' +
        '<section class="h3d-pane bad">' +
          '<div class="h3d-head"><span class="h3d-mark">✗</span><code>if (!has3D) return</code></div>' +
          '<div class="h3d-app">' +
            '<div class="h3d-list">' + listHtml('bad') + '</div>' +
            '<div class="h3d-content"><div class="h3d-empty" id="h3d-bad">' +
              '<span class="big">点模块，没反应</span>' +
              '<span>if (!has3D) return<br>把面板、图片、文字一起拦掉了</span>' +
            '</div></div>' +
          '</div>' +
        '</section>' +
        '<section class="h3d-pane good">' +
          '<div class="h3d-head"><span class="h3d-mark">✓</span><code>3D 单独用 has3D 判断</code></div>' +
          '<div class="h3d-app">' +
            '<div class="h3d-list">' + listHtml('good') + '</div>' +
            '<div class="h3d-content">' +
              '<div class="h3d-3d">3D 已降级 · 不影响内容</div>' +
              '<div class="h3d-figure">' +
                '<svg viewBox="0 0 300 120" role="img" aria-label="发动机模块示意">' +
                  '<rect x="10" y="40" width="270" height="12" rx="6" fill="#d8d6cf"/>' +
                  '<g data-mod="fan"><circle cx="58" cy="46" r="24" fill="#e7e9ec" stroke="#0a0a0a" stroke-width="1.4"/>' +
                    '<circle cx="58" cy="46" r="5" fill="#0a0a0a"/>' +
                    '<path d="M58 22 A24 24 0 0 1 82 46" fill="none" stroke="#002fa7" stroke-width="3"/></g>' +
                  '<g data-mod="compressor"><rect x="92" y="24" width="34" height="44" fill="#93a1b1" stroke="#0a0a0a" stroke-width="1.2"/>' +
                    '<path d="M98 28 V64 M107 28 V64 M116 28 V64" stroke="#fafaf8" stroke-width="2"/></g>' +
                  '<g data-mod="combustor"><rect x="132" y="20" width="42" height="52" rx="8" fill="#a86e2e" stroke="#0a0a0a" stroke-width="1.2"/>' +
                    '<rect x="142" y="12" width="6" height="14" fill="#232830"/><rect x="158" y="12" width="6" height="14" fill="#232830"/></g>' +
                  '<g data-mod="turbine"><rect x="180" y="26" width="34" height="40" fill="#8c6a48" stroke="#0a0a0a" stroke-width="1.2"/>' +
                    '<path d="M186 30 V62 M195 30 V62 M204 30 V62" stroke="#fafaf8" stroke-width="2"/></g>' +
                  '<g data-mod="nozzle"><path d="M220 30 L268 22 L268 70 L220 62 Z" fill="#9aa6b4" stroke="#0a0a0a" stroke-width="1.2"/></g>' +
                '</svg>' +
              '</div>' +
              '<div class="h3d-swatch" id="h3d-swatch"></div>' +
              '<h4 id="h3d-title"></h4>' +
              '<p id="h3d-text"></p>' +
            '</div>' +
          '</div>' +
        '</section>' +
      '</div>',
    )
    ctx.stage.appendChild(wrap)

    function showGood(id) {
      var m = MODS.filter(function (x) { return x.id === id })[0]
      if (!m) return
      wrap.querySelectorAll('[data-good]').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-good') === id)
      })
      wrap.querySelector('#h3d-title').textContent = m.name
      wrap.querySelector('#h3d-text').textContent = m.text
      wrap.querySelector('#h3d-swatch').style.background = '#' + ('000000' + m.color.toString(16)).slice(-6)
      wrap.querySelectorAll('[data-mod]').forEach(function (g) {
        g.style.opacity = g.getAttribute('data-mod') === id ? '1' : '0.26'
      })
    }
    wrap.querySelectorAll('[data-good]').forEach(function (b) {
      b.addEventListener('click', function () { showGood(b.getAttribute('data-good')) })
    })
    wrap.querySelectorAll('[data-bad]').forEach(function (b) {
      b.addEventListener('click', function () {
        wrap.querySelectorAll('[data-bad]').forEach(function (x) { x.classList.toggle('on', x === b) })
        var el = wrap.querySelector('#h3d-bad')
        el.innerHTML = '<span class="big">还是一样空白</span><span>return 在填内容之前就发生了</span>'
        el.style.opacity = '.35'
        setTimeout(function () { el.style.opacity = '1' }, 160)
      })
    })
    showGood('combustor')
  }

  /* ---------------- panel-width ---------------- */
  DF.demos['panel-width'] = function (ctx) {
    var wrap = DF.el(
      '<div class="pw-inner">' +
        '<div class="pw-slide" id="pw-slide">' +
          '<div class="pw-kicker">模块 · 燃烧室</div>' +
          '<div class="pw-model" id="pw-model">' +
            '<svg viewBox="0 0 240 120" aria-label="涡扇发动机示意">' +
              '<rect x="36" y="38" width="152" height="44" rx="22" fill="#d8d6cf" stroke="#0a0a0a" stroke-width="1.2"/>' +
              '<circle cx="62" cy="60" r="18" fill="#fafaf8" stroke="#0a0a0a" stroke-width="1.2"/>' +
              '<path d="M62 42 A18 18 0 0 1 80 60" fill="none" stroke="#002fa7" stroke-width="3"/>' +
              '<rect x="96" y="46" width="34" height="28" fill="#a86e2e" opacity=".8"/>' +
              '<rect x="138" y="48" width="30" height="24" fill="#8c6a48" opacity=".8"/>' +
              '<path d="M188 44 L222 40 L222 80 L188 76 Z" fill="#9aa6b4" stroke="#0a0a0a" stroke-width="1"/>' +
              '<circle cx="62" cy="60" r="4" fill="#0a0a0a"/>' +
            '</svg>' +
            '<div class="pw-model-tag" id="pw-tag"></div>' +
          '</div>' +
          '<aside class="pw-panel">' +
            '<div class="pw-panel-k" id="pw-panel-k">讲解面板 · 50vw</div>' +
            '<h3>燃烧室</h3>' +
            '<p>黄铜环形燃烧室，外圈 16 个燃油喷嘴。拆解时拉走的是整个燃烧室模块，不是单个零件。</p>' +
            '<div class="pw-lines"><span></span><span></span><span></span></div>' +
          '</aside>' +
          '<div class="pw-warn">⚠ 取景没联动：模型被面板切掉</div>' +
        '</div>' +
      '</div>',
    )
    ctx.stage.appendChild(wrap)
    var slide = wrap.querySelector('#pw-slide')
    var tag = wrap.querySelector('#pw-tag')
    var panelK = wrap.querySelector('#pw-panel-k')

    var st = { pw: 50, open: true, linked: true }
    function apply() {
      slide.style.setProperty('--pw', st.pw + '%')
      slide.classList.toggle('closed', !st.open)
      slide.classList.toggle('unlinked', !st.linked)
      tag.textContent = '3D 模型 · 可用宽度 ' + (st.open ? 100 - st.pw : 100) + '%'
      panelK.textContent = '讲解面板 · ' + st.pw + 'vw'
    }
    DF.slider(ctx.dock, {
      label: '面板宽度', min: 30, max: 60, value: 50,
      onInput: function (val) { st.pw = val; apply() },
      format: function (val) { return val + '%' },
    })
    var btnOpen = DF.button(ctx.dock, '面板：开', function () {
      st.open = !st.open
      btnOpen.textContent = st.open ? '面板：开' : '面板：关'
      btnOpen.classList.toggle('on', st.open)
      apply()
    })
    btnOpen.classList.add('on')
    var btnLink = DF.button(ctx.dock, '取景联动：开', function () {
      st.linked = !st.linked
      btnLink.textContent = st.linked ? '取景联动：开' : '取景联动：关'
      btnLink.classList.toggle('on', st.linked)
      apply()
    })
    btnLink.classList.add('on')
    apply()
  }

  /* ---------------- toplevel-view ---------------- */
  DF.demos['toplevel-view'] = function (ctx) {
    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.7, phi: 0.35, bg: 0xe9e6de,
      autoRotate: false,
    })

    var g = new T.Group()
    v.scene.add(g)
    function add(mesh, x, y, z, cast) {
      mesh.position.set(x, y, z)
      if (cast) mesh.castShadow = true
      mesh.receiveShadow = true
      g.add(mesh)
      return mesh
    }

    // 场地
    add(new T.Mesh(new T.BoxGeometry(30, 0.1, 22), std(0xd6d3c8, { roughness: 0.95 })), 0, -0.05, 0)

    // 跑道（x 向）
    add(new T.Mesh(new T.BoxGeometry(22, 0.08, 1.15), std(0x3b3d40, { roughness: 0.95 })), 0, 0.04, -3.5)
    var white = std(0xf4f3ef, { roughness: 0.8 })
    for (var x = -10.1; x <= 10.1; x += 1.45) {
      add(new T.Mesh(new T.BoxGeometry(0.64, 0.02, 0.1), white), x, 0.09, -3.5)
    }
    add(new T.Mesh(new T.BoxGeometry(21, 0.02, 0.05), white), 0, 0.09, -3.5 + 0.5)
    add(new T.Mesh(new T.BoxGeometry(21, 0.02, 0.05), white), 0, 0.09, -3.5 - 0.5)
    for (var ti = 0; ti < 6; ti++) {
      var tx = -10.7 + ti * 0.18
      add(new T.Mesh(new T.BoxGeometry(0.08, 0.02, 0.66), std(0xf4f3ef, { roughness: 0.8 })), tx, 0.09, -3.5)
      add(new T.Mesh(new T.BoxGeometry(0.08, 0.02, 0.66), std(0xf4f3ef, { roughness: 0.8 })), -tx, 0.09, -3.5)
    }

    // 滑行道（y 方向连到停机坪）
    add(new T.Mesh(new T.BoxGeometry(0.55, 0.06, 6.6), std(0x77797c, { roughness: 0.95 })), 1.2, 0.04, 0.2)
    add(new T.Mesh(new T.BoxGeometry(22, 0.06, 0.45), std(0x77797c, { roughness: 0.95 })), 0, 0.04, -1.9)
    var yellow = std(0xd6b24a, { roughness: 0.8 })
    for (var yx = -10.2; yx <= 10.2; yx += 1.5) {
      add(new T.Mesh(new T.BoxGeometry(0.55, 0.02, 0.06), yellow), yx, 0.08, -1.9)
    }

    // 停机坪
    add(new T.Mesh(new T.BoxGeometry(8.4, 0.05, 4.6), std(0xc9c7bf, { roughness: 0.95 })), 5.4, 0.05, 2.0)

    // 航站楼
    var hall = new T.Mesh(new T.BoxGeometry(6.4, 0.95, 1.7), std(0xc2c2bc, { roughness: 0.8 }))
    add(hall, 5.0, 0.53, 5.2, true)
    add(new T.Mesh(new T.BoxGeometry(6.4, 0.06, 1.74), std(0x96968f, { roughness: 0.85 })), 5.0, 1.03, 5.2, true)
    add(new T.Mesh(new T.BoxGeometry(6.0, 0.2, 0.04), std(0x8fa6bd, { roughness: 0.25, metalness: 0.4 })), 5.0, 0.72, 4.34)
    var hall2 = new T.Mesh(new T.BoxGeometry(3.0, 0.62, 1.25), std(0xb9b9b2, { roughness: 0.8 }))
    add(hall2, 0.1, 0.36, 4.9, true)

    // 塔台
    add(new T.Mesh(new T.CylinderGeometry(0.16, 0.22, 1.7, 16), std(0xd4d4cf, { roughness: 0.75 })), -6.2, 0.85, 4.6, true)
    add(new T.Mesh(new T.CylinderGeometry(0.34, 0.28, 0.3, 16), std(0x9fb0c1, { roughness: 0.3, metalness: 0.3 })), -6.2, 1.8, 4.6, true)

    // 两架小飞机
    function plane(px, pz, rot) {
      var pg = new T.Group()
      var mat = std(0xf2f1ec, { roughness: 0.6 })
      var body = new T.Mesh(new T.CylinderGeometry(0.11, 0.11, 1.7, 16), mat)
      body.rotation.z = Math.PI / 2
      pg.add(body)
      var wing = new T.Mesh(new T.BoxGeometry(0.46, 0.05, 1.7), mat)
      pg.add(wing)
      var tailp = new T.Mesh(new T.BoxGeometry(0.24, 0.04, 0.78), mat)
      tailp.position.set(-0.72, 0.04, 0)
      pg.add(tailp)
      var tailfin = new T.Mesh(new T.BoxGeometry(0.3, 0.34, 0.05), std(0xd7d7d2, { roughness: 0.6 }))
      tailfin.position.set(-0.72, 0.16, 0)
      pg.add(tailfin)
      pg.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
      pg.position.set(px, 0.2, pz)
      pg.rotation.y = rot
      g.add(pg)
    }
    plane(5.4, 2.1, 0.35)
    plane(8.0, 3.0, 0.35)

    var TOP = new T.Vector3(0.16, 0.98, 0.34).normalize()
    var SLANT = new T.Vector3(0.34, 0.72, 1).normalize()
    function setView(which) {
      var dir = which === 'top' ? TOP : SLANT
      v.lookFromDir(dir, g, { margin: 0.9 })
    }
    DF.buttons(ctx.dock, [
      { id: 'top', label: '俯视 70°（对）' },
      { id: 'slant', label: '斜视 45°（错）' },
    ], 'top', setView)
    setView('top')
  }

  /* ---------------- blender-axis-y-up ---------------- */
  DF.demos['blender-axis-y-up'] = function (ctx) {
    var wrap = DF.el(
      '<div class="pp-panes">' +
        '<div class="pp-pane"><div class="pp-pane-view" id="by-l"></div>' +
        '<div class="pp-pane-label bad">✗ 直接照抄：发动机立起来</div></div>' +
        '<div class="pp-pane"><div class="pp-pane-view" id="by-r"></div>' +
        '<div class="pp-pane-label good">✓ root.rotation.x = -π/2：躺下</div></div>' +
      '</div>',
    )
    ctx.stage.appendChild(wrap)

    function buildEngine() {
      var g = new T.Group()
      var body = new T.Mesh(new T.CylinderGeometry(0.55, 0.62, 2.2, 28), std(0x9aa6b4, { roughness: 0.4, metalness: 0.55 }))
      body.castShadow = true
      g.add(body)
      var intake = new T.Mesh(new T.CylinderGeometry(0.68, 0.56, 0.35, 28), std(0xb8c2cc, { roughness: 0.35, metalness: 0.6 }))
      intake.position.y = 1.25
      intake.castShadow = true
      g.add(intake)
      var noz = new T.Mesh(new T.CylinderGeometry(0.62, 0.4, 0.95, 28), std(0x4e5864, { roughness: 0.4, metalness: 0.6 }))
      noz.position.y = -1.55
      noz.castShadow = true
      g.add(noz)
      for (var i = 0; i < 8; i++) {
        var a = (i / 8) * Math.PI * 2
        var blade = new T.Mesh(new T.BoxGeometry(0.08, 0.95, 0.26), std(0x7e8fa3, { metalness: 0.5, roughness: 0.35 }))
        blade.position.set(Math.cos(a) * 0.55, 0.62, Math.sin(a) * 0.55)
        blade.rotation.y = -a
        blade.castShadow = true
        g.add(blade)
      }
      var ring = new T.Mesh(new T.TorusGeometry(0.6, 0.07, 12, 40), std(0xa86e2e, { metalness: 0.5, roughness: 0.4 }))
      ring.rotation.x = Math.PI / 2
      ring.position.y = 0.05
      g.add(ring)
      return g
    }

    var opts = { fov: 30, theta: 0.9, phi: 1.05, autoRotate: false, bg: 0xf2f0ea }
    var left = DF.makeViewer(wrap.querySelector('#by-l'), Object.assign({}, opts))
    var right = DF.makeViewer(wrap.querySelector('#by-r'), Object.assign({}, opts))
    ;[left, right].forEach(function (v) {
      v.addGround({ size: 50, color: 0xe6e3db })
    })

    var e1 = buildEngine()
    left.scene.add(e1)
    left.dropToGround(e1)
    left.lookFromDir(new T.Vector3(0.9, 0.45, 1.3), e1, { margin: 1.12 })

    var e2 = buildEngine()
    e2.rotation.x = -Math.PI / 2
    right.scene.add(e2)
    right.dropToGround(e2)
    right.lookFromDir(new T.Vector3(0.9, 0.45, 1.3), e2, { margin: 1.04 })
  }

  /* ---------------- inline-svg-diagram ---------------- */
  DF.demos['inline-svg-diagram'] = function (ctx) {
    var wrap = DF.el(
      '<div class="svg-wrap">' +
        '<figure class="svg-fig" id="svg-fig">' +
          '<svg id="svg-diagram" viewBox="0 0 900 470" role="img" aria-label="裂隙—流体进入—沉淀 示意图">' +
            '<rect width="900" height="470" fill="#fafaf8"/>' +
            '<g font-family="\'JetBrains Mono\', Consolas, monospace" font-size="12" fill="#555">' +
              '<text x="64" y="48">01 · 裂隙</text>' +
              '<text x="352" y="48">02 · 流体进入</text>' +
              '<text x="646" y="48">03 · 沉淀</text>' +
            '</g>' +
            '<g font-family="\'PingFang SC\', \'Microsoft YaHei\', sans-serif" font-size="12" fill="#8a8a86">' +
              '<text x="64" y="72">地壳破裂，形成通道</text>' +
              '<text x="352" y="72">含矿流体沿裂隙下渗</text>' +
              '<text x="646" y="72">温度压力变化，矿物沉淀</text>' +
            '</g>' +
            '<line x1="54" y1="322" x2="846" y2="322" stroke="#d7d5cd" stroke-width="1.5"/>' +
            '<g stroke="#e4e2da" stroke-width="1" stroke-dasharray="3 8">' +
              '<line x1="54" y1="354" x2="846" y2="354"/>' +
              '<line x1="54" y1="410" x2="846" y2="410"/>' +
            '</g>' +
            '<polyline class="draw" pathLength="1" points="150,112 132,158 158,196 136,236 156,278 150,324" fill="none" stroke="#002fa7" stroke-width="2.6" stroke-linejoin="round"/>' +
            '<path class="draw" pathLength="1" d="M 300 96 C 300 150, 372 158, 372 210 S 300 258, 384 286 S 520 300, 566 326" fill="none" stroke="#002fa7" stroke-width="2" opacity=".82"/>' +
            '<path d="M 300 96 L 300 54" stroke="#002fa7" stroke-width="1.4" opacity=".5"/>' +
            '<path d="M 294 62 L 300 52 L 306 62" fill="none" stroke="#002fa7" stroke-width="1.4" opacity=".6"/>' +
            '<g fill="#002fa7">' +
              '<circle class="pulse" cx="594" cy="340" r="6"/>' +
              '<circle class="pulse" cx="626" cy="360" r="3.4" style="animation-delay:.2s"/>' +
              '<circle class="pulse" cx="664" cy="332" r="4.6" style="animation-delay:.45s"/>' +
              '<circle class="pulse" cx="704" cy="360" r="5.4" style="animation-delay:.15s"/>' +
              '<circle class="pulse" cx="742" cy="340" r="3.2" style="animation-delay:.6s"/>' +
              '<circle class="pulse" cx="782" cy="362" r="4.8" style="animation-delay:.35s"/>' +
              '<circle class="pulse" cx="814" cy="340" r="2.8" style="animation-delay:.5s"/>' +
              '<circle class="pulse" cx="676" cy="386" r="3" style="animation-delay:.8s"/>' +
              '<circle class="pulse" cx="752" cy="384" r="2.4" style="animation-delay:.25s"/>' +
            '</g>' +
            '<text x="64" y="436" font-family="\'JetBrains Mono\', Consolas, monospace" font-size="10" fill="#8a8a86">纯 SVG · viewBox 900×470 · 描线生长 stroke-dashoffset 1→0</text>' +
          '</svg>' +
          '<figcaption>示意图 · 据公开资料绘制（非按比例）</figcaption>' +
        '</figure>' +
      '</div>',
    )
    ctx.stage.appendChild(wrap)
    var fig = wrap.querySelector('#svg-fig')
    var svg = wrap.querySelector('#svg-diagram')
    DF.button(ctx.dock, '重播', function () {
      var clone = svg.cloneNode(true)
      svg.replaceWith(clone)
      svg = clone
    })
  }

  /* ---------------- deck-shell-hot-topic ---------------- */
  DF.demos['deck-shell-hot-topic'] = function (ctx) {
    var wrap = DF.el('<div class="ht-wrap"></div>')
    ctx.stage.appendChild(wrap)
    var frame = DF.scaledStage(wrap, 960, 540)
    frame.classList.add('ht-frame')

    frame.innerHTML =
      '<section class="ht-slide cover">' +
        '<div class="ht-kicker">热点选题 · 2026-12</div>' +
        '<h1>标题里放结论</h1>' +
        '<div class="ht-end">封面 · 一句话说清今天讲什么</div>' +
      '</section>' +
      '<section class="ht-slide">' +
        '<div class="ht-kicker">01 · 结论先行</div>' +
        '<h1>一句话结论</h1>' +
        '<div class="ht-facts">' +
          '<div><div class="v">1000<small>万人次</small></div><div class="l">安全承运旅客</div><div class="s">截至 2026-12-10 · 人民日报 2026-12-12</div></div>' +
          '<div><div class="v">70<small>余条</small></div><div class="l">航线</div><div class="s">官方口径</div></div>' +
          '<div><div class="v">14<small>万/条</small></div><div class="l">粗算：1000 万 ÷ 70 余条</div><div class="s">官方未公布单航线数据</div></div>' +
        '</div>' +
        '<div class="ht-foot">数字只放 3 个 · 每个数字下面写清口径与来源</div>' +
      '</section>' +
      '<section class="ht-slide">' +
        '<div class="ht-kicker">02 · 为什么</div>' +
        '<h1>把因果讲成三步</h1>' +
        '<div class="ht-three">' +
          '<div class="ht-card"><div class="n">01 · 现象</div><h3>来源给了什么</h3><p>数字、日期、来源 —— 原样放进这一页。</p></div>' +
          '<div class="ht-card"><div class="n">02 · 口径</div><h3>粗算要写明</h3><p>1000 万 ÷ 70 余条 ≈ 14 万/条，注明「粗算」。</p></div>' +
          '<div class="ht-card"><div class="n">03 · 边界</div><h3>没给的不展开</h3><p>机队规模、日利用率、客座率、国产化率 —— 本 deck 不补。</p></div>' +
        '</div>' +
        '<div class="ht-foot">因果页只放来源里出现过的数和口径</div>' +
      '</section>' +
      '<section class="ht-slide">' +
        '<div class="ht-kicker">03 · 别说过头</div>' +
        '<h1>它证明了什么 / 没证明什么</h1>' +
        '<ul class="ht-list">' +
          '<li>证明了：截至 2026-12-10，C919 安全承运旅客突破 1000 万人次</li>' +
          '<li>粗算：1000 万 ÷ 70 余条航线 ≈ 14 万/条（口径已标）</li>' +
          '<li>没证明：机队规模、日利用率、客座率、国产化率</li>' +
          '<li class="dim">报道没给的数字，不在这一页补</li>' +
        '</ul>' +
        '<div class="ht-foot">主动交代没证明的部分，是可信度来源</div>' +
      '</section>' +
      '<section class="ht-slide cover">' +
        '<div class="ht-kicker">04 · 收束</div>' +
        '<h1>先把口径说清楚，<br>再谈意义。</h1>' +
        '<div class="ht-end">一句能记住的话 · 停三秒</div>' +
      '</section>'

    var slides = Array.prototype.slice.call(frame.querySelectorAll('.ht-slide'))
    var idx = DF.THUMB ? 1 : 0
    var counter = document.createElement('span')
    counter.className = 'pp-readout'
    function show(i) {
      idx = (i + slides.length) % slides.length
      slides.forEach(function (s, k) { s.classList.toggle('on', k === idx) })
      counter.textContent = (idx + 1) + ' / ' + slides.length
    }
    DF.button(ctx.dock, '←', function () { show(idx - 1) })
    ctx.dock.appendChild(counter)
    DF.button(ctx.dock, '→', function () { show(idx + 1) })
    window.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') show(idx - 1)
      if (e.key === 'ArrowRight') show(idx + 1)
    })
    show(idx)
  }

  /* ---------------- deck-preview-modal ---------------- */
  DF.demos['deck-preview-modal'] = function (ctx) {
    var wrap = DF.el(
      '<div class="dp" id="dp">' +
        '<div class="dp-head">' +
          '<div class="dp-kicker">案例</div>' +
          '<h3>点「预览」看同源 iframe 浮层</h3>' +
        '</div>' +
        '<div class="dp-grid">' +
          '<article class="dp-card"><div class="dp-thumb">C919</div><h4>国产大飞机走到哪一步</h4><button type="button" class="dp-open" data-dp-title="国产大飞机走到哪一步">预览</button></article>' +
          '<article class="dp-card"><div class="dp-thumb">HIAF</div><h4>重离子加速器能做什么</h4><button type="button" class="dp-open" data-dp-title="重离子加速器能做什么">预览</button></article>' +
          '<article class="dp-card"><div class="dp-thumb">月壤</div><h4>月壤里的水留下了什么</h4><button type="button" class="dp-open" data-dp-title="月壤里的水留下了什么">预览</button></article>' +
        '</div>' +
        '<div class="dp-tips">' +
          '<span><b>ESC</b> 关闭</span>' +
          '<span><b>点背景</b> 关闭</span>' +
          '<span><b>标题栏</b> 在新窗口打开</span>' +
          '<span><b>同源 URL</b> 不是 file://</span>' +
        '</div>' +
      '</div>',
    )
    ctx.stage.appendChild(wrap)
    var host = wrap

    function sampleDoc(title) {
      return (
        '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>' +
        'html,body{height:100%;margin:0}' +
        'body{display:flex;align-items:center;justify-content:center;background:#fafaf8;color:#0a0a0a;font-family:"PingFang SC","Microsoft YaHei",sans-serif}' +
        '.s{width:86%;max-width:760px}' +
        '.k{font-family:Consolas,monospace;font-size:11px;letter-spacing:.16em;color:#767674;margin-bottom:18px}' +
        'h1{font-family:"Songti SC","Noto Serif CJK SC",serif;font-size:38px;font-weight:600;line-height:1.3;margin:0 0 18px;letter-spacing:-.01em}' +
        'p{font-size:13px;line-height:1.9;color:#3a3a38;margin:0}' +
        '.l{margin-top:28px;padding-top:14px;border-top:1px solid #e2e2de;display:flex;gap:26px;font-family:Consolas,monospace;font-size:10px;color:#767674}' +
        '</style></head><body><div class="s">' +
        '<div class="k">案例预览 · iframe srcdoc</div>' +
        '<h1>' + title + '</h1>' +
        '<p>这是同源 iframe 里的一份 deck 预览。标题栏保留「在新窗口打开」和「关闭」；按 ESC 或点背景也能关。</p>' +
        '<div class="l"><span>3D 演示页锻造</span><span>16:9</span><span>DEMO</span></div>' +
        '</div></body></html>'
      )
    }

    var openRef = null
    function closePreview() {
      if (openRef) {
        openRef.remove()
        openRef = null
        removeEventListener('keydown', onKey)
      }
    }
    function onKey(e) {
      if (e.key === 'Escape') closePreview()
    }
    function openPreview(title) {
      closePreview()
      var layer = document.createElement('div')
      layer.className = 'dp-layer'
      layer.innerHTML =
        '<div class="dp-win">' +
          '<div class="dp-bar">' +
            '<span class="title"></span>' +
            '<a href="#" data-dp-new>在新窗口打开</a>' +
            '<button type="button" data-dp-close>关闭</button>' +
          '</div>' +
          '<div class="dp-body"><iframe allow="fullscreen"></iframe></div>' +
        '</div>'
      layer.querySelector('.title').textContent = title
      layer.querySelector('iframe').srcdoc = sampleDoc(title)
      host.appendChild(layer)
      openRef = layer
      layer.addEventListener('click', function (e) {
        if (e.target === layer) closePreview()
      })
      layer.querySelector('[data-dp-close]').addEventListener('click', closePreview)
      layer.querySelector('[data-dp-new]').addEventListener('click', function (e) {
        e.preventDefault()
      })
      addEventListener('keydown', onKey)
      return layer
    }

    wrap.querySelectorAll('.dp-open').forEach(function (b) {
      b.addEventListener('click', function () {
        openPreview(b.getAttribute('data-dp-title'))
      })
    })

    if (DF.THUMB) {
      var layer = openPreview('国产大飞机走到哪一步')
      var iframe = layer.querySelector('iframe')
      return new Promise(function (resolve) {
        var done = false
        function fin() {
          if (done) return
          done = true
          resolve()
        }
        iframe.addEventListener('load', function () { setTimeout(fin, 120) })
        setTimeout(fin, 900)
      })
    }
  }

  /* ---------------- hot-topic-fact-guard ---------------- */
  DF.demos['hot-topic-fact-guard'] = function (ctx) {
    var wrap = DF.el(
      '<div class="fg">' +
        '<section class="fg-slide bad">' +
          '<div class="fg-kicker">✗ 常见写法</div>' +
          '<h3>这些数字，报道里没有</h3>' +
          '<ul>' +
            '<li><b>“日均执行约 200 班”</b><em>无来源</em></li>' +
            '<li><b>“已进入全球主流市场”</b><em>结论性表述，无依据</em></li>' +
            '<li><b>“在轨算力达到 XX PFLOPS”</b><em>报道没给具体数</em></li>' +
          '</ul>' +
          '<div class="fg-foot">把推测写成定论 → 观众会当成事实</div>' +
        '</section>' +
        '<section class="fg-slide good">' +
          '<div class="fg-kicker">✓ 应该这样写</div>' +
          '<h3>只写来源里出现过的数</h3>' +
          '<ul>' +
            '<li><b>截至 2026-12-10，C919 安全承运旅客突破 1000 万人次</b><em>来源：人民日报 2026-12-12</em></li>' +
            '<li><b>1000 万 ÷ 70 余条航线 ≈ 14 万/条</b><em>粗算，官方未公布单航线数据</em></li>' +
            '<li><b>机队规模、日利用率、客座率、国产化率</b><em>本 deck 不补</em></li>' +
          '</ul>' +
          '<div class="fg-foot">数字 + 来源 + 口径，才有分量</div>' +
        '</section>' +
      '</div>',
    )
    ctx.stage.appendChild(wrap)
  }

  /* ---------------- share-authorship-strip ---------------- */
  DF.demos['share-authorship-strip'] = function (ctx) {
    var svgs = [
      '<svg viewBox="0 0 200 110" aria-label="山">' +
        '<polygon points="0,105 40,45 70,70 100,25 140,80 170,50 200,105" fill="#e3e8dd" stroke="#4f6b47" stroke-width="1.4"/>' +
        '<line x1="100" y1="25" x2="100" y2="95" stroke="#7c9a6d"/>' +
      '</svg>',
      '<svg viewBox="0 0 200 110" aria-label="海">' +
        '<path d="M0 85 Q 60 75 100 88 T 200 80" fill="none" stroke="#4f6b47" stroke-width="1.6"/>' +
        '<path d="M0 96 Q 70 88 110 98 T 200 92" fill="none" stroke="#7c9a6d" stroke-width="1.2"/>' +
        '<circle cx="70" cy="45" r="18" fill="#e3e8dd" stroke="#4f6b47" stroke-width="1.4"/>' +
        '<line x1="70" y1="63" x2="70" y2="82" stroke="#4f6b47" stroke-width="1.4"/>' +
      '</svg>',
      '<svg viewBox="0 0 200 110" aria-label="林">' +
        '<path d="M10 102 L56 34 L102 102 Z" fill="#e3e8dd" stroke="#4f6b47" stroke-width="1.4"/>' +
        '<path d="M76 102 L122 44 L168 102 Z" fill="#e9ecdf" stroke="#4f6b47" stroke-width="1.4"/>' +
        '<line x1="56" y1="70" x2="56" y2="100" stroke="#7c9a6d"/>' +
        '<line x1="122" y1="78" x2="122" y2="100" stroke="#7c9a6d"/>' +
      '</svg>',
      '<svg viewBox="0 0 200 110" aria-label="云">' +
        '<path d="M0 78 Q 28 60 56 76 T 112 70 T 168 78 T 200 72" fill="none" stroke="#4f6b47" stroke-width="1.4"/>' +
        '<path d="M0 94 Q 34 80 68 92 T 134 88 T 200 92" fill="none" stroke="#7c9a6d" stroke-width="1.2"/>' +
        '<circle cx="140" cy="38" r="12" fill="#e3e8dd" stroke="#4f6b47" stroke-width="1.4"/>' +
        '<circle cx="158" cy="34" r="9" fill="#e9ecdf" stroke="#4f6b47" stroke-width="1.4"/>' +
      '</svg>',
    ]
    var cards = [
      { k: '山谷', h: '石头垒出来的村子', p: '几笔山脊线 + 一笔竖线，8% 的底色就够。' },
      { k: '海边', h: '向海而生的渔村', p: '一条水面曲线 + 两个圆当树冠，不抢正文。' },
      { k: '林间', h: '被森林包住的寨子', p: '同一套线宽和色值，四张卡片看起来是一组。' },
      { k: '云岭', h: '梯田上的慢生活', p: '读屏和「这图是什么」都能对上：每个 SVG 都有 aria-label。' },
    ]
    var cardsHtml = cards.map(function (c, i) {
      return (
        '<article class="sa-card">' +
          '<div class="sa-svg">' + svgs[i] + '</div>' +
          '<div class="sa-k">' + c.k + '</div>' +
          '<h3>' + c.h + '</h3>' +
          '<p>' + c.p + '</p>' +
        '</article>'
      )
    }).join('')
    var wrap = DF.el(
      '<div class="sa">' +
        '<div class="sa-head"><strong>浅底弱纹理 · 四村卡片</strong><span>SVG · 8–15% 透明度 · 同一线宽与色值</span></div>' +
        '<div class="sa-grid">' + cardsHtml + '</div>' +
      '</div>',
    )
    ctx.stage.appendChild(wrap)
  }

  /* ---------------- blender-headless ---------------- */
  DF.demos['blender-headless'] = function (ctx) {
    var wrap = DF.el(
      '<div class="bh">' +
        '<div class="bh-stage">' +
          '<img data-k="assembled" src="preview-assets/turbofan_assembled.jpg" alt="Blender 渲染的总装涡扇发动机">' +
          '<img data-k="exploded" src="preview-assets/turbofan_exploded.jpg" alt="Blender 渲染的拆解涡扇发动机">' +
        '</div>' +
        '<div class="bh-meta">' +
          '<span>Blender 4.3.2 · EEVEE Next · 1600×900</span>' +
          '<span><b>269</b> 个 mesh</span>' +
          '<span><b>52</b> 份唯一网格</span>' +
          '<span><b>13,216</b> 个唯一三角面</span>' +
          '<span>导出 <b>GLB</b></span>' +
        '</div>' +
      '</div>',
    )
    ctx.stage.appendChild(wrap)
    var imgs = Array.prototype.slice.call(wrap.querySelectorAll('.bh-stage img'))
    function show(id) {
      imgs.forEach(function (img) { img.classList.toggle('on', img.getAttribute('data-k') === id) })
    }
    DF.buttons(ctx.dock, [
      { id: 'assembled', label: '总装' },
      { id: 'exploded', label: '拆解' },
    ], 'assembled', show)
    show('assembled')
    return Promise.all(imgs.map(function (img) {
      return new Promise(function (resolve) {
        if (img.complete) return resolve()
        img.addEventListener('load', resolve)
        img.addEventListener('error', resolve)
      })
    }))
  }
})()
