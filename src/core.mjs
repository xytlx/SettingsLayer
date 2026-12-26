import {lx} from './locale.js';
// Parsing never evaluates input. Dictionaries are prototype-free, including nested settings.
const dict = () => Object.create(null)
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v)
export function same(a,b) {
  if (a === b) return true
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((v,i)=>same(v,b[i]))
  if (!object(a) || !object(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every(k=>Object.hasOwn(b,k) && same(a[k],b[k]))
}
const check = (ok, message) => { if (!ok) throw new Error(message) }

export function parse(text, limit = 524288) {
  check(typeof text === 'string' && text.length <= limit, lx("Too large or invalid text. Use a smaller file.","文件过大或不是文本。请缩小后重试。"))
  let pos = text.startsWith('\uFEFF') ? 1 : 0
  let nodes = 0
  const token = /true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y
  const quoted = /"(?:[^"\\\x00-\x1F]|\\(?:["\\/bfnrt]|u[\da-fA-F]{4}))*"/y

  function fail(message, index = pos) {
    const lines = text.slice(0, index).split(/\r\n?|\n/)
    const err = new Error(`${lx("Line ","第 ")}${lines.length}${lx(", column "," 行，第 ")}${lines.at(-1).length + 1}${lx(" · "," 列 · ")}${message}`)
    err.index = index
    throw err
  }
  function skip() {
    for (;;) {
      if (/[ \r\n\t]/.test(text[pos])) { pos++; continue }
      if (text.startsWith('//', pos)) {
        pos += 2
        while (pos < text.length && !/[\r\n]/.test(text[pos])) pos++
      } else if (text.startsWith('/*', pos)) {
        const end = text.indexOf('*/', pos + 2)
        if (end === -1) fail(lx("End the block comment with */.","请用 */ 结束块注释。"))
        pos = end + 2
      } else return
    }
  }
  function string() {
    quoted.lastIndex = pos
    const match = quoted.exec(text)
    if (!match) fail(lx("Check quotes and escapes. Double backslashes in paths.","请检查双引号和转义字符，路径中的反斜杠要写两次。"))
    pos = quoted.lastIndex
    return JSON.parse(match[0])
  }
  function read(depth) {
    if (depth > 48) fail(lx("Nesting exceeds 48 levels. Simplify this source.","嵌套超过 48 层，请简化内容。"))
    if (++nodes > 100000) fail(lx("Too much data. Split the file.","内容过多，请拆分文件。"))
    skip()
    const c = text[pos]
    if (c === '"') return string()
    if (c === '{' || c === '[') {
      const isMap = c === '{'
      const out = isMap ? dict() : []
      const end = isMap ? '}' : ']'
      pos++
      skip()
      while (text[pos] !== end) {
        if (pos === text.length) fail(lx("Add ","请补上 ") + end)
        if (isMap) {
          const start = pos
          if (text[pos] !== '"') fail(lx("Enclose keys in double quotes.","请用英文双引号包住键名。"))
          const key = string()
          if (Object.hasOwn(out, key)) fail(lx("Duplicate key. Keep one occurrence.","键名重复，请只保留一次。"), start)
          skip()
          if (text[pos] !== ':') fail(lx("Add a colon after the key.","键名后缺少英文冒号。"))
          pos++
          out[key] = read(depth+1)
        } else out.push(read(depth+1))
        skip()
        if (text[pos] === end) break
        if (text[pos] !== ',') fail(lx("Check for a missing comma or ","请检查是否缺少英文逗号或 ") + end)
        pos++
        skip()
      }
      pos++
      return out
    }
    token.lastIndex = pos
    const match = token.exec(text)
    if (!match) fail(lx("Enter a JSON value here. Use double quotes around text.","此处需要一个 JSON 值，文本请用双引号。"))
    const v = JSON.parse(match[0])
    if (typeof v === 'number' && (!Number.isFinite(v) || (Number.isInteger(v) && !Number.isSafeInteger(v))))
      fail(lx("Number outside the supported range.","数字超出可安全表示的范围。"))
    pos = token.lastIndex
    return v
  }
  skip()
  if (text[pos] !== '{') fail(lx("Paste a full object starting with {.","请粘贴完整的设置对象，开头应为 {。"))
  const value = read(0)
  skip()
  if (pos !== text.length) fail(lx("Remove extra content after the closing brace.","结束大括号后还有多余内容。"))
  return value
}

function only(o, names) {
  return object(o) && Object.keys(o).every(k => names.includes(k))
}

function sources(plan) {
  check(only(plan, ['format','layers','rules']) && plan.format === 'SettingsLayer/1' &&
    Array.isArray(plan.layers) && Array.isArray(plan.rules), lx("Invalid plan. For a settings file use Add source.","方案格式不正确。设置文件请用「添加来源」打开。"))
  check(plan.layers.length <= 16, lx("Use up to 16 sources per plan.","方案最多容纳 16 个来源。"))
  const ids = new Set(['auto','omit']), names = new Set()
  let size = 0
  return plan.layers.map(layer => {
    check(only(layer,['id','name','text','enabled','demo']) && typeof layer.id === 'string' &&
      /^[a-zA-Z0-9_-]{1,64}$/.test(layer.id) && !ids.has(layer.id) &&
      typeof layer.enabled === 'boolean' && (!Object.hasOwn(layer,'demo') || typeof layer.demo === 'boolean') &&
      typeof layer.text === 'string',lx("Duplicate or invalid source ID.","来源标识重复或格式错误。"))
    const {id,name,text} = layer
    check(typeof name === 'string' && name.length <= 32 && name.trim() === name && name &&
      !/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(name) && !names.has(name),
      lx("Use a unique name of 1–32 characters without control characters.","来源名称需为 1 至 32 个字符，不能重名或含控制字符。"))
    ids.add(id)
    names.add(name)
    size += text.length
    check(size <= 1048576, lx("Combined source length exceeds 1,048,576 characters. Split the plan.","方案内的设置总长度超过 1048576，请拆分。"))
    try {
      const value = parse(text)
      check(value.format !== 'SettingsLayer/1', lx("This is a plan file. Use Open plan.","这是方案文件，请从「打开方案」导入。"))
      return {...layer,value}
    } catch (err) {
      err.message = name + ' · ' + err.message
      throw err
    }
  })
}

// Deliberately conservative. Never use the scan as proof of anonymization.
const credential = /token|passw(?:or)?d|passphrase|(?:^|[._-])pwd$|secret|api[._-]?key|access[._-]?key|authorization|credential|private[._-]?key|cookie|client[._-]?key|connectionstring|auth[._-]?key/i
const personal = /\b[a-z]:[\\/]|\\\\[^\\]+\\|(?:^|[\s"'=])(?:~?\/[^/]|%userprofile%|\$home)|file:\/\/|:\/\/[^/\s]+@|(?:key|token|auth|sig|password|passwd|pwd|secret)\s*[:=]|\b(?:bearer|basic)\s+\S|(?:gh[pousr]_|github_pat_|sk-|AKIA)[\w-]{8,}|-----BEGIN .*PRIVATE KEY|[\w.+-]@[\w.-]+\.[a-z]{2,}/i
const editorKeys = new Set(['editor.tokenColorCustomizations','editor.semanticTokenColorCustomizations','editor.maxTokenizationLineLength'])
const privateKey = k => (!editorKeys.has(k) && credential.test(k)) || personal.test(k)
function risky(value) {
  if (Array.isArray(value)) return value.some(risky)
  if (object(value)) return Object.entries(value).some(([k,v])=> privateKey(k) || risky(v))
  return typeof value === 'string' && personal.test(value)
}

// Only mixed-type histories need an atomic fold. A scalar clears all earlier children.
function overlay(before, next) {
  if (!object(before) || !object(next)) return next
  const out = Object.assign(dict(),before)
  for (const [key,value] of Object.entries(next)) out[key] = overlay(before[key],value)
  return out
}

export function decide(plan,path,choice) {
  const rules = plan.rules.filter(r=>!same(r.path,path))
  if (choice !== 'auto') rules.push({path,choice})
  return {...plan,rules}
}

export function analyze(plan) {
  const layers = sources(plan)
  const rules = new Map()
  for (const rule of plan.rules) {
    check(only(rule,['path','choice']) && Array.isArray(rule.path) && rule.path.length > 0 &&
      rule.path.length <= 48 && rule.path.every(k=>typeof k === 'string') &&
      typeof rule.choice === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(rule.choice) && rule.choice !== 'auto',
      lx("Invalid plan rule.","方案中的规则格式错误。"))
    const key = JSON.stringify(rule.path)
    check(!rules.has(key), lx("Duplicate rule for the same key.","同一项存在重复规则。"))
    rules.set(key,rule)
  }
  const rows = []
  let work = 0
  function walk(path, entries) {
    const key = JSON.stringify(path)
    work += key.length
    check(work <= 4000000 && rows.length < 12000, lx("Too many or excessively long paths. Split the plan.","设置路径过多或过长，请拆成多个方案。"))
    const choice = rules.get(key)?.choice ?? 'auto'
    if (choice === 'auto' && entries.every(e=>object(e.value))) {
      const groups = new Map()
      for (const {id,value} of entries) {
        for (const [k,v] of Object.entries(value)) {
          if (!groups.has(k)) groups.set(k,[])
          groups.get(k).push({id,value:v})
        }
      }
      if (groups.size || !path.length) {
        const full = dict(), safe = dict()
        for (const [k,group] of groups) {
          const child = walk([...path,k],group)
          if (child.full !== undefined) full[k] = child.full
          if (child.safe !== undefined) safe[k] = child.safe
        }
        // Never recreate a branch whose last setting was excluded.
        return {
          full: !path.length || Object.keys(full).length ? full : undefined,
          safe: !path.length || Object.keys(safe).length ? safe : undefined
        }
      }
    }
    const picked = entries.find(e=>e.id === choice)
    if (choice === 'omit' || picked) rules.delete(key)
    const auto = entries.reduce((v,e)=>overlay(v,e.value), undefined)
    const value = choice === 'omit' ? undefined : picked ? picked.value : auto
    const privatePath = path.some(privateKey)
    const hidden = privatePath || entries.some(e=>risky(e.value))
    const sensitive = value !== undefined && (privatePath || risky(value))
    rows.push({path,entries,choice,auto,value,sensitive,private:hidden,
      winner: picked?.id ?? entries.at(-1).id,
      composite: !picked && !same(auto,entries.at(-1).value),
      conflict: entries.some(e=>!same(e.value,entries[0].value))})
    return {full:value,safe:sensitive ? undefined : value}
  }
  const results = walk([],layers.filter(l=>l.enabled).map(({id,value})=>({id,value})))
  return {...results,rows,layers,stale:[...rules.values()]}
}

export function exportSettings(report, includeSensitive = false) {
  check(!report.stale.length, lx("Restore missing sources or clear invalid decisions.","有失效的选择，请恢复原来源或清除失效选择。"))
  return JSON.stringify(includeSensitive ? report.full : report.safe,null,2)+'\n'
}

export function loadPlan(text) {
  const plan = parse(text, 8388608)
  analyze(plan)
  return plan
}

export function demoPlan() {
  const demo = (id,name,text) => ({id,name,text,enabled:true,demo:true})
  return { format:'SettingsLayer/1', rules:[], layers:[
    demo('team',lx("Team defaults","团队规范"),`${lx("{\n  // Team defaults\n  \"editor.tabSize\": 2,\n  \"editor.formatOnSave\": true,\n  \"editor.fontSize\": 14,\n  \"files.autoSave\": \"off\",\n  \"editor.rulers\": [80, 120],\n  \"files.trimTrailingWhitespace\": true,\n  \"files.exclude\": { \"**/.cache\": true },\n}","{\n  // 团队的基础设置\n  \"editor.tabSize\": 2,\n  \"editor.formatOnSave\": true,\n  \"editor.fontSize\": 14,\n  \"files.autoSave\": \"off\",\n  \"editor.rulers\": [80, 120],\n  \"files.trimTrailingWhitespace\": true,\n  \"files.exclude\": { \"**/.cache\": true },\n}")}`),
    demo('project',lx("Project","项目设置"),`${lx("{\n  /* Four spaces for this project */\n  \"editor.tabSize\": 4,\n  \"editor.rulers\": [100],\n  \"editor.formatOnSave\": true,\n  \"files.exclude\": { \"**/dist\": true },\n  \"[markdown]\": { \"editor.wordWrap\": \"on\" }\n}","{\n  /* 项目用四个空格缩进 */\n  \"editor.tabSize\": 4,\n  \"editor.rulers\": [100],\n  \"editor.formatOnSave\": true,\n  \"files.exclude\": { \"**/dist\": true },\n  \"[markdown]\": { \"editor.wordWrap\": \"on\" }\n}")}`),
    demo('personal',lx("Personal","个人偏好"),`{
  "editor.fontSize": 16,
  "files.autoSave": "afterDelay",
  "editor.minimap.enabled": false,
  "workbench.colorTheme": "Default Dark Modern"
}`)
  ]}
}

export function planText(plan) {
  const text = JSON.stringify(plan,null,2)+'\n'
  loadPlan(text)
  return text
}
