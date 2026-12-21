import {same,demoPlan,analyze,decide,loadPlan,planText,exportSettings} from './core.mjs'

const $ = id=>document.getElementById(id)
const esc = s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icons = {
  layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  merge:'M5 4v3q0 5 7 5t7 5v3M19 4v3q0 5-7 5M15 17l4 4 4-4M2 4h6M16 4h6',
  help:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
  shield:'M12 2 3.5 5.5v6q.5 7 8.5 10.5 8-3.5 8.5-10.5v-6zM8 12l2.7 2.7L16 9',
  save:'M5 3h12l4 4v12q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM7 21v-8h10v8M8 3v5h7V3',
  folder:'M2 8V6q0-2 2-2h5l3 3h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2V8ZM3 10h18',
  lab:'M9 3h6M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
  plus:'M12 5v14M5 12h14',file:'M14 2H6q-2 0-2 2v16q0 2 2 2h12q2 0 2-2V8l-6-6v6h6M9 15h6m-3-3v6',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v4q0 2 2 2h12q2 0 2-2v-4',
  undo:'M9 5 3 11l6 6M4 11h10q7 0 7 8',redo:'M15 5l6 6-6 6M20 11H10q-7 0-7 8',
  code:'M7 6l-6 6 6 6m10-12 6 6-6 6M14 3l-4 18',
  lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14q2 0 2 2v7q0 2-2 2H5q-2 0-2-2v-7q0-2 2-2ZM12 14v3',
  right:'M9 5l7 7-7 7',down:'M6 9l6 6 6-6',up:'M6 15l6-6 6 6',
  close:'M6 6l12 12M18 6 6 18',search:'M3 10a7 7 0 1 0 14 0 7 7 0 1 0-14 0M15 15l6 6',
  refresh:'M4 10a8 8 0 0 1 14-4l2 2V3M20 8h-5M20 14a8 8 0 0 1-14 4l-2-2v5M4 16h5',
  team:'M5 8a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0M2 20v-1q0-5 6.5-5t6.5 5v1M16 5a3.5 3.5 0 0 1 0 6.5M18 15q4 .5 4 5',
  person:'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21q0-6 8-6t8 6',
  edit:'M15 5l4 4M4 15 16 3q1-1 2 0l1 1q1 1 0 2L10 19l-6 1zM14 21h7',
  arrow:'M4 12h16m-6-6 6 6-6 6',
  conflict:'M3 8h17l-4-4M21 16H4l4 4',warn:'M12 3 1 21h22ZM12 10v4m0 3v.1'
}
const icon = id=>`<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[id]}"/></svg>`
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i))
const modal = $('modal')
let plan = demoPlan(), report = analyze(plan)
let filter = 'all', limit = 80, expanded = new Set(), timer
const past = [], future = []
const demoActive = ()=>plan.layers.some(l=>l.demo)
const byId = id=>report.layers.find(l=>l.id===id)
const label = path=>path.map(k=>k || '""').join(' › ')
const short = (s,n=100)=>s.length>n ? s.slice(0,n)+'…' : s
const compact = v=>short(JSON.stringify(v),55)
const styleOf = id=>{
  const i = ['team','project','personal'].indexOf(id)
  if (i>=0) return i
  const color = /^L([0-4])-/.exec(id)
  return color ? Number(color[1]) : id.charCodeAt(0)%5
}
function newId(layers) {
  const used=layers.map(l=>styleOf(l.id))
  const color=[0,1,2,3,4].find(c=>!used.includes(c))??layers.length%5
  return 'L'+color+'-'+crypto.randomUUID()
}
function tell(msg) {
  clearTimeout(timer)
  $('notice').textContent=msg
  $('notice').hidden=false
  timer=setTimeout(()=>$('notice').hidden=true,3500)
}
function apply(next,msg,reset=false) {
  const evaluated=analyze(next)
  past.push(plan)
  if(past.length>50) past.shift()
  future.length=0
  plan=next
  report=evaluated
  if (reset) resetView()
  expanded.clear()
  render()
  if(msg) tell(msg)
}
function travel(from,to,msg) {
  if (!from.length) return
  to.push(plan)
  plan=from.pop()
  report=analyze(plan)
  expanded.clear()
  resetView()
  render()
  tell(msg)
}
$('undo').onclick=()=>travel(past,future,'已撤销')
$('redo').onclick=()=>travel(future,past,'已重做')
document.addEventListener('keydown',e=>{
  if(modal.open || e.target.matches('input,textarea,select') || !(e.ctrlKey||e.metaKey)) return
  if(['z','y'].includes(e.key.toLowerCase())){
    e.preventDefault()
    $(e.shiftKey || e.key.toLowerCase()==='y'?'redo':'undo').click()
  }
})

