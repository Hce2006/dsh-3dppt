// 给模型的工具。
//
//   deck_forge_add         登记作品进作品库
//   deck_forge_list        列出模板和案例（模型自己查，不用读整个 skill）
//   deck_forge_audit       跑像素诊断（读不了图时用）
//   deck_forge_asset_list  查素材库里有没有现成的零件
//   deck_forge_asset_add   把这次做出来的新零件登记进素材库
//
// ★ 重点：DSH 的 ctx.tools.register 要求每个工具声明
//     output: { schema, render, presentationMeta? }
//   - schema：execute 返回值的结构（execute 必须直接返回这个结构，不是 {content:[...]}）
//   - render：把返回值渲染成给用户看的内容（返回 [{type:'text',text}]）
//   漏了就会抛 `tool "xxx" must declare output { schema, render, presentationMeta? }`
import { execFile } from 'node:child_process'
import { existsSync, readFileSync, unlinkSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'
import { fileURLToPath } from 'node:url'
import { TEMPLATES, CASES, SCENES } from './recipes.js'
import { addWork, listWorks } from './library.js'
import { CATEGORIES, listAssets, addAsset } from './assets.js'

const run = promisify(execFile)
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const AUDIT = join(ROOT, 'skills', '3dppt', 'assets', 'visual-audit.py')

const text = (s) => [{ type: 'text', text: String(s) }]

// 诊断脚本要 Python + Pillow + numpy。新版 DSH 桌面端的 PATH 里没有 python，
// 但自带运行时里有一份带 Pillow/numpy 的 Python，所以按顺序找可用的解释器：
//   DSH_PYTHON / DSH_AUDIT_PYTHON 环境变量 → DSH 自带运行时 → PATH 里的 python/python3/py
function pythonCandidates() {
  const seen = new Set()
  const list = []
  const add = (cmd, pre) => {
    if (!cmd) return
    pre = pre || []
    const key = cmd + '|' + pre.join(' ')
    if (seen.has(key)) return
    seen.add(key)
    if (cmd.includes('/') || cmd.includes('\\')) {
      if (!existsSync(cmd)) return
    }
    list.push({ cmd, pre })
  }
  add(process.env.DSH_PYTHON)
  add(process.env.DSH_AUDIT_PYTHON)
  const home = process.env.DSH_HOME || join(homedir(), '.dsh')
  const runtimes = [
    join(home, 'dsh-runtimes', 'dsh-primary-runtime'),
    join(home, 'dsh-runtimes', 'dsh-primary-runtime.previous'),
  ]
  if (process.execPath) {
    const exeDir = dirname(process.execPath)
    runtimes.push(join(exeDir, 'resources', 'runtime', 'primary-runtime'))
    runtimes.push(join(exeDir, 'resources', 'runtime', 'primary-runtime.previous'))
  }
  for (const base of runtimes) {
    add(join(base, 'dependencies', 'python', 'python.exe'))
    add(join(base, 'dependencies', 'python', 'bin', 'python3'))
  }
  add('python')
  add('python3')
  add('py', ['-3'])
  return list
}

export const TOOLS = [
  /* ------------------------------------------------------------------ */
  {
    name: 'deck_forge_add',
    description:
      '把做好的 deck 登记进 3D 演示页锻造 作品库，用户就能在侧栏「3D 演示页锻造」里看到它，' +
      '并一键复用同场景的模板。PPT 和网页给 HTML 文件的绝对路径；卡片类给任务目录（会收 output/ 里的图）。' +
      '同一个文件重复登记只会更新。',
    parameters: {
      type: 'object',
      properties: {
        path: { type: 'string', description: '作品文件或目录的绝对路径' },
        title: { type: 'string', description: '作品标题（给用户看的名字）' },
        scene: {
          type: 'string',
          enum: ['engineering', 'humanities', 'product'],
          description: '场景类型：工科 / 人文 / 产品',
        },
        note: {
          type: 'string',
          description: '一句话备注（这份 deck 的关键做法，方便以后复用）',
        },
      },
      required: ['path'],
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean'},
          title: { type: 'string' },
          id: { type: 'string' },
          root: { type: 'string' },
          entry: { type: 'string' },
          fileCount: { type: 'number' },
          error: { type: 'string' },
        },
        required: ['ok'],
      },
      render: (_args, v) =>
        text(
          v.ok
            ? `已登记：${v.title}（id ${v.id}，${v.fileCount} 个文件）\nroot: ${v.root}\nentry: ${v.entry}`
            : `登记失败：${v.error || '未知错误'}`,
        ),
    },
    async execute(args) {
      try {
        const work = addWork(String(args.path || ''), {
          skill: '3dppt',
          title: String(args.title || ''),
          scene: String(args.scene || ''),
          note: String(args.note || ''),
        })
        return {
          ok: true,
          title: work.title,
          id: work.id,
          root: work.root,
          entry: work.entry,
          fileCount: work.files.length,
        }
      } catch (e) {
        return { ok: false, error: String(e.message || e) }
      }
    },
  },

  /* ------------------------------------------------------------------ */
  {
    name: 'deck_forge_list',
    description:
      '列出 3D 演示页锻造 的模板提示词、案例和已登记作品。' +
      '做 deck 之前可以先查一下有没有现成的模板，或看同类案例的关键做法。',
    parameters: {
      type: 'object',
      properties: {
        scene: {
          type: 'string',
          enum: ['engineering', 'humanities', 'product', 'any'],
          description: '只看某个场景的模板；不给就列全部',
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          scenes: { type: 'number'},
          templates: { type: 'number'},
          cases: { type: 'number'},
          works: { type: 'number'},
          text: { type: 'string'},
        },
      },
      render: (_args, v) => text(v.text),
    },
    async execute(args) {
      const scene = String(args.scene || '')
      const tpl = scene
        ? TEMPLATES.filter((t) => t.scene === scene || (scene !== 'any' && t.scene === 'any'))
        : TEMPLATES

      const lines = []

      lines.push('## 场景')
      for (const s of SCENES) {
        lines.push(`- **${s.id}** · ${s.label}（${s.family}，密度${s.density}）：${s.blurb}`)
      }

      lines.push('')
      lines.push('## 模板')
      for (const t of tpl) {
        lines.push(`### ${t.id} · ${t.title}${t.badge ? `（${t.badge}）` : ''}`)
        lines.push(t.blurb)
        lines.push('```')
        lines.push(t.starter)
        lines.push('```')
        lines.push('')
      }

      lines.push('## 案例')
      for (const c of CASES) {
        lines.push(`### ${c.title}（${c.scene}，${c.pages} 页）`)
        lines.push(c.blurb)
        lines.push('关键做法：')
        for (const k of c.keypoints) lines.push(`- ${k}`)
        lines.push('')
      }

      const works = listWorks()
      if (works.length) {
        lines.push('## 我的作品')
        for (const w of works) {
          lines.push(
            `- ${w.title}（${w.scene || '未分类'}，${w.updatedAt.slice(0, 10)}）` +
              `${w.missing ? ' ⚠ 文件已不在' : ''}`,
          )
          if (w.note) lines.push(`  ${w.note}`)
        }
      }

      return {
        scenes: SCENES.length,
        templates: tpl.length,
        cases: CASES.length,
        works: works.length,
        text: lines.join('\n'),
      }
    },
  },

  /* ------------------------------------------------------------------ */
  {
    name: 'deck_forge_audit',
    description:
      '对截图跑像素诊断（不依赖视觉模型）。' +
      '能查出：空白页/内容没渲染、文字对比度不足、深色页没亮点、内容挤成一团、跨页主题不一致。' +
      '读不了图时用这个代替「看一眼」。注意它查不出观感（丑不丑、平衡不平衡）。',
    parameters: {
      type: 'object',
      properties: {
        images: {
          type: 'array',
          items: { type: 'string' },
          description: '截图的绝对路径列表（按页顺序）',
        },
        json: { type: 'boolean', description: '是否同时返回结构化 JSON' },
      },
      required: ['images'],
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean'},
          count: { type: 'number' },
          text: { type: 'string' },
          error: { type: 'string' },
        },
        required: ['ok'],
      },
      render: (_args, v) => text(v.ok ? v.text : `诊断失败：${v.error || '未知'}`),
    },
    async execute(args) {
      const images = (args.images || []).map(String)
      if (!images.length) return { ok: false, error: '没有给图片路径' }
      if (!existsSync(AUDIT)) return { ok: false, error: `找不到诊断脚本：${AUDIT}` }

      const missing = images.filter((p) => !existsSync(p))
      if (missing.length) {
        return { ok: false, error: `这些文件不存在：\n${missing.join('\n')}` }
      }

      // --json 需要跟一个输出文件名（脚本用它写结构化报告），不能只传裸开关。
      const jsonPath = args.json ? join(tmpdir(), `dsh-audit-${process.pid}-${Date.now()}.json`) : ''
      const argv = [AUDIT, ...images, ...(jsonPath ? ['--json', jsonPath] : [])]
      const tried = []
      let lastErr = ''
      for (const py of pythonCandidates()) {
        tried.push(py.cmd + (py.pre.length ? ' ' + py.pre.join(' ') : ''))
        try {
          const r = await run(py.cmd, [...py.pre, ...argv], {
            maxBuffer: 16 * 1024 * 1024,
            windowsHide: true,
            env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
          })
          let out = r.stdout || '（无输出）'
          if (jsonPath && existsSync(jsonPath)) {
            try {
              out += '\n\n--- JSON ---\n' + readFileSync(jsonPath, 'utf8')
            } catch {}
          }
          if (jsonPath && existsSync(jsonPath)) {
            try { unlinkSync(jsonPath) } catch {}
          }
          return { ok: true, count: images.length, text: out }
        } catch (e) {
          const detail = `${e.message || e}\n${String(e.stderr || '').trim()}`.trim()
          lastErr = detail
          // 这个解释器不存在 / 没有 Pillow 或 numpy：换下一个候选继续找
          if (e.code === 'ENOENT' || /No module named|需要 Pillow|ImportError|ENOENT/i.test(detail)) continue
          if (jsonPath && existsSync(jsonPath)) {
            try { unlinkSync(jsonPath) } catch {}
          }
          return { ok: false, error: `诊断脚本执行失败：\n${detail.slice(0, 1200)}` }
        }
      }
      if (jsonPath && existsSync(jsonPath)) {
        try { unlinkSync(jsonPath) } catch {}
      }
      return {
        ok: false,
        error:
          `找不到可用的 Python（带 Pillow + numpy）。可以 pip install pillow numpy，` +
          `或把解释器路径设进 DSH_PYTHON 环境变量。\n尝试过：${tried.join(' → ') || '（无候选）'}\n\n` +
          `最后错误：${lastErr.slice(0, 800)}`,
      }
    },
  },

  /* ------------------------------------------------------------------ */
  {
    name: 'deck_forge_asset_list',
    description:
      '查素材库里有没有现成的可复用零件（建模函数、贴图画法、布局套路、踩坑记录）。' +
      '动手做 deck 之前先查一下，能省下重复踩坑的时间。' +
      '默认只列标题和说明；要看完整代码和坑，传 detail=true。',
    parameters: {
      type: 'object',
      properties: {
        cat: {
          type: 'string',
          enum: ['model', 'texture', 'layout', 'interaction', 'pitfall', 'any'],
          description: '只看某一类；不给就列全部',
        },
        detail: {
          type: 'boolean',
          description: '是否返回完整代码和踩坑记录（默认只给标题和说明）',
        },
      },
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          count: { type: 'number'},
          pitfalls: { type: 'number'},
          text: { type: 'string'},
        },
      },
      render: (_args, v) => text(v.text),
    },
    async execute(args) {
      const cat = String(args.cat || '')
      const detail = !!args.detail
      const all = listAssets().filter((a) => !cat || cat === 'any' || a.cat === cat)

      if (!all.length) {
        return { count: 0, pitfalls: 0, text: '这个分类下还没有素材。' }
      }

      const lines = []
      let pitTotal = 0

      for (const c of CATEGORIES) {
        const items = all.filter((a) => a.cat === c.id)
        if (!items.length) continue
        lines.push(`## ${c.label}（${c.blurb}）`)
        lines.push('')
        for (const a of items) {
          pitTotal += (a.pitfalls || []).length
          lines.push(`### ${a.id} · ${a.title}${a.builtin ? '' : '（用户登记）'}`)
          lines.push(a.blurb)
          if (a.tags?.length) lines.push(`标签：${a.tags.join(' / ')}`)
          if (detail) {
            if (a.code) {
              lines.push('代码：')
              lines.push('```js')
              lines.push(a.code)
              lines.push('```')
            }
            if (a.notes?.length) {
              lines.push('要点：')
              for (const n of a.notes) lines.push(`- ${n}`)
            }
            if (a.pitfalls?.length) {
              lines.push('⚠ 已踩过的坑：')
              for (const p of a.pitfalls) lines.push(`- ${p}`)
            }
          }
          lines.push('')
        }
      }

      return { count: all.length, pitfalls: pitTotal, text: lines.join('\n') }
    },
  },

  /* ------------------------------------------------------------------ */
  {
    name: 'deck_forge_asset_add',
    description:
      '把这次做出来的新零件登记进素材库，以后做同类 deck 可以直接复用。' +
      '★ 只有真正「可复用」的东西才登记：建模函数、贴图画法、布局套路、' +
      '以及踩过的坑（坑最有价值，能省下重复排查的时间）。' +
      '一次性的、只对这个项目成立的东西不要登记。同标题同分类会覆盖更新。',
    parameters: {
      type: 'object',
      properties: {
        cat: {
          type: 'string',
          enum: ['model', 'texture', 'layout', 'interaction', 'pitfall'],
          description: '分类：建模 / 贴图 / 版面 / 交互 / 踩坑',
        },
        title: { type: 'string', description: '素材标题（要说清是什么做法）' },
        blurb: { type: 'string', description: '一句话说明它解决什么问题' },
        code: { type: 'string', description: '可复用的代码片段（纯文本）' },
        notes: {
          type: 'array',
          items: { type: 'string' },
          description: '要点：为什么这么做、参数怎么调',
        },
        pitfalls: {
          type: 'array',
          items: { type: 'string' },
          description: '★ 已踩过的坑：错在哪、怎么发现的、怎么修的',
        },
        tags: { type: 'array', items: { type: 'string' }, description: '标签，方便以后搜' },
        source: { type: 'string', description: '这份素材来自哪个项目' },
        starter: {
          type: 'string',
          description: '点「用这个」时填进输入框的草稿，以 /3dppt 开头',
        },
      },
      required: ['cat', 'title', 'blurb'],
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean'},
          id: { type: 'string' },
          title: { type: 'string' },
          cat: { type: 'string' },
          codeLength: { type: 'number' },
          notes: { type: 'number' },
          pitfalls: { type: 'number' },
          error: { type: 'string' },
        },
        required: ['ok'],
      },
      render: (_args, v) =>
        text(
          v.ok
            ? `已登记素材：${v.title}（id ${v.id}，分类 ${v.cat}）\n` +
              `代码 ${v.codeLength} 字符 · 要点 ${v.notes} 条 · 坑 ${v.pitfalls} 条`
            : `登记失败：${v.error || '未知错误'}`,
        ),
    },
    async execute(args) {
      try {
        const asset = addAsset(args)
        return {
          ok: true,
          id: asset.id,
          title: asset.title,
          cat: asset.cat,
          codeLength: asset.code.length,
          notes: asset.notes.length,
          pitfalls: asset.pitfalls.length,
        }
      } catch (e) {
        return { ok: false, error: String(e.message || e) }
      }
    },
  },
]
