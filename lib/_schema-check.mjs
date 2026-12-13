/**
 * DSH 工具声明的自查工具。
 *
 * 规则抄自 dsh-tools/lib/shared-DGx6D7zk.js 的 checkSchemaNode，
 * 用来在本地验证 tools.js 里每个工具的 output / parameters 是否合法。
 *
 * 为什么需要它：
 *   DSH 的 ctx.tools.register 会在注册时抛异常，但异常只显示在插件详情页，
 *   面板本身可能照常出现 —— 看起来「插件装好了但用不了」。
 *   本地跑一遍就能提前发现。
 *
 * 支持的 JSON Schema 子集（只有这些）：
 *   type / oneOf / properties / required / additionalProperties / items / enum / const
 * 注记（允许但仅说明用途）：
 *   description / title / default / examples
 *
 * ★ 最常见的两个错：
 *   1. 漏了 output.render —— 直接抛 `must declare output { schema, render }`
 *   2. required 写在属性里（`required: true`）——
 *      required 只能写在 type:'object' 这一层，且值是**字符串数组**
 *
 * 用法：
 *   import { TOOLS } from './tools.js'
 *   import { checkToolDefinition } from './_schema-check.mjs'
 *   for (const t of TOOLS) console.log(t.name, checkToolDefinition(t))
 */

export const SCHEMA_TYPES = [
  'object',
  'array',
  'string',
  'number',
  'integer',
  'boolean',
  'null',
]

const CONSTRAINT_KEYWORDS = new Set([
  'type',
  'oneOf',
  'properties',
  'required',
  'additionalProperties',
  'items',
  'enum',
  'const',
])

const ANNOTATION_KEYWORDS = new Set(['description', 'title', 'default', 'examples'])

const ONE_OF_SIBLING_KEYWORDS = [
  'properties',
  'required',
  'additionalProperties',
  'items',
  'enum',
  'const',
]

const isRecord = (v) => typeof v === 'object' && v !== null && !Array.isArray(v)
const isArray = (v) => Array.isArray(v)

const scalarMatches = (type, v) => {
  if (type === 'string') return typeof v === 'string'
  if (type === 'number') return typeof v === 'number' && Number.isFinite(v)
  if (type === 'integer') return Number.isInteger(v)
  if (type === 'boolean') return typeof v === 'boolean'
  if (type === 'null') return v === null
  return false
}

/** 校验一个 JSON Schema 是否落在 DSH 支持的子集里，返回问题列表 */
export function checkSchema(schema) {
  const violations = []

  const walk = (node, path) => {
    if (!isRecord(node)) {
      violations.push(`${path} must be a schema object`)
      return
    }

    // 1. 未知关键字
    for (const key of Object.keys(node)) {
      if (CONSTRAINT_KEYWORDS.has(key)) continue
      if (ANNOTATION_KEYWORDS.has(key)) {
        if (key === 'description' && typeof node[key] !== 'string') {
          violations.push(`${path}.description must be a string`)
        }
        if (key === 'title' && typeof node[key] !== 'string') {
          violations.push(`${path}.title must be a string`)
        }
        continue
      }
      violations.push(
        `${path}.${key} is not a supported keyword ` +
          `(subset: type/oneOf/properties/required/additionalProperties/items/enum/const + annotations)`,
      )
    }

    const hasType = Object.hasOwn(node, 'type')
    const hasOneOf = Object.hasOwn(node, 'oneOf')

    if (hasType && hasOneOf) {
      violations.push(`${path} cannot declare both type and oneOf`)
      return
    }

    if (!hasType && !hasOneOf) {
      for (const key of ONE_OF_SIBLING_KEYWORDS) {
        if (Object.hasOwn(node, key)) {
          violations.push(`${path}.${key} requires type or oneOf`)
        }
      }
      return
    }

    if (hasOneOf) {
      for (const key of ONE_OF_SIBLING_KEYWORDS) {
        if (Object.hasOwn(node, key)) {
          violations.push(`${path}.${key} is not supported beside oneOf`)
        }
      }
      if (!isArray(node.oneOf) || node.oneOf.length < 2) {
        violations.push(`${path}.oneOf must be an array of at least two schemas`)
      } else {
        node.oneOf.forEach((sub, i) => walk(sub, `${path}.oneOf[${i}]`))
      }
      return
    }

    const type = node.type
    if (typeof type !== 'string' || !SCHEMA_TYPES.includes(type)) {
      violations.push(
        isArray(type)
          ? `${path}.type must be a single type string (type arrays are not supported)`
          : `${path}.type must be one of ${SCHEMA_TYPES.join('/')}`,
      )
      return
    }

    // 2. 关键字只能出现在对应类型上
    const allowedOn = {
      properties: ['object'],
      required: ['object'],
      additionalProperties: ['object'],
      items: ['array'],
      enum: ['string', 'number', 'integer', 'boolean', 'null'],
      const: ['string', 'number', 'integer', 'boolean', 'null'],
    }
    for (const [key, types] of Object.entries(allowedOn)) {
      if (Object.hasOwn(node, key) && !types.includes(type)) {
        violations.push(`${path}.${key} is not supported on type "${type}"`)
      }
    }

    if (type === 'object') {
      // ★ required 必须是字符串数组，只能写在这一层
      if (Object.hasOwn(node, 'required')) {
        const req = node.required
        if (!isArray(req) || !req.every((x) => typeof x === 'string')) {
          violations.push(`${path}.required must be an array of strings`)
        }
      }
      if (Object.hasOwn(node, 'additionalProperties')) {
        if (typeof node.additionalProperties !== 'boolean') {
          violations.push(`${path}.additionalProperties must be a boolean`)
        }
      }
      if (Object.hasOwn(node, 'properties')) {
        if (!isRecord(node.properties)) {
          violations.push(`${path}.properties must be an object of schemas`)
        } else {
          for (const [k, v] of Object.entries(node.properties)) {
            walk(v, `${path}.properties.${k}`)
          }
        }
      }
    } else if (type === 'array') {
      if (Object.hasOwn(node, 'items')) walk(node.items, `${path}.items`)
    } else {
      if (Object.hasOwn(node, 'enum')) {
        const e = node.enum
        if (!isArray(e) || e.length === 0 || !e.every((x) => scalarMatches(type, x))) {
          violations.push(`${path}.enum entries must match type "${type}"`)
        }
      }
      if (Object.hasOwn(node, 'const')) {
        if (!scalarMatches(type, node.const)) {
          violations.push(`${path}.const must match type "${type}"`)
        }
      }
    }
  }

  walk(schema, 'schema')
  return violations
}

/** 按 DSH 的 tools.register 要求校验一个工具定义 */
export function checkToolDefinition(def) {
  const problems = []
  const name = def && def.name

  if (!name || typeof name !== 'string') problems.push('工具缺 name')

  const output = def && def.output
  if (
    output === undefined ||
    typeof output !== 'object' ||
    typeof output.render !== 'function' ||
    (output.presentationMeta !== undefined && typeof output.presentationMeta !== 'function')
  ) {
    problems.push(`tool "${name}" must declare output { schema, render, presentationMeta? }`)
    return problems
  }

  problems.push(...checkSchema(output.schema).map((v) => `[output] ${v}`))

  if (def.parameters) {
    problems.push(...checkSchema(def.parameters).map((v) => `[parameters] ${v}`))
  }

  return problems
}