function layerCard(layer,i) {
  const {id,name,enabled,value}=layer
  const n=esc(name), color=styleOf(id)
  const toggle=(enabled?'停用 ':'启用 ')+n
  return `<article class="layer c${color} ${enabled?'':'off'}" data-index="${i}">
    <div class="line">
      <span class="stamp">${icon(['team','folder','person','layers','layers'][color])}</span>
      <div class="name"><strong>${n}</strong><small>${Object.keys(value).length} 个顶层键${layer.demo?' · 示例':''}</small></div>
      <button class="toggle" aria-label="${toggle}" title="${toggle}" data-action="toggle" aria-pressed="${enabled}"><span></span></button>
    </div>
    <div class="layerbar">
      <button class="quiet" data-action="edit" aria-label="编辑 ${n}">${icon('edit')}编辑</button>
      <button class="quiet" data-action="up" title="上移 ${n}" aria-label="上移 ${n}" ${!i?'disabled':''}>${icon('up')}</button>
      <button class="quiet" data-action="down" title="下移 ${n}" aria-label="下移 ${n}" ${i===plan.layers.length-1?'disabled':''}>${icon('down')}</button>
    </div>
  </article>`
}
$('layers').onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  const i=Number(btn.closest('article').dataset.index), act=btn.dataset.action
  if(act==='edit') return editLayer(i)
  const layers=[...plan.layers]
  const j=act==='toggle'?i:i+(act==='up'?-1:1)
  if(act==='toggle') layers[i]={...layers[i],enabled:!layers[i].enabled}
  else [layers[i],layers[j]]=[layers[j],layers[i]]
  apply({...plan,layers},'已重新合并')
  document.querySelector(`[data-index="${j}"] [data-action="${act}"]`)?.focus({preventScroll:true})
}
function badge(id) {
  return `<span class="source c${styleOf(id)}">${esc(byId(id).name)}</span>`
}
function trace(r) {
  const entry=(id,value)=>`<div>${badge(id)}<pre>${r.private?'已隐藏，请在来源中查看':esc(JSON.stringify(value,null,2))}</pre></div>`
  return `<div class="trace"><strong>各层原值 · 由低到高</strong>
    ${r.entries.map(e=>entry(e.id,e.value)).join('')}
    <div>优先级合并后<pre>${r.private?'已隐藏':esc(JSON.stringify(r.auto,null,2))}</pre></div>
    <div>最终值<pre>${r.value===undefined?'已排除':r.private?'已隐藏':esc(JSON.stringify(r.value,null,2))}</pre></div>
  </div>`
}
function rowHTML(r,i) {
  const open=expanded.has(i), name=esc(label(r.path)), single=esc(r.path.at(-1)||'""')
  const isOmit=r.choice==='omit', pinned=!isOmit&&r.choice!=='auto'
  const changed=r.conflict||pinned
  const before=pinned?r.auto:r.entries.at(-2)?.value
  const option=(v,s)=>`<option value="${esc(v)}" ${r.choice===v?'selected':''}>${esc(s)}</option>`
  const value=isOmit?'已排除':r.private?'已隐藏':esc(compact(r.value))
  const diff=changed&&!r.private&&!isOmit&&before!==undefined&&!same(before,r.value)
  return `<article class="item ${isOmit?'omitted':''}" data-row="${i}"><div class="row">
    <button class="key" data-expand aria-expanded="${open}" aria-label="${open?'收起':'展开'} ${name}">
      ${icon(open?'down':'right')}
      <span>${r.path.length>1?'<small>'+esc(label(r.path.slice(0,-1)))+'</small>':''}${single}</span>
      ${r.conflict?'<span class="conflict" title="各层的值不同">'+icon('conflict')+'<span class="sr">冲突</span></span>':''}
      ${r.private?icon('lock'):''}
    </button>
    <div class="change">${diff?`<del>${esc(compact(before))}</del>${icon('arrow')}`:''}<code>${value}</code></div>
    <div>${isOmit?'—':r.composite?'多层合并':badge(r.winner)}</div>
    <div class="select ${r.choice!=='auto'?'selected':''}">
      <select aria-label="处理 ${name}">
      ${option('auto','按优先级')}
      ${r.entries.map(e=>option(e.id,'保留 · '+byId(e.id).name)).join('')}
      ${option('omit','排除此项')}</select>${icon('down')}
    </div>
  </div>${open?trace(r):''}</article>`
}
const filters=[
  ['all','全部',()=>true],['conflict','冲突',r=>r.conflict],
  ['manual','已调整',r=>r.choice!=='auto'],['private','隐私',r=>r.private]
]
function resetView(){filter='all'; $('search').value=''; limit=80}
function renderRows() {
  const query=$('search').value.trim().toLowerCase()
  const test=filters.find(f=>f[0]===filter)[2]
  const found=report.rows.map((r,i)=>[r,i]).filter(([r])=>test(r)&&label(r.path).toLowerCase().includes(query))
  $('tabs').innerHTML=filters.map(([k,n,fn])=>`<button data-filter="${k}" aria-pressed="${filter===k}">${n} <span>${report.rows.filter(fn).length}</span></button>`).join('')
  const empty=report.rows.length?'没有匹配项。<button class="link" id="clear">清除筛选</button>':'请添加或启用含设置的来源。'
  $('rows').innerHTML=found.slice(0,limit).map(([r,i])=>rowHTML(r,i)).join('')||`<div class="empty">${empty}</div>`
  if($('clear')) $('clear').onclick=()=>{resetView();renderRows()}
  $('count').textContent=`显示 ${Math.min(limit,found.length)} / ${found.length} 项`
  $('more').hidden=limit>=found.length
}
$('search').oninput=()=>{limit=80;renderRows()}
$('more').onclick=()=>{limit+=80;renderRows()}
$('tabs').onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn)return
  filter=btn.dataset.filter
  limit=80
  renderRows()
  document.querySelector(`[data-filter="${filter}"]`).focus({preventScroll:true})
}
$('rows').onclick=e=>{
  const btn=e.target.closest('[data-expand]')
  if(!btn)return
  const i=Number(btn.closest('article').dataset.row)
  if(expanded.has(i)) expanded.delete(i)
  else expanded.add(i)
  renderRows()
  document.querySelector(`[data-row="${i}"] button`).focus({preventScroll:true})
}
$('rows').onchange=e=>{
  const i=Number(e.target.closest('article').dataset.row)
  const path=report.rows[i].path
  try{
    apply(decide(plan,path,e.target.value),'已更新选择，可撤销')
    document.querySelector(`[data-row="${i}"] select`)?.focus({preventScroll:true})
  } catch(err){renderRows();tell(err.message)}
}
function render() {
  const active=plan.layers.filter(l=>l.enabled).length
  $('activeCount').textContent=`已启用 ${active} / ${plan.layers.length}`
  $('demo').hidden=!demoActive()
  $('demo').lastChild.textContent=plan.layers.every(l=>l.demo)?'示例方案':'含示例'
  $('start').querySelector('span').textContent=demoActive()?'用我的设置':'新建方案'
  $('guide').textContent=demoActive()?'按优先级合并多个 settings.json，逐项确认最终值。':'更改只在本页保留。关闭前请保存方案，以便下次更新。'
  $('layers').innerHTML=report.layers.map(layerCard).join('')
  $('add').disabled=plan.layers.length>=16
  $('undo').disabled=!past.length
  $('redo').disabled=!future.length
  $('save').disabled=!plan.layers.length
  const stale=report.stale
  $('stale').hidden=!stale.length
  $('stale').innerHTML=stale.length?`${stale.length} 个选择失效（${esc(short(stale.slice(0,3).map(r=>label(r.path)).join('、')))}）。请恢复来源，或清除这些选择后再导出。 <button class="link" id="reset">清除失效选择</button>`:''
  if($('reset')) $('reset').onclick=()=>apply({...plan,rules:plan.rules.filter(r=>!stale.includes(r))},'已清除失效选择，可撤销')
  const risk=report.rows.filter(r=>r.sensitive).length
  $('risk').hidden=!risk
  $('risk').textContent=`有 ${risk} 项疑似含隐私，默认不导出。请检查来源中的令牌、密码与个人路径。`
  $('export').disabled=$('json').disabled=!!stale.length||!report.rows.length
  renderRows()
}

