import test from 'node:test'
import assert from 'node:assert/strict'
import * as sl from '../src/core.mjs'

const plain = o => JSON.parse(JSON.stringify(o))
const source = (id, text, enabled=true) => ({id, name:id, text, enabled})
const plan = (...layers) => ({format:'SettingsLayer/1', layers, rules:[]})
const result = (p, full) => JSON.parse(sl.exportSettings(sl.analyze(p), full))
const a = source('base','{"editor.tabSize":2,"editor.rulers":[80,100],"a":false}')
const b = source('local','{"editor.tabSize":4,"editor.rulers":[120],"a":false}')

test('JSONC retains URL, escaped quote, slashes, BOM, array commas and dotted keys', ()=>{
  const input = '\uFEFF'+ String.raw`{/*one*/"a.b":"https://host/a//b/*xx*/\"hi", // two
  "a":{"b":[null, -1.2e-2,{},],},}`
  assert.deepEqual(plain(sl.parse(input)),{'a.b':'https://host/a//b/*xx*/"hi',a:{b:[null,-.012,{}]}})
})
test('rejects code, incomplete comments, invalid escapes, wrong root and malformed numbers', ()=>{
  for (const text of ['','[]','null','{"a":}','{"a":1 "b":2}','{"x":1,,}','{"a":01}','{"a":[,]}','{}foo','{/*','{"a":"\\x20"}','{"a":alert(1)}','{"a":1e999}','{"a":9007199254740993}'])
    assert.throws(()=>sl.parse(text),/行.*列/,text)
})
test('duplicate keys are errors even when nested or escaped, with CRLF locations', ()=>{
  assert.throws(()=>sl.parse('{\r\n "a":[{"x":1,\r\n "\\u0078":2}]}'),/3 行.*2 列.*重复/)
  assert.throws(()=>sl.parse('{"x":1,"x":1}'),/重复/)
})
test('limits deeply nested inputs before stack overflow', ()=>{
  assert.throws(()=>sl.parse('{"a":'+'['.repeat(1000)+']'.repeat(1000)+'}'),/嵌套/)
})
test('order and activation affect whole array and primitive winners, not equal values', ()=>{
  const p=plan(a,b)
  assert.deepEqual(result(p),{'editor.tabSize':4,'editor.rulers':[120],a:false})
  const rows=sl.analyze(p).rows
  assert.deepEqual(rows.map(r=>r.conflict),[true,true,false])
  assert.deepEqual(rows[0].entries.map(e=>[e.id,e.value]),[['base',2],['local',4]])
  assert.equal(rows[0].winner,'local')
  assert.equal(result(plan(b,a))['editor.tabSize'],2)
  assert.deepEqual(result(plan(a,{...b,enabled:false}))['editor.rulers'],[80,100])
})
test('nested language blocks use complete literal keys and maintain provenance', ()=>{
  const p=plan(source('t','{"[js]":{"a.b":{"x":1,"y":2}},"[js][ts]":{"a.b":4},"a.b":0,"a":{"b":true}}'),
    source('p','{"[js]":{"a.b":{"x":3},"t":false}}'))
  assert.deepEqual(result(p),{'[js]':{'a.b':{x:3,y:2},t:false},'[js][ts]':{'a.b':4},'a.b':0,a:{b:true}})
  assert.deepEqual(sl.analyze(p).rows.filter(r=>r.conflict).map(r=>r.path),[['[js]','a.b','x']])
})
test('null replaces, empty objects merge, mixed types reset earlier branches', ()=>{
  const p=plan(source('A','{"x":{"a":1},"y":1,"z":{},"w":{"ok":false}}'),
    source('B','{"x":null,"y":null,"w":{}}'),source('C','{"x":{"b":2}}'),source('D','{"x":{"c":3}}'))
  assert.deepEqual(result(p),{x:{b:2,c:3},y:null,z:{},w:{ok:false}})
})
test('prototype-like names survive as inert data', ()=>{
  const s='{"__proto__":{"bad":1},"constructor":{"prototype":{"x":true}},"toString":"hi"}'
  assert.deepEqual(result(plan(source('A',s))),JSON.parse(s))
  assert.equal({}.bad,undefined)
})
test('pin follows source id through reorder and replace, omit prunes empty parent, auto restores', ()=>{
  const p=plan(a,b,source('c','{"[python]":{"editor.tabSize":6}}'))
  const pin=sl.decide(p,['editor.tabSize'],'base')
  const cut=sl.decide(pin,['[python]','editor.tabSize'],'omit')
  assert.ok(!('[python]' in result(cut)))
  assert.equal(result(cut)['editor.tabSize'],2)
  assert.equal(result(sl.decide(cut,['editor.tabSize'],'auto'))['editor.tabSize'],4)
  assert.ok('[python]' in result(p))
  const restored=sl.loadPlan(sl.planText(cut))
  restored.layers.reverse()
  restored.layers[2].text='// new\n{"editor.tabSize":3}'
  assert.equal(result(restored)['editor.tabSize'],3)
  assert.ok(!('[python]' in result(restored)))
})
test('disabled pins and changed paths fail closed until restored or reset', ()=>{
  const p=sl.decide(plan(a,b),['editor.tabSize'],'base')
  p.layers[0]={...p.layers[0], enabled:false}
  assert.equal(sl.analyze(p).stale.length,1)
  assert.throws(()=>result(p),/失效/)
  const q=sl.decide(plan(source('a','{"obj":{"x":1}}')),['obj','x'],'omit')
  q.layers[0].text='{"obj":[1]}'
  assert.throws(()=>result(q),/失效/)
})
test('duplicate layer ids, invalid disabled sources, unknown formats and duplicate rules rejected', ()=>{
  const valid=sl.decide(plan(a,b),['a'],'omit')
  for(const p of [plan(a,a),plan({...b,enabled:false,text:'bad'}),{...valid,format:'x'},
    {...valid,rules:valid.rules.concat(valid.rules)},plan({...a,id:'auto'}),plan({...a,name:''}),
    {...valid, rules:[{path:'abc',mode:'omit'}]}, {...valid,extra:true}])
    assert.throws(()=>sl.loadPlan(JSON.stringify(p)),/来源|方案|行|规则/)
})
test('private plan preserves disabled originals including comments, settings export is strict and readable', ()=>{
  const p=plan(a,source('b','// comment\n{"foo":true,}',false))
  assert.deepEqual(plain(sl.loadPlan(sl.planText(p))),p)
  const text=sl.exportSettings(sl.analyze(p))
  assert.match(text,/\n  "editor.tabSize": 2,/)
  assert.ok(text.endsWith('\n')&&!text.includes('comment'))
})
test('default download omits credentials, machine paths and nested risks but keeps ordinary settings', ()=>{
  const data={apiToken:'fake','git.path':'C:\\temp\\git',obj:{pwd:'foo',safe:1},list:[{authorization:'abc'}],x:'/Users/demo/a',
    unix:'/home/demo',unc:'\\\\host\\share',s:'Bearer example',url:'https://bob:pwd@example.test/', 'editor.fontSize':14}
  const p=plan(source('A',JSON.stringify(data)))
  assert.deepEqual(result(p),{obj:{safe:1},'editor.fontSize':14})
  assert.deepEqual(result(p,true),data)
})
test('hidden values from earlier layers do not leak into public output', ()=>{
  const p=plan(source('t','{"url":"https://x/?token=abc"}'),source('p','{"url":"public"}'))
  assert.equal(sl.analyze(p).rows[0].private,true)
  assert.deepEqual(result(p),{url:'public'})
})
test('safe links are retained while tokens in text, emails and absolute paths are private', ()=>{
  const data={doc:'https://example.org/docs', env:'API_KEY=example123',mail:'test@example.org',db:'postgres://me:pw@example.org',dir:'D:/sample',dir2:'/opt/bin'}
  assert.deepEqual(result(plan(source('team',JSON.stringify(data)))),{doc:'https://example.org/docs'})
})
test('demo conflict traces and final values reflect real VS Code setting types', ()=>{
  const p=sl.demoPlan()
  assert.deepEqual(sl.analyze(p).rows.find(r=>r.path[0]==='editor.tabSize').entries.map(e=>e.value),[2,4])
  assert.equal(result(p)['editor.fontSize'],16)
  assert.deepEqual(result(p)['editor.rulers'],[100])
  assert.equal(result(p)['[markdown]']['editor.wordWrap'],'on')
  assert.equal(sl.analyze(p).rows.filter(r=>r.private).length,0)
})

