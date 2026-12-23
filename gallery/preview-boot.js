/* ============================================================================
   3D 演示页锻造 · 素材预览入口
   /3dppt/preview.html?id=<assetId>[&thumb=1]
   ========================================================================== */
;(async function () {
  'use strict'

  var DF = window.DF
  var id = DF.params.get('id') || ''
  var stage = document.getElementById('stage')
  var dock = document.getElementById('dock')
  var hud = document.getElementById('hud')
  var titleEl = document.getElementById('hud-title')
  var capEl = document.getElementById('hud-caption')
  var hintEl = document.getElementById('hud-hint')
  var errEl = document.getElementById('pp-error')
  var meta = (window.DECK_FORGE_PREVIEW_META || {})[id] || {}

  function fail(msg) {
    errEl.hidden = false
    errEl.innerHTML = '<b>' + DF.esc(msg) + '</b><span>素材 id：' + DF.esc(id) + '</span>'
    document.body.dataset.ready = '1'
  }

  var asset = null
  try {
    var r = await fetch('/3dppt/api/catalog', { cache: 'no-store' })
    if (r.ok) {
      var cat = await r.json()
      asset = (cat.assets || []).filter(function (a) { return a.id === id })[0] || null
    }
  } catch (_) {
    // 预览不依赖目录接口；拿不到就用 id 当标题
  }

  var title = (asset && asset.title) || id || '素材预览'
  document.title = title + ' · 3D 演示页锻造'
  if (meta.caption || (asset && asset.blurb)) {
    titleEl.textContent = title
    capEl.textContent = meta.caption || asset.blurb || ''
    hintEl.textContent = meta.hint || ''
    hud.hidden = false
  }

  var demo = DF.demos && DF.demos[id]
  if (!demo) {
    fail('这条素材还没有交互预览')
    return
  }

  try {
    await demo({ stage: stage, dock: dock, id: id, asset: asset, meta: meta })
  } catch (e) {
    console.error('[3dppt preview]', id, e)
    fail('预览加载失败：' + String((e && e.message) || e))
    return
  }

  // 等图片加载完（blender-headless 等）
  var imgs = Array.prototype.slice.call(stage.querySelectorAll('img'))
  if (imgs.length) {
    await Promise.all(imgs.map(function (img) {
      return new Promise(function (resolve) {
        if (img.complete) return resolve()
        img.addEventListener('load', resolve)
        img.addEventListener('error', resolve)
        setTimeout(resolve, 2500)
      })
    }))
  }

  await DF.ready()
})()