function dialog(title,html) {
  $('title').textContent=title
  $('content').innerHTML=html
  $('notice').hidden=true
  if (!modal.open) modal.showModal()
  modal.scrollTop=0
  $('close').focus()
}
const actions=(label,id='confirm')=>`<div class="actions"><button class="cancel">取消</button><button class="primary" id="${id}">${label}</button></div>`
$('close').onclick=()=>modal.close()
modal.addEventListener('click',e=>{if(e.target.matches('.cancel'))modal.close()})
modal.addEventListener('close',()=>{if(!modal.open)$('content').replaceChildren()})
function download(name,text) {
  const link=document.createElement('a')
  const url=URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'}))
  link.href=url
  link.download=name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
  modal.close()
  tell('已请求下载，请在浏览器下载列表中查看。')
}
async function readFile(file,max) {
  if (file.size>max) throw Error('文件太大，请拆分后再试。')
  let text
  try { text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer()) }
  catch { throw Error('读取失败。请确认文件可访问并保存为 UTF-8。') }
  return text
}
function editLayer(i=-1,fresh=false) {
  const old=plan.layers[i]
  const base=fresh?{format:'SettingsLayer/1',layers:[],rules:[]}:plan
  const note=fresh?'应用后从这个来源开始新方案，原方案可撤销恢复。':
    demoActive()?'当前含示例。要从自己的文件开始，请取消并点「用我的设置」。':'替换同一来源会保留逐项选择，并按新内容重新计算。'
  dialog(old?'编辑来源':fresh?'用我的设置新建方案':'添加来源',`
    <p>${note}</p>
    <label class="field">来源名称<input id="name" maxlength="32" autocomplete="off" placeholder="例如 团队、项目、个人"></label>
    <div class="line inputbar">
      <label for="text">设置内容</label>
      <button id="fileButton">${icon('folder')}${old?'替换文件':'读取文件'}</button>
      <input id="sourceFile" type="file" accept=".json,.jsonc,.txt" hidden>
    </div>
    <textarea id="text" spellcheck="false" autocomplete="off" placeholder='粘贴完整的 settings.json，如 { "editor.tabSize": 2 }'></textarea>
    <p class="hint">支持 //、/* */ 注释和尾逗号。读取文件会替换上方草稿，应用前请检查私人信息。</p>
    <div role="alert" id="problem"></div>
    <div class="actions">${old?'<button id="remove" class="danger">移除此来源</button>':''}
      <button class="cancel">取消</button><button id="apply" class="primary">应用来源</button>
    </div>`)
  const name=$('name'),area=$('text'),file=$('sourceFile'),ok=$('apply'),problem=$('problem')
  let number=1
  while(base.layers.some(l=>l.name==='来源 '+number)) number++
  name.value=old?.name??'来源 '+number
  name.select()
  let raw=old?.text??''
  area.value=raw
  $('fileButton').onclick=()=>file.click()
  file.onchange=async()=>{
    const f=file.files[0]
    if(!f)return
    ok.disabled=area.disabled=$('fileButton').disabled=true
    const pick=$('fileButton')
    try {
      raw=await readFile(f,2097152)
      area.value=raw
      problem.textContent=''
    } catch(err) {problem.textContent=err.message}
    finally {ok.disabled=area.disabled=pick.disabled=false;file.value=''}
  }
  if(old) $('remove').onclick=()=>{
    dialog('移除来源',`<p>从本方案移除「${esc(old.name)}」及未应用的草稿。原始文件不受影响，移除后可撤销。</p>${actions('确认移除')}`)
    $('confirm').onclick=()=>{
      apply({...plan,layers:plan.layers.filter(l=>l!==old)},'已移除来源，可撤销',true)
      modal.close()
    }
  }
  ok.onclick=()=>{
    const text=raw.replace(/\r\n?/g,'\n')===area.value?raw:area.value
    const layer={name:name.value.trim(),id:old?.id??newId(base.layers),enabled:old?.enabled??true,text}
    if(old?.demo && old.text===text) layer.demo=true
    const layers=[...base.layers]
    layers[old?i:layers.length]=layer
    try {
      apply({...base,layers},'已应用来源，可在合并结果中检查',true)
      modal.close()
    } catch(err) {
      problem.textContent=err.message
      if(Number.isInteger(err.index)){
        const pos=text.slice(0,err.index).replace(/\r\n?/g,'\n').length
        area.focus()
        area.setSelectionRange(pos,pos+1)
      } else name.focus()
      problem.scrollIntoView({block:'nearest'})
    }
  }
}
$('start').onclick=()=>editLayer(-1,true)
$('add').onclick=()=>editLayer()

