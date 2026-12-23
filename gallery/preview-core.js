/* ============================================================================
   3D 演示页锻造 · 素材预览：公共工具
   - DF.makeViewer：一套小的 Three.js 取景器（灯光总强度 < 1、手动轨道、滚轮缩放）
   - DF.slider / DF.buttons：右下角控制坞的零件
   - DF.scaledStage：把 960×540 的设计稿等比缩放到容器里（HTML 类预览用）
   - 约定：body.thumb（?thumb=1）时隐藏说明卡和控制坞，只留画面（生成缩略图用）
   ========================================================================== */
(function () {
  'use strict'

  var T = window.THREE
  var DF = (window.DF = window.DF || {})
  var qs = new URLSearchParams(location.search)

  DF.params = qs
  DF.THUMB = qs.has('thumb')
  if (DF.THUMB) document.body.classList.add('thumb')

  var esc = (s) =>
    String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  DF.esc = esc

  DF.el = function (html) {
    var t = document.createElement('template')
    t.innerHTML = String(html).trim()
    return t.content.firstElementChild
  }

  DF.clamp = function (v, a, b) {
    return Math.max(a, Math.min(b, v))
  }

  /* ---------------- 控制坞零件 ---------------- */
  DF.button = function (dock, label, onClick, opts) {
    opts = opts || {}
    var b = document.createElement('button')
    b.type = 'button'
    b.className = 'pp-btn' + (opts.cls ? ' ' + opts.cls : '')
    b.textContent = label
    b.addEventListener('click', onClick)
    dock.appendChild(b)
    return b
  }

  DF.slider = function (dock, opts) {
    var wrap = DF.el(
      '<label class="pp-slider">' +
        '<span class="pp-slider-k">' + esc(opts.label || '') + '</span>' +
        '<input type="range" min="' + (opts.min == null ? 0 : opts.min) + '" max="' +
        (opts.max == null ? 100 : opts.max) + '" step="' + (opts.step || 1) +
        '" value="' + (opts.value == null ? 0 : opts.value) + '">' +
        '<span class="pp-slider-v"></span>' +
        '</label>',
    )
    var input = wrap.querySelector('input')
    var val = wrap.querySelector('.pp-slider-v')
    var fmt = opts.format || ((v) => String(v))
    val.textContent = fmt(Number(input.value))
    input.addEventListener('input', () => {
      var v = Number(input.value)
      val.textContent = fmt(v)
      opts.onInput && opts.onInput(v)
    })
    dock.appendChild(wrap)
    return { wrap: wrap, input: input, value: () => Number(input.value) }
  }

  // 一组互斥按钮；返回 setActive(id)
  DF.buttons = function (dock, items, activeId, onPick) {
    var map = {}
    var buttons = items.map((it) => {
      var b = DF.button(
        dock,
        it.label,
        () => {
          setActive(it.id)
          onPick && onPick(it.id)
        },
        { cls: it.cls || '' },
      )
      map[it.id] = b
      return b
    })
    function setActive(id) {
      buttons.forEach((b, i) => b.classList.toggle('on', items[i].id === id))
    }
    setActive(activeId)
    return { setActive: setActive, buttons: buttons }
  }

  /* ---------------- 小取景器 ---------------- */
  DF.makeViewer = function (parent, opt) {
    opt = opt || {}
    if (!T) throw new Error('three.js 没有加载')

    var host = document.createElement('div')
    host.className = 'pp-viewer'
    parent.appendChild(host)

    var renderer = new T.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
    })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    if ('outputEncoding' in renderer && T.sRGBEncoding !== undefined) {
      renderer.outputEncoding = T.sRGBEncoding
    }
    renderer.shadowMap.enabled = opt.shadows !== false
    renderer.shadowMap.type = T.PCFSoftShadowMap
    renderer.setClearColor(opt.bg !== undefined ? opt.bg : 0xf2f0ea, 1)
    host.appendChild(renderer.domElement)

    var scene = new T.Scene()
    var camera = new T.PerspectiveCamera(opt.fov || 32, 1, 0.05, 800)

    // 默认灯光：0.42 + 0.42 + 0.12 = 0.96 < 1（白底不过曝）
    var hemi = new T.HemisphereLight(
      opt.hemiColor !== undefined ? opt.hemiColor : 0xffffff,
      opt.groundColor !== undefined ? opt.groundColor : 0xd9d8d2,
      opt.hemi !== undefined ? opt.hemi : 0.42,
    )
    var key = new T.DirectionalLight(0xffffff, opt.key !== undefined ? opt.key : 0.42)
    key.position.set(6, 10, 7)
    key.castShadow = renderer.shadowMap.enabled
    if (key.castShadow) {
      key.shadow.mapSize.set(1024, 1024)
      key.shadow.bias = -0.0008
      key.shadow.normalBias = 0.02
    }
    var fill = new T.DirectionalLight(
      opt.fillColor !== undefined ? opt.fillColor : 0xdfe8ff,
      opt.fill !== undefined ? opt.fill : 0.12,
    )
    fill.position.set(-7, 4, -6)
    scene.add(hemi, key, fill)
    scene.add(key.target)

    var st = {
      target: new T.Vector3(0, 0, 0),
      radius: opt.radius || 10,
      theta: opt.theta !== undefined ? opt.theta : 0.72,
      phi: opt.phi !== undefined ? opt.phi : 1.15,
      minPhi: 0.1,
      maxPhi: Math.PI / 2 - 0.02,
      minRadius: 0.3,
      maxRadius: 400,
      autoRotate: opt.autoRotate !== false,
      autoSpeed: opt.autoSpeed !== undefined ? opt.autoSpeed : 0.14,
      drag: false,
      lastX: 0,
      lastY: 0,
    }

    function applyCamera() {
      var sp = Math.sin(st.phi)
      var cp = Math.cos(st.phi)
      camera.position.set(
        st.target.x + st.radius * sp * Math.sin(st.theta),
        st.target.y + st.radius * cp,
        st.target.z + st.radius * sp * Math.cos(st.theta),
      )
      camera.lookAt(st.target)
    }

    function dirOf(theta, phi) {
      return new T.Vector3(
        Math.sin(phi) * Math.sin(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.cos(theta),
      )
    }

    // 按包围盒 8 个角在相机右 / 上轴上的投影反推距离（见素材 camera-fit）
    function fitBox(box, fopt) {
      fopt = fopt || {}
      if (!box || box.isEmpty()) return box
      var center = box.getCenter(new T.Vector3())
      var size = box.getSize(new T.Vector3())
      var fov = ((fopt.fov || camera.fov) * Math.PI) / 180
      var aspect = camera.aspect * (fopt.usableW === undefined ? 1 : fopt.usableW)
      var dir = dirOf(st.theta, st.phi)
      var worldUp = new T.Vector3(0, 1, 0)
      var right = new T.Vector3().crossVectors(dir, worldUp)
      if (right.lengthSq() < 1e-6) right.set(1, 0, 0)
      right.normalize()
      var up = new T.Vector3().crossVectors(right, dir).normalize()

      var hw = size.x / 2
      var hh = size.y / 2
      var hd = size.z / 2
      var pts = [
        [-hw, -hh, -hd], [hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd],
        [-hw, -hh, hd], [hw, -hh, hd], [-hw, hh, hd], [hw, hh, hd],
      ]
      var w = 0
      var h = 0
      pts.forEach((p) => {
        var v = new T.Vector3(p[0], p[1], p[2])
        w = Math.max(w, Math.abs(v.dot(right)) * 2)
        h = Math.max(h, Math.abs(v.dot(up)) * 2)
      })

      var distH = w / 2 / (Math.tan(fov / 2) * aspect)
      var distV = h / 2 / Math.tan(fov / 2)
      st.target.copy(center)
      st.radius = Math.max(distH, distV) * (fopt.margin === undefined ? 1.02 : fopt.margin)

      // 让主光和阴影范围跟着模型走
      if (key.castShadow) {
        var r = Math.max(size.x, size.y, size.z) * 0.85 + 0.6
        key.position.set(center.x + r * 0.75, center.y + r * 1.5, center.z + r * 1.0)
        key.target.position.copy(center)
        key.target.updateMatrixWorld()
        var sc = key.shadow.camera
        sc.left = -r
        sc.right = r
        sc.top = r
        sc.bottom = -r
        sc.near = 0.1
        sc.far = r * 6
        sc.updateProjectionMatrix()
      }
      return box
    }

    function fitObject(obj, fopt) {
      obj.updateMatrixWorld(true)
      var box = new T.Box3().setFromObject(obj)
      return fitBox(box, fopt)
    }

    function lookFromDir(dir, obj, fopt) {
      var d = dir.clone().normalize()
      st.theta = Math.atan2(d.x, d.z)
      st.phi = DF.clamp(Math.acos(DF.clamp(d.y, -1, 1)), st.minPhi, st.maxPhi)
      if (obj) {
        fitObject(obj, fopt)
        applyCamera()
        return boxSize(obj)
      }
      applyCamera()
      return null
    }

    function boxSize(obj) {
      var box = new T.Box3().setFromObject(obj)
      if (box.isEmpty()) return new T.Vector3(1, 1, 1)
      return box.getSize(new T.Vector3())
    }

    // 地面
    function addGround(gopt) {
      gopt = gopt || {}
      var geo = new T.CircleGeometry(gopt.size || 80, 64)
      var mat = new T.MeshStandardMaterial({
        color: gopt.color !== undefined ? gopt.color : 0xe7e4dc,
        roughness: 1,
        metalness: 0,
      })
      var mesh = new T.Mesh(geo, mat)
      mesh.rotation.x = -Math.PI / 2
      mesh.position.y = gopt.y || 0
      mesh.receiveShadow = true
      scene.add(mesh)
      return mesh
    }

    // 让模型底边落在 y=0
    function dropToGround(obj) {
      obj.updateMatrixWorld(true)
      var box = new T.Box3().setFromObject(obj)
      obj.position.y -= box.min.y
      obj.updateMatrixWorld(true)
      return obj
    }

    /* ---- 交互：拖动旋转、滚轮缩放 ---- */
    var canvas = renderer.domElement
    canvas.style.touchAction = 'none'
    canvas.addEventListener('pointerdown', (e) => {
      st.drag = true
      st.lastX = e.clientX
      st.lastY = e.clientY
      try {
        canvas.setPointerCapture(e.pointerId)
      } catch (_) {}
      canvas.classList.add('grabbing')
    })
    canvas.addEventListener('pointermove', (e) => {
      if (!st.drag) return
      var dx = e.clientX - st.lastX
      var dy = e.clientY - st.lastY
      st.lastX = e.clientX
      st.lastY = e.clientY
      st.theta -= dx * 0.0065
      st.phi = DF.clamp(st.phi - dy * 0.0065, st.minPhi, st.maxPhi)
    })
    function endDrag(e) {
      if (!st.drag) return
      st.drag = false
      try {
        canvas.releasePointerCapture(e.pointerId)
      } catch (_) {}
      canvas.classList.remove('grabbing')
    }
    canvas.addEventListener('pointerup', endDrag)
    canvas.addEventListener('pointercancel', endDrag)
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        var k = Math.exp(DF.clamp(e.deltaY, -200, 200) * 0.0012)
        st.radius = DF.clamp(st.radius * k, st.minRadius, st.maxRadius)
      },
      { passive: false },
    )

    function resize() {
      var w = host.clientWidth || 1
      var h = host.clientHeight || 1
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
    if (window.ResizeObserver) {
      new ResizeObserver(resize).observe(host)
    } else {
      window.addEventListener('resize', resize)
    }
    resize()

    var clock = new T.Clock()
    function frame() {
      requestAnimationFrame(frame)
      var dt = Math.min(clock.getDelta(), 0.05)
      if (st.autoRotate && !st.drag) st.theta += dt * st.autoSpeed
      applyCamera()
      renderer.render(scene, camera)
    }
    applyCamera()
    frame()

    return {
      THREE: T,
      host: host,
      canvas: canvas,
      renderer: renderer,
      scene: scene,
      camera: camera,
      state: st,
      keyLight: key,
      hemiLight: hemi,
      fillLight: fill,
      fitObject: fitObject,
      fitBox: fitBox,
      lookFromDir: lookFromDir,
      addGround: addGround,
      dropToGround: dropToGround,
      applyCamera: applyCamera,
      resize: resize,
    }
  }

  /* ---------------- 960×540 设计稿缩放 ---------------- */
  DF.scaledStage = function (parent, w, h) {
    var holder = document.createElement('div')
    holder.className = 'pp-holder'
    parent.appendChild(holder)
    var frame = document.createElement('div')
    frame.className = 'pp-scale-frame'
    frame.style.width = w + 'px'
    frame.style.height = h + 'px'
    holder.appendChild(frame)
    function update() {
      var s = Math.min(holder.clientWidth / w, holder.clientHeight / h)
      frame.style.transform = 'translate(-50%, -50%) scale(' + s + ')'
    }
    if (window.ResizeObserver) new ResizeObserver(update).observe(holder)
    else window.addEventListener('resize', update)
    update()
    return frame
  }

  // 等两帧再标记 ready（缩略图脚本用）
  DF.ready = function () {
    return new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        document.body.dataset.ready = '1'
        resolve()
      }))
    })
  }
})()