test('VS Code token color rules and scopes survive, private tokens in values do not',()=>{
  const data={
    'editor.tokenColorCustomizations':{comments:'#689d6a'},
    'editor.semanticTokenColorCustomizations':{enabled:true},
    'editor.maxTokenizationLineLength':20000,
    env:['APP_TOKEN=dummy','USER_PATH=C:\\Temp'],
    plain:'APP_TOKEN=dummy',
    command:'cmd --password=fake',
    endpoint:'https://example.test/?access_token=fake',
    host:'user@example.org',
    nested:{headers:{'X-API-Key':'dummy'}}
  }
  const safe=result(plan(source('one',JSON.stringify(data))))
  assert.deepEqual(safe,{
    'editor.tokenColorCustomizations':{comments:'#689d6a'},
    'editor.semanticTokenColorCustomizations':{enabled:true},
    'editor.maxTokenizationLineLength':20000
  })
})
test('size, depth, malformed schemes and source/plan mixups rejected',()=>{
  assert.throws(()=>sl.analyze(plan(...Array.from({length:17},(_,i)=>source('s'+i,'{}')))),/16/)
  assert.throws(()=>sl.analyze(plan(source('x',' '.repeat(524289)))),/过大/)
  assert.throws(()=>sl.analyze(plan(source('x',sl.planText(plan(a))))),/打开方案/)
  assert.throws(()=>sl.analyze(plan(source('x','{"x":'+JSON.stringify('x'.repeat(300000))+'}'),source('x','{}'))),/重复/)
  assert.throws(()=>sl.loadPlan('{"format":"SettingsLayer/1","layers":[],"rules":[null]}'),/规则/)
})
test('deep duplicate settings in arrays are not confused with key order',()=>{
  const p=plan(source('A','{"x":[{"a":1,"b":2}]}'),source('B','{"x":[{"b":2,"a":1}]}'))
  assert.equal(sl.analyze(p).rows[0].conflict,false)
  assert.equal(sl.analyze(plan(source('A','{"x":[1,2]}'),source('B','{"x":[2,1]}'))).rows[0].conflict,true)
})
test('privacy applied after a pin even if previous value was public',()=>{
  const p=plan(source('A','{"x":"/home/demo"}'),source('B','{"x":"ok"}'))
  assert.deepEqual(result(sl.decide(p,['x'],'A')),{})
  assert.deepEqual(result(sl.decide(p,['x'],'A'),true),{x:'/home/demo'})
})
test('object decision survives branch growth and auto re-expands original children',()=>{
  const p=sl.decide(plan(source('A','{"obj":{}}'),source('B','{}')),['obj'],'omit')
  p.layers[1].text='{"obj":{"x":5}}'
  assert.deepEqual(result(p),{})
  assert.deepEqual(result(sl.decide(p,['obj'],'auto')),{obj:{x:5}})
})
test('independent per-leaf choices survive file replacement without accidentally deleting siblings',()=>{
  const p=plan(source('A','{"[python]":{"editor.rulers":[80],"editor.tabSize":2}}'),source('B','{"[python]":{"editor.rulers":[],"editor.tabSize":4}}'))
  const cut=sl.decide(sl.decide(p,['[python]','editor.rulers'],'omit'),['[python]','editor.tabSize'],'A')
  const q=sl.loadPlan(sl.planText(cut))
  q.layers[0].text='{"[python]":{"editor.rulers":[90],"editor.tabSize":8,"editor.formatOnSave":true}}'
  assert.deepEqual(result(q),{'[python]':{'editor.tabSize':8,'editor.formatOnSave':true}})
})

test('distributed examples reproduce the documented update with project and user overrides',async()=>{
  const {readFileSync}=await import('node:fs')
  const read=id=>readFileSync(new URL('../examples/'+id+'.jsonc',import.meta.url),'utf8')
  const p=plan(...['team','project','personal'].map(id=>source(id,read(id))))
  const expected={
    'editor.tabSize':2, 'editor.formatOnSave':true, 'editor.insertSpaces':true, 'editor.rulers':[100],
    'files.exclude':{'**/.cache':true,'**/dist':true},
    '[markdown]':{'editor.wordWrap':'on','editor.tabSize':4},
    'editor.fontSize':16,'editor.minimap.enabled':false
  }
  assert.deepEqual(result(p),expected)
  const updated=sl.loadPlan(sl.planText(p))
  updated.layers[0].text=read('team-v2')
  assert.deepEqual(result(updated),{...expected,'editor.tabSize':4,'files.trimTrailingWhitespace':true})
})
