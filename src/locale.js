const lxKey='SettingsLayer.language';
function firstLanguage() {
  try { return localStorage.getItem(lxKey)==='zh-CN'?'zh-CN':'en' } catch { return 'en' }
}
function rememberLanguage(code) {
  try { localStorage.setItem(lxKey,code) } catch { /* Storage is optional, including for local files. */ }
}
function updateSwitch(english) {
  document.documentElement.lang=english?'en':'zh-CN';
  document.getElementById('en').setAttribute('aria-pressed',String(english));
  document.getElementById('zh').setAttribute('aria-pressed',String(!english));
  document.querySelector('.lx-languages').setAttribute('aria-label',english?'Language':'语言');
}

// Bind only the initial page copy. User text, imported files and generated results are never traversed.
const lxPage={
  "SettingsLayer · VS Code 设置继承助手": "SettingsLayer · VS Code settings organizer",
  "跳至合并结果": "Skip to merged results",
  "VS Code 设置继承助手": "VS Code settings",
  "方案操作": "Plan actions",
  "仅本机处理": "Local only",
  "使用说明": "Help",
  "打开方案": "Open plan",
  "保存方案": "Save plan",
  "合并设置": "Merge settings",
  "示例方案": "Example",
  "按优先级合并多个 settings.json，逐项确认最终值。": "Combine settings.json files in order and check which values win.",
  "用我的设置": "Use my files",
  "导出 settings.json": "Export settings.json",
  "设置来源": "Sources",
  "按从上到下的顺序合并，越靠下优先级越高。": "Read from the top. Lower sources take priority.",
  "添加来源": "Add source",
  "下次如何更新？": "Updating your setup?",
  "保存方案后，下次打开它，编辑任一来源并替换文件，即可重新合并。": "Save a plan and reopen it later. Edit a source and replace its file to refresh the results.",
  "查看合并规则": "View merge rules",
  "合并结果": "Merged settings",
  "撤销 (Ctrl+Z)": "Undo (Ctrl+Z)",
  "撤销": "Undo",
  "重做 (Ctrl+Y)": "Redo (Ctrl+Y)",
  "重做": "Redo",
  "预览 JSON": "Preview JSON",
  "筛选设置": "Filter settings",
  "搜索设置项": "Search settings",
  "搜索设置项…": "Search settings…",
  "设置项": "Setting",
  "值的变化": "Value change",
  "采用来源": "Source",
  "处理方式": "Decision",
  "显示更多": "Show more",
  "点击设置项查看各层的值": "Choose a key to inspect its source values",
  "离线运行 · 不上传内容，不修改原文件": "Offline · Original files stay untouched",
  "关闭": "Close",
  "请用启用 JavaScript 的现代浏览器打开此文件。": "Use a browser with JavaScript enabled."
};
let lxEnglish=typeof document!=='undefined' && firstLanguage()==='en';
export function lx(english,chinese) { return lxEnglish?english:chinese }
export function lxInstall(onChange) {
  const setters=[];
  function bind(value,put) {
    const key=value.trim();
    if (!Object.hasOwn(lxPage,key)) return;
    const target=value.replace(key,()=>lxPage[key]);
    setters.push(()=>put(lx(target,value)));
  }
  const tree=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
  let node;
  while ((node=tree.nextNode())) {
    const ref=node;
    if (!ref.parentElement.closest('svg,script,style,code,pre,textarea,[contenteditable],.lx-languages'))
      bind(ref.data,v=>ref.data=v);
  }
  for (const el of document.querySelectorAll('[title],[aria-label],[placeholder],[alt],[label],[aria-description],[data-tip],[data-title]')) {
    for(const key of ['title','aria-label','placeholder','alt','label','aria-description','data-tip','data-title']) {
      if (el.hasAttribute(key)) bind(el.getAttribute(key),v=>el.setAttribute(key,v));
    }
  }
  function apply() {
    updateSwitch(lxEnglish);
    for(const set of setters) set();
  }
  apply();
  for (const id of ['en','zh']) {
    document.getElementById(id).addEventListener('click',()=>{
      if (lxEnglish===(id==='en')) return;
      lxEnglish=id==='en';
      rememberLanguage(lx('en','zh-CN'));
      apply();
      onChange();
    });
  }
}
