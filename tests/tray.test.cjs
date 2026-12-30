const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const fs=require('node:fs');
const code=fs.readFileSync('src/side-tabs.js','utf8').split('// Per-main-window tray controller. Owns no secondary windows and no global shortcuts.')[1].split('class StickyStacks {')[0];
const Controller=new Function('ssnText',code+'\nreturn MainWindowTray;')((a,b)=>a);
function fixture(app=new EventEmitter(),platform='win32'){
 const doc={documentElement:{getAttribute:()=>null}},view={},workspace={rootSplit:{containerEl:{ownerDocument:doc}}};
 class Win extends EventEmitter{constructor(){super();this.visible=true;this.closed=0;}isDestroyed(){return false;}hide(){this.visible=false;}show(){this.visible=true;}showInactive(){this.visible=true;}focus(){this.focused=true;}isVisible(){return this.visible;}close(){this.closed++;this.emit('close',evt());}}
 class Tray extends EventEmitter{setContextMenu(x){this.menu=x}setToolTip(x){this.label=x}destroy(){this.destroyed=true}isDestroyed(){return !!this.destroyed}}
 const main=new Win(),note=new Win(),settings=new Win(),other=new Win();
 const remote={app,Tray,Menu:{buildFromTemplate:x=>x},nativeImage:{createFromDataURL:()=>({isEmpty:()=>false})}};
 const ctl=new Controller(main,workspace,{getName:()=> 'test'},view,doc,remote,platform);
 return {ctl,main,note,settings,other,doc,view,workspace,remote,app};
}
function evt(){return {cancelable:true,preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true}};}
test('default inactive, non-Windows, nonmain disabled',()=>{
 const f=fixture();assert.equal(f.ctl.intercept(evt(),true),false);
 const m=fixture(undefined,'linux');assert.equal(m.ctl.enable(),false);
 f.doc.documentElement.getAttribute=()=> 'sticky';assert.equal(f.ctl.enable(),false);
});
test('renderer close keeps all independent windows visible, restores only main',()=>{
 const f=fixture();assert.equal(f.ctl.enable(),true);const e=evt();assert.equal(f.ctl.intercept(e,true),true);
 assert.equal(e.prevented,true);assert.equal(e.stopped,true);assert.equal(e.returnValue,false);assert.equal(f.main.visible,false);
 for(const w of [f.note,f.settings,f.other])assert.equal(w.visible,true);
 f.ctl.tray.emit('click');assert.equal(f.main.visible,true);assert.equal(f.main.focused,true);
 f.ctl.disable();assert.equal(f.app.listenerCount('before-quit'),0);
});
test('idempotence and duplicate controller prevention',()=>{
 const f=fixture();assert(f.ctl.enable());const t=f.ctl.tray;assert(f.ctl.enable());assert.equal(f.ctl.tray,t);
 const d=new Controller(f.main,f.workspace,{getName:()=> 'test'},f.view,f.doc,f.remote,'win32');
 assert.equal(d.enable(),false);assert.equal(f.app.listenerCount('before-quit'),1);
 f.ctl.disable();assert(t.destroyed);assert(d.enable());d.disable();
});
test('two vaults isolate, real close menu affects only its vault',()=>{
 const a=fixture(),b=fixture(a.app);assert(a.ctl.enable());assert(b.ctl.enable());
 a.ctl.intercept(evt(),true);b.ctl.intercept(evt(),true);
 a.ctl.tray.menu[1].click();assert.equal(a.main.closed,1);assert.equal(a.ctl.active,false);assert.equal(b.main.visible,false);assert.equal(b.ctl.active,true);
 assert.equal(a.app.listenerCount('before-quit'),1);b.ctl.disable();
});
test('quit, session end, and manual disable restore and release hooks',()=>{
 for(const trigger of ['before-quit','will-quit','query-session-end','session-end','disable']){
  const f=fixture();assert(f.ctl.enable());f.ctl.intercept(evt(),false);const t=f.ctl.tray;
  if(trigger==='disable')f.ctl.disable();else if(trigger.startsWith('session')||trigger.startsWith('query'))f.main.emit(trigger);else f.app.emit(trigger);
  assert.equal(f.main.visible,true);assert.equal(t.destroyed,true);assert.equal(f.ctl.intercept(evt(),true),false);
  assert.equal(f.app.listenerCount('before-quit'),0);assert.equal(f.main.listenerCount('query-session-end'),0);
 }
});
test('failure and noncancelable paths do not trap windows',()=>{
 const f=fixture();assert(f.ctl.enable());f.main.hide=()=>{};const e=evt();assert.equal(f.ctl.intercept(e,true),false);assert.equal(e.prevented,undefined);assert.equal(f.ctl.active,false);
 const g=fixture();assert(g.ctl.enable());const n=evt();n.cancelable=false;assert.equal(g.ctl.intercept(n,true),false);assert.equal(g.main.visible,true);
 g.ctl.disable();
 const h=fixture();h.remote.Tray=class {constructor(){throw Error('simulated unavailable tray')}};assert.equal(h.ctl.enable(),false);assert.equal(h.main.visible,true);
});
