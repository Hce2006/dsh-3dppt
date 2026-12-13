// 3dppt · DeepSeek Harness 插件：浏览器半边
//   - 侧栏加一个「3D 演示页锻造」入口，主区域是插件页面（/3dppt/，iframe）
//   - 页面里点模板卡片：页面 postMessage 一段草稿，
//     这里开一个新对话并把草稿填进输入框（不直接发送，用户补完内容再发）
window.__ModuleLoader__.load({
  id: 'dsh-3dppt',
  factory: (require) => {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    const React = require('react')
    const h = React.createElement
    const PANEL = '3dppt'
    const SRC = '/3dppt/'

    // 侧栏图标：三层叠起来的幻灯片
    function ForgeIcon(props) {
      const s = (props && props.size) || 18
      return h(
        'svg',
        {
          width: s,
          height: s,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.5,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        },
        h('rect', { x: 3, y: 5, width: 18, height: 12, rx: 1.5 }),
        h('path', { d: 'M7 21h10' }),
        h('path', { d: 'M6 11h5' }),
        h('path', { d: 'M6 13.5h8' }),
      )
    }

    function apply(ctx) {
      const frames = new Set()
      let scheme = null

      const post = (frame) =>
        scheme &&
        frame.contentWindow &&
        frame.contentWindow.postMessage(
          { type: '3dppt:scheme', scheme },
          location.origin,
        )

      // 明暗跟随 dsh
      ctx.inject(['theme'], (c) => {
        const push = (snap) => {
          scheme = snap.active.colorScheme
          frames.forEach(post)
        }
        push(c.theme.getTheme())
        c.on('theme/change', push)
      })

      function ForgePanel() {
        const ref = React.useRef(null)

        React.useEffect(() => {
          const self = ref.current
          if (self) frames.add(self)

          function onMessage(e) {
            const frame = ref.current
            if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin) return
            const m = e.data
            if (!m) return

            // 点模板 / 案例 → 开新对话，把草稿填进输入框
            if (m.type === '3dppt:start' && typeof m.prompt === 'string') {
              try {
                ctx.uiWorkspace.startSession(undefined, {
                  prompt: m.prompt,
                  whenDraftExists: 'replace',
                })
              } catch (err) {
                console.error('[3dppt] 开新对话失败', err)
                frame.contentWindow.postMessage(
                  {
                    type: '3dppt:start-failed',
                    message: String((err && err.message) || err),
                  },
                  location.origin,
                )
              }
            }
          }

          addEventListener('message', onMessage)
          return () => {
            removeEventListener('message', onMessage)
            frames.delete(self)
          }
        }, [])

        return h('iframe', {
          ref,
          src: SRC,
          title: '3D 演示页锻造',
          allow: 'fullscreen',
          onLoad: (e) => post(e.currentTarget),
          style: { width: '100%', height: '100%', border: 0, display: 'block' },
        })
      }

      ctx.slots.inject('sidebar.panellist', () =>
        ctx.slots.register(
          {
            name: 'sidebar.panellist',
            id: PANEL,
            order: 5,
            label: () => '3D 演示页锻造',
          },
          ForgeIcon,
        ),
      )

      ctx.slots.inject('main', () =>
        ctx.slots.register({ name: 'main', key: PANEL }, ForgePanel),
      )
    }

    exports.isPlugin = true
    exports.inject = ['slots', 'uiWorkspace']
    exports.apply = apply
    return module.exports
  },
})
