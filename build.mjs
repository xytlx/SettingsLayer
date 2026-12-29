import addFinder from './workspace.cjs';
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const read = name=>readFileSync(new URL(name, import.meta.url),'utf8').replace(/\r\n/g,'\n')
const version = JSON.parse(read('package.json')).version
const css = read('src/style.css')
const js = ['locale.js','core.mjs','ui.mjs'].map(name=>read('src/'+name).replace(/^import .*$/gm,'')).join('\n')
assert.ok(!/<\/script/i.test(js) && !/<\/style/i.test(css))
const digest = text=>createHash('sha256').update(text).digest('base64')
const data = {css, js, version, license:read('LICENSE'), cssHash:digest(css), jsHash:digest(js)}
let html= read('src/index.html').replace(/@@(\w+)@@/g,(_,key)=>data[key])
html = addFinder(html);
if (process.argv.includes('--check')) assert.ok(read('SettingsLayer.html') === html,'Run node build.mjs to rebuild the app')
else writeFileSync(new URL('SettingsLayer.html',import.meta.url),html)
console.log('SettingsLayer',version,Buffer.byteLength(html),'bytes',digest(html))
