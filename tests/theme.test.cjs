const {test}=require('node:test');const assert=require('node:assert/strict');const {readFileSync}=require('node:fs');const {resolve}=require('node:path');const vm=require('node:vm');
const init=readFileSync(resolve(__dirname,'../theme-init.js'),'utf8'),source=readFileSync(resolve(__dirname,'../theme.js'),'utf8');
function boot(saved,light=false,blocked=false){const values=new Map(saved?[['sv-theme',saved]]:[]),root={dataset:{}},events={},system={matches:light,addEventListener(type,fn){this.change=fn;}},button={attrs:{},span:{textContent:''},setAttribute(k,v){this.attrs[k]=v;},querySelector(){return this.span;},addEventListener(type,fn){this[type]=fn;}},checkbox={addEventListener(type,fn){this[type]=fn;}},meta={};const ctx={document:{documentElement:root,querySelectorAll:q=>q==='[data-theme-switch]'?[checkbox]:[button],querySelector:()=>meta},localStorage:{getItem:k=>{if(blocked)throw Error('blocked');return values.get(k)||null;},setItem:(k,v)=>{if(blocked)throw Error('blocked');values.set(k,v);}},matchMedia:()=>system,getComputedStyle:()=>({getPropertyValue:()=>''}),addEventListener:(type,fn)=>events[type]=fn,dispatchEvent(){},CustomEvent:class{}};vm.createContext(ctx);vm.runInContext(init,ctx);vm.runInContext(source,ctx);return{root,button,checkbox,system,events,values};}
test('first visit uses system preference and does not store it as a choice',()=>{
  for (const light of [true,false]) {
    const a=boot(null,light);
    assert.equal(a.root.dataset.theme, light?'light':'dark');
    assert.equal(a.values.has('sv-theme'),false);
  }
});
test('native theme button persists explicit choice across a reload',()=>{
  const a=boot(null,true);
  a.button.click();
  assert.equal(a.root.dataset.theme,'dark');
  assert.equal(a.values.get('sv-theme'),'dark');
  assert.equal(a.button.attrs['aria-label'],'Switch to light theme');
  assert.equal(boot(a.values.get('sv-theme'),true).root.dataset.theme,'dark');
});
test('system changes affect only visitors without an explicit preference',()=>{
  const a=boot(null,false);
  a.system.matches=true;
  a.system.change();
  assert.equal(a.root.dataset.theme,'light');
  const b=boot('light',true);
  b.system.matches=false;
  b.system.change();
  assert.equal(b.root.dataset.theme,'light');
});
test('invalid or unavailable storage falls back without breaking the toggle',()=>{
  assert.equal(boot('invalid',true).root.dataset.theme,'light');
  const a=boot(null,false,true);
  a.button.click();
  assert.equal(a.root.dataset.theme,'light');
  a.system.change();
  assert.equal(a.root.dataset.theme,'light');
});
test('cross-tab preference removal restores system theme and legacy checkbox still works',()=>{
  const a=boot('dark',true);
  a.events.storage({key:'sv-theme',newValue:null});
  assert.equal(a.root.dataset.theme,'light');
  a.checkbox.checked=true;
  a.checkbox.change();
  assert.equal(a.root.dataset.theme,'dark');
  assert.equal(a.button.span.textContent,'Light theme');
});
test('main text, descriptions and action labels retain contrast in both palettes',()=>{
  const css=readFileSync(resolve(__dirname,'../palette.css'),'utf8');
  const luminance=hex=>hex.slice(1).match(/../g).reduce((sum,pair,i)=>{
    const v=parseInt(pair,16)/255;
    return sum+[.2126,.7152,.0722][i]*(v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  },0);
  for (const mode of [':root',':root[data-theme=dark]']) {
    const block=css.split(mode+' {')[1].split('}')[0];
    const color=key=>luminance(block.split('--'+key+':')[1].split(';')[0].trim().replace('white','#ffffff'));
    for (const [text,bg] of [['type','surface'],['secondary','surface'],['action','surface'],['on-action','action']]) {
      const [a,b]=[color(text),color(bg)].sort((x,y)=>x-y);
      assert.ok((b+.05)/(a+.05)>=4.5,mode+' '+text+' on '+bg);
    }
  }
});
