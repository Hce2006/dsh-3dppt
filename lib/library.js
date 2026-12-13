// 作品库：用 3dppt 做出来的作品登记在这里，面板读它。
// 存在 $DSH_HOME/3dppt/library.json（没有 DSH_HOME 时是 ~/.dsh），只记路径和元信息，不复制文件。
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, extname, join, resolve } from 'node:path'

export const dataDir = () =>
  join(process.env.DSH_HOME || join(homedir(), '.dsh'), '3dppt')
const libraryFile = () => join(dataDir(), 'library.json')

const IMAGE = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif'])
export const kindOf = (file) => {
  const ext = extname(file).toLowerCase()
  if (ext === '.html') return 'html'
  if (IMAGE.has(ext)) return 'image'
  if (ext === '.pdf') return 'pdf'
  return 'file'
}

export function readLibrary() {
  try {
    const data = JSON.parse(readFileSync(libraryFile(), 'utf8'))
    return Array.isArray(data.works) ? data.works : []
  } catch {
    return []
  }
}

function writeLibrary(works) {
  mkdirSync(dataDir(), { recursive: true })
  const tmp = libraryFile() + '.' + process.pid
  writeFileSync(tmp, JSON.stringify({ works }, null, 2) + '\n')
  renameSync(tmp, libraryFile())
}

// 一份作品 = 一个根目录 + 预览入口 + 若干文件
// 给文件时：就是那一个文件
// 给目录时：优先 index.html，其次任意 html，最后 output/*.png
function collect(target) {
  const abs = resolve(target)
  if (!existsSync(abs)) throw new Error(`找不到 ${abs}`)

  if (statSync(abs).isFile()) {
    return { root: dirname(abs), entry: basename(abs), files: [basename(abs)] }
  }

  const out = join(abs, 'output')
  const pngs = existsSync(out)
    ? readdirSync(out)
        .filter((f) => IMAGE.has(extname(f).toLowerCase()))
        .sort()
    : []
  if (pngs.length) {
    const cover = pngs.find((f) => /cover/.test(f)) || pngs[0]
    return {
      root: abs,
      entry: `output/${cover}`,
      files: [cover, ...pngs.filter((f) => f !== cover)].map((f) => `output/${f}`),
    }
  }

  const html =
    existsSync(join(abs, 'index.html'))
      ? 'index.html'
      : readdirSync(abs).find((f) => f.endsWith('.html'))
  if (html) return { root: abs, entry: html, files: [html] }

  throw new Error(`${abs} 里没有 HTML 或 output/ 图片，指定具体文件再登记`)
}

export function addWork(target, { skill = '3dppt', title = '', scene = '', note = '' } = {}) {
  const { root, entry, files } = collect(target)
  const works = readLibrary()

  // 重复登记：更新，不新增（改了一版再登记很常见）
  const isDir = statSync(resolve(target)).isDirectory()
  const old = works.find(
    (w) => w.root === root && (w.entry === entry || (isDir && w.files.length > 1)),
  )

  const work = {
    id: old?.id || randomUUID().slice(0, 8),
    skill,
    scene,
    title: title || old?.title || basename(root),
    note,
    root,
    entry,
    files,
    kind: kindOf(entry),
    createdAt: old?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }

  writeLibrary([work, ...works.filter((w) => w !== old)])
  return work
}

export function removeWork(id) {
  const works = readLibrary()
  const next = works.filter((w) => w.id !== id)
  if (next.length === works.length) return false
  writeLibrary(next)
  return true
}

// 展示用：标出文件是否还在（用户可能删了或挪了目录）
export const listWorks = () =>
  readLibrary().map((w) => ({ ...w, missing: !existsSync(join(w.root, w.entry)) }))
