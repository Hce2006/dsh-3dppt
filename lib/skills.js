// skill 提供方：把插件自带的 skills/3dppt/SKILL.md 注册进 DSH 的 skill 目录。
// 用户自己在 ~/.dsh/skills 里装了同名 skill 时那一份优先（本提供方 rank 600 排在最后）。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
export const SKILL_DIR = join(ROOT, 'skills', '3dppt')

const RANK = 600
const INVOCATION = { modelInvocable: true, userInvocable: true }

function parse(file) {
  const text = readFileSync(file, 'utf8')
  const m = text.match(/^---\n([\s\S]*?)\n---\n?/)
  if (!m) return null
  const field = (k) =>
    (m[1].match(new RegExp(`^${k}:\\s*(.+)$`, 'm')) || [])[1]
      ?.trim()
      .replace(/^(["'])(.*)\1$/, '$2')
  const name = field('name')
  const description = field('description')
  return name && description ? { name, description, body: text.slice(m[0].length) } : null
}

export function readSkill(dir) {
  const file = join(dir, 'SKILL.md')
  if (!existsSync(file)) return null
  const parsed = parse(file)
  return parsed ? { dir, file, ...parsed } : null
}

// 插件环境下对 skill 原文的补充：告诉模型资源在哪、怎么登记作品
function addendum(skill) {
  return [
    '',
    '---',
    '',
    '## 在 3dppt 插件（DSH）里使用',
    '',
    `- 本 skill 的目录是 \`${skill.dir}\`，上文的 \`scripts/\`、\`assets/\`、\`references/\` 都相对这个目录。`,
    '- 依赖已随插件安装，跳过「在 skill 目录 npm install」这一步。',
    '',
    '### 可复用的三个资产',
    '',
    '1. `assets/deck-core.js` —— 翻页骨架（翻页/进度/总览/讲稿/键盘/滚轮/触屏）。',
    '   用法：`Deck.init({ slides: \'.slide\', onChange: (i, el) => {} })`',
    '2. `assets/deck.css` —— 样式骨架 + 三套主题 token（`.theme-a` 工科 / `.theme-b` 人文 / `.theme-c` 产品）。',
    '3. `assets/visual-audit.py` —— **读不了图时用它**。把截图转成数字诊断：',
    '   `python visual-audit.py shots/*.png`',
    '',
    '### 验证顺序（重要）',
    '',
    '前两层全自动，第三层交给用户：',
    '',
    '1. **DOM 量测** —— 越界、二维重叠、字号下限（`assets/verify.js` 或直接 page.evaluate）',
    '2. **像素诊断** —— 空白页、对比度、深色页没亮点（`assets/visual-audit.py`）',
    '3. **人眼观感** —— 交给用户，问具体问题（「第 3 页标题有没有压住图」）',
    '',
    '### 交付',
    '',
    '- 出单文件版（用户常只转发一个 HTML）。',
    '- 交付后调用 `deck_forge_add` 工具把作品登记进作品库，用户能在侧栏「3D 演示页锻造」里看到并一键复用。',
    '- 诚实报告未验证的部分：读不了图就说「视觉观感未验证」。',
    '',
    '### 素材库（重要）',
    '',
    '**动手之前先查素材库** —— 里面有已经踩过坑、可以直接拿来用的零件。',
    '',
    '- `deck_forge_asset_list` —— 查素材。`detail: true` 返回完整代码、要点和坑。',
    '  分类：`model` 建模 / `texture` 贴图 / `layout` 版面 / `interaction` 交互 / `pitfall` 踩坑。',
    '- `deck_forge_asset_add` —— 把这次做出来的新零件登记进去。',
    '',
    '**登记的标准：只登记「可复用」的东西。**',
    '',
    '| 该登记 | 不该登记 |',
    '|---|---|',
    '| 建模函数、贴图画法、布局套路 | 一次性的、只对这个项目成立的代码 |',
    '| 踩过的坑（错在哪、怎么发现的、怎么修的） | 业务内容（数据、文案） |',
    '| 调参数的心得（为什么是这个值） | 没验证过的猜想 |',
    '',
    '**坑最有价值** —— 它能省下下次重复排查的时间。写坑的时候要说清三件事：',
    '① 现象是什么 ② 怎么发现的 ③ 怎么修的。',
    '',
    '每次做完 deck，问自己一句：这次有没有踩到新坑？有就登记。',
    '',
  ].join('\n')
}

export function createSkillProvider() {
  const candidate = (s) => ({
    name: s.name,
    description: s.description,
    path: s.file,
    invocation: INVOCATION,
    source: 'bundled',
    provider: '3dppt',
    rank: RANK,
    locator: s.dir,
    resourceBase: { kind: 'directory', path: s.dir },
  })

  return {
    name: '3dppt',
    async list() {
      const s = readSkill(SKILL_DIR)
      return s ? [candidate(s)] : []
    },
    async get(c) {
      const s = readSkill(SKILL_DIR)
      if (!s || s.dir !== c.locator || s.name !== c.name) return undefined
      const content =
        s.body.replaceAll('<SKILL_ROOT>', s.dir).replaceAll('<PLUGIN_ROOT>', ROOT) +
        addendum(s)
      const { rank, locator, ...summary } = candidate(s)
      return { ...summary, content }
    },
  }
}