$('save').onclick=()=>{
  dialog('保存私人方案',`<p>下次用「打开方案」恢复全部来源、顺序、开关和逐项选择。文件保存在浏览器下载位置。</p>
    <p class="warning">方案是明文，包含注释、已排除项、已停用来源和可能的令牌、账号或个人路径。请勿上传或提交到代码仓库。</p>
    <label class="check"><input id="ack" type="checkbox">我会将方案留在私人设备上，不与他人分享</label>
    <div role="alert" id="problem"></div>${actions('下载私人方案')}`)
  const save=$('confirm')
  save.disabled=true
  $('ack').onchange=e=>save.disabled=!e.target.checked
  save.onclick=()=>{
    try{download('我的设置.settingslayer.json',planText(plan))}
    catch(err){$('problem').textContent=err.message}
  }
}
$('open').onclick=()=>{
  dialog('打开方案',`<p>选择之前保存的 .settingslayer.json。载入会替换当前方案，可以撤销。单份 settings.json 请用「添加来源」。</p>
    <label class="field">私人方案文件<input type="file" id="planFile" accept=".json"></label>
    <p id="openInfo"></p><div id="openError" role="alert"></div>${actions('载入方案')}`)
  const ok=$('confirm'),error=$('openError'),info=$('openInfo')
  let current=0
  ok.disabled=true
  $('planFile').onchange=async e=>{
    const id=++current, f=e.target.files[0]
    ok.disabled=true
    error.textContent=info.textContent=''
    if(!f)return
    try{
      const loaded=loadPlan(await readFile(f,33554432))
      if(id!==current) return
      info.textContent=`已识别 ${loaded.layers.length} 个来源和 ${loaded.rules.length} 项选择。${loaded.layers.some(l=>l.demo)?'含示例数据。':''}`
      ok.disabled=false
      ok.onclick=()=>{apply(loaded,'方案已载入。编辑任一来源即可更新。',true);modal.close()}
    } catch(err) {if(id===current)error.textContent=err.message}
  }
}
function exportDialog() {
  const risk=report.rows.filter(r=>r.sensitive).length
  const count=report.rows.filter(r=>r.value!==undefined).length
  dialog('预览与导出',`
    ${demoActive()?'<p class="warning">方案含示例来源，请勿直接覆盖自己的设置。</p>':''}
    <p>仅下载下方 JSON。先另存原文件作为备份，核对设置和可执行路径后再手动使用。分享前请复查令牌、密码和私人路径，自动识别可能遗漏。</p>
    ${risk?`<label class="check warning"><input type="checkbox" id="include">显示并包含 ${risk} 项疑似隐私内容，仅限个人使用</label>`:''}
    <div class="previewbar"><strong>settings.json</strong><span id="stats"></span></div>
    <pre id="preview" tabindex="0"></pre>
    ${actions('下载 settings.json')}`)
  function update(){
    const include=$('include')?.checked??false
    const total=count-(include?0:risk)
    $('stats').textContent=`导出 ${total} 项 · 跳过 ${report.rows.length-total} 项`
    $('preview').textContent=exportSettings(report,include)
    $('confirm').disabled=total===0
    if(!total)$('stats').textContent+=' · 无可导出内容'
  }
  if(risk)$('include').onchange=update
  update()
  $('confirm').onclick=()=>download('settings.json',$('preview').textContent)
}
$('export').onclick=$('json').onclick=exportDialog
$('help').onclick=$('rules').onclick=()=>{
  dialog('使用说明与合并规则',`<div class="help">
    <h3>第一次使用</h3>
    <p>在示例中点开 editor.tabSize，试着保留团队的 2 或采用项目的 4。用「撤销」恢复。点「用我的设置」从自己的文件开始，继续「添加来源」叠加下一份。</p>
    <h3>怎样决定最终值？</h3>
    <p>从上到下合并启用的来源。不同的值标为冲突 ${icon('conflict')}，默认采用靠下的值。点开设置项可看各层原值。保留会跟随指定来源的最新值，排除会从输出删除该项，选「按优先级」可恢复自动计算。</p>
    <p>同名对象逐项合并，数组整体替换。类型变化按先后覆盖，整项处理。null 是值。点号属于键名，[javascript] 与 [javascript][typescript] 独立。列表按末级项计数。选择失效时先恢复来源或清除失效选择。</p>
    <h3>导出与长期更新</h3>
    <p>先把原 settings.json 复制到安全位置。预览后下载新文件，手动核对再使用。输出不含注释，不会写入 VS Code。保存私人方案后，下次打开方案，点「编辑」→「替换文件」→「应用来源」。不会自动同步。关闭页面会清空未保存工作。</p>
    <h3>与 VS Code 的区别</h3>
    <p>此处只生成一份文件。VS Code 另按用户、远程、工作区、文件夹、特定语言和策略等决定实际生效值。本工具不读取扩展架构，不验证键名、适用范围或命令安全，不执行命令，也不跟随 extends 引用。请只使用可信配置。</p>
    <p>仅本机处理。私人方案包含所有原文，不要分享。快捷键 Ctrl+Z 撤销，Ctrl+Y 重做。</p>
    </div><div class="actions"><button id="sample">载入示例</button><button class="cancel primary">知道了</button></div>`)
  $('sample').onclick=()=>{apply(demoPlan(),'已载入示例，可撤销恢复',true);modal.close()}
}
render()
