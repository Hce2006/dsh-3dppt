/* ============================================================================
   3D 演示页锻造 · 素材预览（第三轮新增的 4 条）
   terrain-stepped / section-clip / callout-labels / procedural-materials
   独立成文件：不改老 demo，只复用 preview-core 的取景器和 DF.makeTurbofan。
   ========================================================================== */
(function () {
  'use strict'

  var T = window.THREE
  var DF = window.DF
  if (!T || !DF) return
  DF.demos = DF.demos || {}

  function std(color, opt) {
    return new T.MeshStandardMaterial(
      Object.assign({ color: color, roughness: 0.75, metalness: 0.05 }, opt || {}),
    )
  }

  function addGroundFor(v, color) {
    var g = v.addGround({ size: 80, color: color === undefined ? 0xe7e4dc : color })
    g.position.y = -0.002
    return g
  }

  /* ==========================================================================
     1) terrain-stepped · 分阶等高线地形沙盘
     ========================================================================== */
  DF.demos['terrain-stepped'] = function (ctx) {
    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.74, phi: 0.98,
      autoRotate: !DF.THUMB, autoSpeed: 0.11,
      bg: 0xece9e1,
    })
    addGroundFor(v, 0xe8e4dc)

    var N = 88
    var SIZE = 6.2
    var MAXH = 1.5
    var V = N + 1
    var field = new Float32Array(V * V)

    function raw(x, z) {
      var a = Math.exp(-((x + 0.95) * (x + 0.95) + (z + 0.55) * (z + 0.55)) / 0.72)
      var b = Math.exp(-((x - 0.35) * (x - 0.35) + (z - 0.1) * (z - 0.1)) / 0.55) * 0.78
      var c = Math.exp(-((x - 0.6) * (x - 0.6) + (z + 0.95) * (z + 0.95)) / 0.5) * 0.55
      var d = Math.exp(-((x + 0.3) * (x + 0.3) + (z - 1.15) * (z - 1.15)) / 0.42) * 0.42
      var ridge = 0.16 * Math.sin(2.1 * x + 1.3 * z) * Math.cos(1.9 * z - 0.8 * x) * (a + b + 0.3)
      var grain =
        0.055 * Math.sin(8.7 * x + 0.4) * Math.cos(6.3 * z + 1.1) +
        0.03 * Math.sin(16.2 * x - 5.1 * z) +
        0.02 * Math.cos(11.4 * z + 3.7 * x)
      return Math.max(0, a + b + c + d + ridge + grain - 0.12)
    }

    var lo = Infinity
    var hi = -Infinity
    for (var iz0 = 0; iz0 < V; iz0++) {
      for (var ix0 = 0; ix0 < V; ix0++) {
        var val = raw((ix0 / N - 0.5) * SIZE, (iz0 / N - 0.5) * SIZE)
        field[iz0 * V + ix0] = val
        if (val < lo) lo = val
        if (val > hi) hi = val
      }
    }
    var span = hi - lo || 1
    for (var i0 = 0; i0 < field.length; i0++) field[i0] = (field[i0] - lo) / span

    // 海拔色带：低处松石绿 → 中段草甸 → 高处沙岩 → 峰顶雪白
    var STOPS = [
      [0.0, 0x2f5c53],
      [0.1, 0x3f6f58],
      [0.28, 0x5d8463],
      [0.48, 0x93a578],
      [0.64, 0xc7b78f],
      [0.82, 0xe6dcc7],
      [1.0, 0xf7f5ef],
    ]
    function ramp(t) {
      t = DF.clamp(t, 0, 1)
      for (var k = 1; k < STOPS.length; k++) {
        if (t <= STOPS[k][0]) {
          var a = STOPS[k - 1]
          var b = STOPS[k]
          var f = (t - a[0]) / (b[0] - a[0] || 1)
          return new T.Color(a[1]).lerp(new T.Color(b[1]), f)
        }
      }
      return new T.Color(STOPS[STOPS.length - 1][1])
    }

    var root = new T.Group()
    root.position.y = 0.27
    v.scene.add(root)

    // 展台：深色底座 + 一圈黄铜色包边
    var plinth = new T.Mesh(new T.BoxGeometry(SIZE + 0.34, 0.26, SIZE + 0.34), std(0x2d2f2c, { roughness: 0.68, metalness: 0.18 }))
    plinth.position.y = -0.13
    plinth.castShadow = true
    plinth.receiveShadow = true
    root.add(plinth)
    var lip = new T.Mesh(new T.BoxGeometry(SIZE + 0.42, 0.04, SIZE + 0.42), std(0x9a8d77, { roughness: 0.5, metalness: 0.3 }))
    lip.position.y = 0.0
    lip.receiveShadow = true
    root.add(lip)

    var positions = new Float32Array(V * V * 3)
    var colors = new Float32Array(V * V * 3)
    var index = new Uint16Array(N * N * 6)
    var q = 0
    for (var iz1 = 0; iz1 < N; iz1++) {
      for (var ix1 = 0; ix1 < N; ix1++) {
        var a = iz1 * V + ix1
        var b = a + 1
        var c = a + V
        var d = c + 1
        index[q++] = a
        index[q++] = c
        index[q++] = b
        index[q++] = b
        index[q++] = c
        index[q++] = d
      }
    }

    var geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(positions, 3))
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    geo.setIndex(new T.BufferAttribute(index, 1))
    var terrainMat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.9, metalness: 0, side: T.DoubleSide,
    })
    var terrain = new T.Mesh(geo, terrainMat)
    terrain.castShadow = true
    terrain.receiveShadow = true
    root.add(terrain)

    // 低处是一汪平静的水（半透明青色水面），把 0 高度的大片平地和展台分开；
    // 同时避免地形底面与展台顶面共面产生 z-fighting。
    var water = new T.Mesh(
      new T.PlaneGeometry(SIZE + 0.02, SIZE + 0.02),
      new T.MeshStandardMaterial({ color: 0x3c6f77, roughness: 0.42, metalness: 0.05 }),
    )
    water.rotation.x = -Math.PI / 2
    water.position.y = 0.035
    water.receiveShadow = true
    root.add(water)

    var levels = 16
    var smooth = false
    var contoursOn = true
    var contourLines = null
    var lineMat = new T.LineBasicMaterial({ color: 0x1c2925, transparent: true, opacity: 0.4 })

    function buildContours() {
      if (contourLines) {
        root.remove(contourLines)
        contourLines.geometry.dispose()
        contourLines = null
      }
      if (!contoursOn) return
      var seg = []
      var dx = SIZE / N
      var dz = SIZE / N
      function cross(ax, az, ah, bx, bz, bh, t) {
        var f = (t - ah) / ((bh - ah) || 1e-9)
        return [ax + (bx - ax) * f, az + (bz - az) * f]
      }
      for (var k = 1; k < levels; k++) {
        var t = k / levels
        var y = t * MAXH + 0.006
        for (var cz = 0; cz < N; cz++) {
          for (var cx = 0; cx < N; cx++) {
            var i00 = cz * V + cx
            var h00 = field[i00]
            var h10 = field[i00 + 1]
            var h01 = field[i00 + V]
            var h11 = field[i00 + V + 1]
            var x0 = (cx / N - 0.5) * SIZE
            var z0 = (cz / N - 0.5) * SIZE
            var pts = []
            if ((h00 < t && t <= h10) || (h10 < t && t <= h00)) pts.push(cross(x0, z0, h00, x0 + dx, z0, h10, t))
            if ((h10 < t && t <= h11) || (h11 < t && t <= h10)) pts.push(cross(x0 + dx, z0, h10, x0 + dx, z0 + dz, h11, t))
            if ((h01 < t && t <= h11) || (h11 < t && t <= h01)) pts.push(cross(x0, z0 + dz, h01, x0 + dx, z0 + dz, h11, t))
            if ((h00 < t && t <= h01) || (h01 < t && t <= h00)) pts.push(cross(x0, z0, h00, x0, z0 + dz, h01, t))
            if (pts.length === 2) {
              seg.push(pts[0][0], y, pts[0][1], pts[1][0], y, pts[1][1])
            } else if (pts.length === 4) {
              seg.push(
                pts[0][0], y, pts[0][1], pts[1][0], y, pts[1][1],
                pts[2][0], y, pts[2][1], pts[3][0], y, pts[3][1],
              )
            }
          }
        }
      }
      var lg = new T.BufferGeometry()
      lg.setAttribute('position', new T.BufferAttribute(new Float32Array(seg), 3))
      contourLines = new T.LineSegments(lg, lineMat)
      contourLines.renderOrder = 2
      root.add(contourLines)
    }

    function rebuildTerrain() {
      for (var iz = 0; iz < V; iz++) {
        for (var ix = 0; ix < V; ix++) {
          var idx = iz * V + ix
          var h = field[idx]
          var j = idx * 3
          positions[j] = (ix / N - 0.5) * SIZE
          positions[j + 1] = (smooth ? h : Math.round(h * levels) / levels) * MAXH
          positions[j + 2] = (iz / N - 0.5) * SIZE
          var col = ramp(h)
          colors[j] = col.r
          colors[j + 1] = col.g
          colors[j + 2] = col.b
        }
      }
      geo.attributes.position.needsUpdate = true
      geo.attributes.color.needsUpdate = true
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
      geo.computeBoundingBox()
      buildContours()
    }

    var readout = DF.el('<span class="pp-readout">16 阶 · 等高线开</span>')
    ctx.dock.appendChild(readout)
    function updateReadout() {
      readout.textContent = (smooth ? '光滑' : levels + ' 阶') + ' · 等高线' + (contoursOn ? '开' : '关')
    }

    var contourBtn = DF.button(ctx.dock, '等高线：开', function () {
      contoursOn = !contoursOn
      contourBtn.textContent = contoursOn ? '等高线：开' : '等高线：关'
      contourBtn.classList.toggle('on', contoursOn)
      buildContours()
      updateReadout()
    })
    contourBtn.classList.add('on')

    DF.buttons(ctx.dock, [
      { id: 'stepped', label: '分阶地形' },
      { id: 'smooth', label: '光滑地形' },
    ], 'stepped', function (id) {
      smooth = id === 'smooth'
      rebuildTerrain()
      updateReadout()
    })

    DF.slider(ctx.dock, {
      label: '层数', min: 4, max: 40, value: levels, step: 1,
      format: function (n) { return n + ' 层' },
      onInput: function (val) {
        levels = Math.round(val)
        rebuildTerrain()
        updateReadout()
      },
    })

    rebuildTerrain()
    v.lookFromDir(new T.Vector3(1.02, 0.82, 1.3), root, { margin: 1.06 })
    updateReadout()
  }

  /* ==========================================================================
     2) section-clip · 剖切面滑杆：clippingPlanes 切开总装看内部
     ========================================================================== */
  DF.demos['section-clip'] = function (ctx) {
    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.88, phi: 1.06,
      autoRotate: false,
      bg: 0xe9e6de,
    })
    addGroundFor(v, 0xe3dfd6)

    var fan = DF.makeTurbofan()
    v.scene.add(fan.root)
    v.dropToGround(fan.root)
    fan.root.updateMatrixWorld(true)
    v.lookFromDir(new T.Vector3(1.05, 0.66, 1.18), fan.root, { margin: 1.08 })
    // 朝观众的那半边被切掉了，视线往 -x 挪一点，画面才居中（不要再推近，否则机匣会出画）
    v.state.target.x -= 0.12
    v.applyCamera()

    // 平面法线指向 -x，constant = c 时保留 x <= c 的一半。
    // 相机在 +x 侧，所以默认 c = 0 会把朝向观众的那半边切掉，露出风扇 / 压气机 / 燃烧室 / 涡轮。
    var plane = new T.Plane(new T.Vector3(-1, 0, 0), 0)
    var clipOn = true
    var cutValue = 0
    var OFF = 1e6
    // 用局部剖切（只给发动机的材质挂 clippingPlanes），地面和阴影不被切掉。
    v.renderer.localClippingEnabled = true
    fan.root.traverse(function (o) {
      if (!o.isMesh) return
      var mats = Array.isArray(o.material) ? o.material : [o.material]
      mats.forEach(function (m) {
        m.clippingPlanes = [plane]
        m.clipShadows = true
        m.needsUpdate = true
      })
    })

    var readout = DF.el('<span class="pp-readout">保留 x ≤ +0.00</span>')
    ctx.dock.appendChild(readout)
    function updateReadout() {
      readout.textContent = clipOn ? '保留 x ≤ ' + (cutValue >= 0 ? '+' : '') + cutValue.toFixed(2) : '剖切：关'
    }

    var btn = DF.button(ctx.dock, '剖切：开', function () {
      clipOn = !clipOn
      plane.constant = clipOn ? cutValue : OFF
      btn.textContent = clipOn ? '剖切：开' : '剖切：关'
      btn.classList.toggle('on', clipOn)
      updateReadout()
    })
    btn.classList.add('on')

    DF.slider(ctx.dock, {
      label: '剖切位置', min: -0.85, max: 1.05, value: 0, step: 0.01,
      format: function (n) { return (n >= 0 ? '+' : '') + n.toFixed(2) },
      onInput: function (val) {
        cutValue = val
        plane.constant = cutValue
        if (!clipOn) {
          clipOn = true
          btn.textContent = '剖切：开'
          btn.classList.add('on')
        }
        updateReadout()
      },
    })
    updateReadout()
  }

  /* ==========================================================================
     3) callout-labels · 3D 标注引线：HTML 标签钉在模型上的点
     ========================================================================== */
  DF.demos['callout-labels'] = function (ctx) {
    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.86, phi: 1.02,
      // 标注的初排是照着这个机位调的；自动转起来标签会互相撞，留手动拖拽就够。
      autoRotate: false,
      bg: 0xe9e6de,
    })
    addGroundFor(v, 0xe3dfd6)

    var fan = DF.makeTurbofan()
    v.scene.add(fan.root)
    v.dropToGround(fan.root)
    fan.root.updateMatrixWorld(true)
    v.lookFromDir(new T.Vector3(0.98, 0.64, 1.28), fan.root, { margin: 1.06 })
    // 给标签留一点画幅
    v.state.radius *= 1.16
    v.applyCamera()

    var layer = DF.el('<div class="cl-layer"><svg class="cl-lines" xmlns="http://www.w3.org/2000/svg"></svg></div>')
    ctx.stage.appendChild(layer)
    var svg = layer.querySelector('svg')

    // 局部坐标（root 局部系：y 是发动机轴向，z 是径向；root 绕 x 转了 -90°）。
    // 点选在朝向相机的 +x 侧、径向 +z（世界系的上方），贴在各自外表面附近。
    var items = [
      { title: '风扇', sub: '20 片宽弦转子叶片', at: [0.73, -1.75, 0.61], dx: -70, dy: -67 },
      { title: '压气机', sub: '3 级 · 逐级增压', at: [0.52, -0.12, 0.34], dx: -58, dy: -118 },
      { title: '燃烧室', sub: '16 个燃油喷嘴', at: [0.43, 1.38, 0.3], dx: -92, dy: 46 },
      { title: '涡轮', sub: '3 级涡轮做功', at: [0.42, 2.18, 0.28], dx: 16, dy: 62 },
      { title: '尾喷管', sub: '收敛通道 · 高速排气', at: [0.47, 3.0, 0.32], dx: 64, dy: 54 },
    ]

    items.forEach(function (it, idx) {
      it.world = fan.root.localToWorld(new T.Vector3(it.at[0], it.at[1], it.at[2]))
      it.el = DF.el(
        '<div class="cl-label"><i>' + (idx + 1) + '</i><div><b>' + DF.esc(it.title) + '</b><span>' +
        DF.esc(it.sub) + '</span></div></div>',
      )
      layer.appendChild(it.el)
      it.line = document.createElementNS('http://www.w3.org/2000/svg', 'line')
      it.dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      it.dot.setAttribute('r', '4')
      svg.appendChild(it.line)
      svg.appendChild(it.dot)
    })

    var tmp = new T.Vector3()
    var lastW = 0
    var lastH = 0
    function tick() {
      requestAnimationFrame(tick)
      if (!layer.isConnected) return
      var w = layer.clientWidth || 1
      var h = layer.clientHeight || 1
      if (w !== lastW || h !== lastH) {
        lastW = w
        lastH = h
        svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
      }
      var k = h / 540
      v.camera.updateMatrixWorld()
      for (var i = 0; i < items.length; i++) {
        var it = items[i]
        tmp.copy(it.world).project(v.camera)
        var sx = (tmp.x * 0.5 + 0.5) * w
        var sy = (-tmp.y * 0.5 + 0.5) * h
        var ok = tmp.z > -1 && tmp.z < 1 && sx > -40 && sx < w + 40 && sy > -40 && sy < h + 40
        if (!ok) {
          it.el.style.display = 'none'
          it.line.style.display = 'none'
          it.dot.style.display = 'none'
          continue
        }
        it.el.style.display = ''
        var lw = it.el.offsetWidth || 120
        var lh = it.el.offsetHeight || 40
        var lx = DF.clamp(sx + it.dx * k, 8, Math.max(8, w - lw - 8))
        var ly = DF.clamp(sy + it.dy * k, 8, Math.max(8, h - lh - 8))
        it.el.style.transform = 'translate(' + lx + 'px,' + ly + 'px)'
        // 标签在锚点上方 → 线连到底边中点；在下方 → 线连到顶边中点。
        var ey = it.dy < 0 ? ly + lh : ly
        var ex = lx + lw / 2
        it.line.style.display = ''
        it.dot.style.display = ''
        it.line.setAttribute('x1', sx.toFixed(1))
        it.line.setAttribute('y1', sy.toFixed(1))
        it.line.setAttribute('x2', ex.toFixed(1))
        it.line.setAttribute('y2', ey.toFixed(1))
        it.dot.setAttribute('cx', sx.toFixed(1))
        it.dot.setAttribute('cy', sy.toFixed(1))
      }
    }
    tick()

    var on = true
    var btn = DF.button(ctx.dock, '标注：开', function () {
      on = !on
      layer.style.display = on ? '' : 'none'
      btn.textContent = on ? '标注：开' : '标注：关'
      btn.classList.toggle('on', on)
    })
    btn.classList.add('on')
  }

  /* ==========================================================================
     4) procedural-materials · 程序化材质：Canvas 噪声画大理石 / 木纹 / 拉丝金属
     ========================================================================== */
  DF.demos['procedural-materials'] = function (ctx) {
    var v = DF.makeViewer(ctx.stage, {
      fov: 30, theta: 0.2, phi: 1.32,
      autoRotate: !DF.THUMB, autoSpeed: 0.08,
      bg: 0xe9e6df,
    })
    addGroundFor(v, 0xe4e0d7)

    function hash2(x, y) {
      var n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
      return n - Math.floor(n)
    }
    function noise2(x, y) {
      var xi = Math.floor(x)
      var yi = Math.floor(y)
      var xf = x - xi
      var yf = y - yi
      var u = xf * xf * (3 - 2 * xf)
      var w = yf * yf * (3 - 2 * yf)
      var a = hash2(xi, yi)
      var b = hash2(xi + 1, yi)
      var c = hash2(xi, yi + 1)
      var d = hash2(xi + 1, yi + 1)
      return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w
    }
    function fbm(x, y) {
      var s = 0
      var a = 0.5
      var f = 1
      for (var i0 = 0; i0 < 4; i0++) {
        s += a * noise2(x * f, y * f)
        a *= 0.5
        f *= 2.02
      }
      return s
    }
    function mix(a, b, t) {
      t = DF.clamp(t, 0, 1)
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
    }

    var cMarbleLight = [236, 232, 223]
    var cMarbleMid = [196, 189, 176]
    var cMarbleDark = [74, 76, 82]
    var cGold = [181, 138, 86]
    function marble(u, v0) {
      // 用圆柱坐标 (cos, sin) 采样噪声：u 绕球一圈首尾相接，背面没有接缝
      var ang = u * Math.PI * 2
      var cx = Math.cos(ang)
      var sz = Math.sin(ang)
      var turb = fbm(cx * 1.7 + 4.3, sz * 1.7 + v0 * 3.6)
      var wave = Math.sin((v0 * 3.4 + cx * 1.9 + sz * 0.9 + turb * 3.2) * 2.0)
      var cloud = fbm(cx * 1.2 + 2.0, sz * 1.2 + v0 * 2.4 + 5.5)
      var base = mix(cMarbleLight, cMarbleMid, DF.clamp(cloud * 1.2 - 0.15, 0, 1))
      var vein = Math.pow(1 - Math.abs(wave), 12)
      var vein2 = Math.pow(1 - Math.abs(Math.sin((cx * 1.9 - v0 * 2.6 + sz * 1.2 + turb * 4.0) * 2.0)), 18)
      var c = mix(base, cMarbleDark, DF.clamp(vein * 0.85 + vein2 * 0.35, 0, 1))
      var gold = Math.pow(1 - Math.abs(Math.sin((cx * 1.4 + v0 * 2.8 - sz * 0.8 + turb * 4.0) * 2.0 + 1.3)), 22)
      return mix(c, cGold, gold * 0.35)
    }

    var cWoodDark = [86, 55, 33]
    var cWoodMid = [150, 103, 62]
    var cWoodLight = [206, 163, 112]
    function wood(u, v0) {
      // 车床车出来的木球：年轮只随纬度 v 变化，u 只通过 cos/sin 扰动 → 绕球一周连续
      var ang = u * Math.PI * 2
      var cx = Math.cos(ang)
      var sz = Math.sin(ang)
      var warp = fbm(cx * 1.8 + 3.1, sz * 1.8 + v0 * 2.6) * 0.9 + 0.3 * fbm(cx * 4.2 + 7.3, sz * 4.2 + v0 * 5.0)
      var rr = Math.abs(v0 - 0.5) * 2.0
      var rings = Math.sin((rr * 12 + warp * 2.0) * Math.PI)
      var t = 0.5 + 0.5 * rings
      t = t * 0.82 + 0.18 * fbm(cx * 5.0 + 9.0, sz * 5.0 + v0 * 9.0)
      var c = mix(cWoodDark, cWoodLight, DF.clamp(t, 0, 1))
      c = mix(c, cWoodMid, 0.26)
      var pores = 0.5 + 0.5 * Math.sin(v0 * 210 + fbm(cx * 8 + 2, sz * 8 + v0 * 17) * 7)
      return mix(c, cWoodDark, 0.1 * pores)
    }

    var cMetalDark = [96, 100, 108]
    var cMetalLight = [224, 228, 232]
    function metal(u, v0, px, py) {
      var ang = u * Math.PI * 2
      var streak = noise2(Math.cos(ang) * 2.4 + 11.3, Math.sin(ang) * 1.6 + py * 0.5)
      var row = hash2(0, py * 0.37 + 1.3)
      var grain = hash2(Math.cos(ang) * 31 + 5, py * 0.25) * 0.12
      var t = DF.clamp(0.35 + 0.35 * streak + 0.25 * row + grain, 0, 1)
      var c = mix(cMetalDark, cMetalLight, t)
      var band = Math.exp(-Math.pow((v0 - 0.5) / 0.24, 2)) * 22
      return [Math.min(255, c[0] + band), Math.min(255, c[1] + band), Math.min(255, c[2] + band)]
    }

    function canvasTex(size, painter) {
      var c = document.createElement('canvas')
      c.width = c.height = size
      var g = c.getContext('2d')
      var img = g.createImageData(size, size)
      var d = img.data
      for (var y = 0; y < size; y++) {
        for (var x = 0; x < size; x++) {
          var rgb = painter(x / size, y / size, x, y)
          var j = (y * size + x) * 4
          d[j] = rgb[0]
          d[j + 1] = rgb[1]
          d[j + 2] = rgb[2]
          d[j + 3] = 255
        }
      }
      g.putImageData(img, 0, 0)
      var tex = new T.CanvasTexture(c)
      tex.wrapS = tex.wrapT = T.RepeatWrapping
      if (T.sRGBEncoding !== undefined) tex.encoding = T.sRGBEncoding
      var cap = v.renderer.capabilities.getMaxAnisotropy ? v.renderer.capabilities.getMaxAnisotropy() : 1
      tex.anisotropy = Math.min(4, cap)
      return tex
    }

    var texMarble = canvasTex(512, marble)
    var texWood = canvasTex(512, wood)
    var texMetal = canvasTex(512, metal)
    var mats = [
      new T.MeshStandardMaterial({ map: texMarble, roughness: 0.34, metalness: 0.04 }),
      new T.MeshStandardMaterial({ map: texWood, roughness: 0.58, metalness: 0.0 }),
      new T.MeshStandardMaterial({ map: texMetal, roughness: 0.3, metalness: 0.62 }),
    ]

    var root = new T.Group()
    v.scene.add(root)
    var plinthMat = std(0x2c2d2b, { roughness: 0.5, metalness: 0.25 })
    var collarMat = std(0xb08a4f, { roughness: 0.45, metalness: 0.5 })
    var xs = [-2.05, 0, 2.05]
    var spheres = []
    xs.forEach(function (x, i) {
      var p = new T.Mesh(new T.CylinderGeometry(0.46, 0.54, 0.26, 44), plinthMat)
      p.position.set(x, 0.13, 0)
      p.castShadow = true
      p.receiveShadow = true
      root.add(p)
      var s = new T.Mesh(new T.SphereGeometry(0.84, 64, 44), mats[i])
      s.position.set(x, 1.115, 0)
      s.rotation.y = i * 1.3
      s.castShadow = true
      s.receiveShadow = true
      root.add(s)
      spheres.push(s)
      var collar = new T.Mesh(new T.CylinderGeometry(0.34, 0.42, 0.06, 40), collarMat)
      collar.position.set(x, 0.29, 0)
      root.add(collar)
    })

    v.lookFromDir(new T.Vector3(0.26, 0.28, 1.5), root, { margin: 1.04 })
    var overviewTarget = v.state.target.clone()
    var overviewRadius = v.state.radius

    var readout = DF.el('<span class="pp-readout">3 种材质 · 512² CanvasTexture</span>')
    ctx.dock.appendChild(readout)

    var LABELS = { all: '3 种材质 · 512² CanvasTexture', marble: '大理石 · 域扭曲 + 细脉', wood: '木纹 · 车削年轮 + 木孔', metal: '拉丝金属 · 横向拖尾噪声' }
    function pick(id) {
      readout.textContent = LABELS[id]
      if (id === 'all') {
        v.state.target.copy(overviewTarget)
        v.state.radius = overviewRadius
      } else {
        var idx = id === 'marble' ? 0 : id === 'wood' ? 1 : 2
        v.state.target.set(xs[idx], 1.05, 0)
        v.state.radius = 3.4
      }
      v.applyCamera()
    }

    DF.buttons(ctx.dock, [
      { id: 'all', label: '全景' },
      { id: 'marble', label: '大理石' },
      { id: 'wood', label: '木纹' },
      { id: 'metal', label: '拉丝金属' },
    ], 'all', pick)
  }
})()
