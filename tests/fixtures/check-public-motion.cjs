// Deterministic motion tests. Run from the workspace root after building.
const fs=require('node:fs'),assert=require('node:assert/strict');
const target=process.argv[2]||'dist/main.js';
const prefix=fs.readFileSync('tests/fixtures/check-public.cjs','utf8').split('(async()=>{')[0]
  .replace("'dist/main.js'",JSON.stringify(target));
const run=new Function('require',prefix+`
return {base,original,add,pointTo:p=>point=p,getP:()=>p,
  init:async()=>{original.addServices();await original.addSettings();
    service=original.settingsService;p=original.stacks;},screen};`);
const h=run(require);
let now=100000,seq=0;
const tasks=new Map(),all=[];
const schedule=(fn,delay,type)=>{const id=++seq;const t={id,fn,at:now+delay,type};tasks.set(id,t);all.push(t);return id;};
const clear=id=>tasks.delete(id);
const realNow=Date.now;
Date.now=()=>now;
window.setTimeout=(fn,ms)=>schedule(fn,ms,'timer');
window.clearTimeout=clear;
function advance(ms){
 const end=now+ms;let iterations=0;
 for(;;){
   if(++iterations>10000)throw Error('Clock failed to advance at '+now);
   const t=[...tasks.values()].filter(t=>t.at<=end).sort((a,b)=>a.at-b.at||a.id-b.id)[0];
   if(!t)break;
   tasks.delete(t.id);now=t.at;t.fn(now);
 }
 now=end;
}
function raf(n,delay){
 const win=n.doc.defaultView;
 win.requestAnimationFrame=fn=>schedule(fn,delay,'raf');
 win.cancelAnimationFrame=clear;
}
function at(g,n){const r=g.rows.find(r=>!r.plus&&g.items[r.i]===n);
 assert.ok(r);return {x:g.sensor.x+r.rect.x+3,y:g.sensor.y+r.rect.y+3};}
function click(p,g,n){const pos=at(g,n);h.pointTo(pos);
 p.railDown(g,g.items.indexOf(n),pos);p.railUp(g,pos);}
async function main(){
 await h.init();const p=h.getP();
 const a=h.add('Motion A',200),b=h.add('Motion B',700),c=h.add('Motion C',1200);
 p.stackAll(a.g);const g=a.g;
 h.screen.getAllDisplays=()=>[h.screen.getDisplayMatching(g.b),
   {workArea:{x:-1600,y:-100,width:1600,height:860}}];
 for(const n of g.items)n.w.setShape=function(shape){this.shape=shape;};
 p.dock(g,'left');p.opts.duration=220;
 for(const n of g.items)raf(n,16);
 p.fold(g);advance(80);
 assert.ok(g.motion&&g.hidden,'fold in progress');
 const old=g.active,position=old.w.getBounds(),oldTasks=[...tasks.values()];
 const next=g.items.find(n=>n!==old);
 let focused=0;next.raw.focusStickyWindow=()=>{focused++;};
 click(p,g,next);
 assert.equal(g.active,next,'click during fold selects immediately');
 assert.equal(focused,1,'click focuses selected note');
 assert.ok(g.motion&&!g.hidden,'selection continues opening animation');
 assert.deepEqual(next.w.getBounds(),position,'handoff preserves displayed position');
 assert.ok(!old.w.isVisible(),'previous window hidden');
 const selectedBounds=next.w.getBounds();
 for(const t of oldTasks)t.fn(now); // callbacks delivered after cancellation
 assert.deepEqual(next.w.getBounds(),selectedBounds,'stale callbacks cannot move selected window');
 advance(600);
 assert.ok(!g.motion&&!g.hidden&&next.w.isVisible());
 assert.deepEqual(next.w.getBounds(),g.b);
 assert.ok(g.items.filter(n=>n!==next).every(n=>!n.w.isVisible()));
 // Switch during opening and check that the old window cannot reappear.
 p.fold(g);advance(70);click(p,g,old);advance(40);
 assert.ok(g.motion);const pos=g.active.w.getBounds(),stale=[...tasks.values()];
 const third=g.items.find(n=>n!==g.active);
 click(p,g,third);
 assert.equal(g.active,third);
 assert.deepEqual(third.w.getBounds(),pos,'opening handoff preserves position');
 for(const t of stale)t.fn(now);
 advance(600);assert.ok(!g.motion&&third.w.isVisible());
 assert.ok(g.items.filter(n=>n!==third).every(n=>!n.w.isVisible()));
 // Hover a different tab during folding. No focus should be stolen.
 let hoverFocus=0;
 for(const n of g.items)n.raw.focusStickyWindow=()=>hoverFocus++;
 p.fold(g);advance(70);
 const folding=g.active,foldPos=folding.w.getBounds();
 assert.ok(folding.w.shape?.length,'adjacent display clips the moving window');
 const hovered=g.items.find(n=>n!==folding);
 h.pointTo(at(g,hovered));p.tick();
 assert.equal(g.active,hovered,'hover during fold selects the hovered tab');
 assert.deepEqual(hovered.w.getBounds(),foldPos,'hover handoff is continuous');
 assert.deepEqual(folding.w.shape,[],'old window clipping cleared');
 assert.ok(!folding.w.isVisible());assert.equal(hoverFocus,0);
 advance(600);assert.ok(!g.motion&&hovered.w.isVisible());
 // A press begun during motion is treated as a click even if the pointer
 // travels far before release.
 p.fold(g);advance(50);
 const pressed=g.items.find(n=>n!==g.active),start=at(g,pressed),count=g.items.length;
 p.railDown(g,g.items.indexOf(pressed),start);
 p.railUp(g,{x:start.x+500,y:start.y+200});
 assert.equal(g.active,pressed);assert.equal(g.items.length,count,'moving press does not split');
 advance(600);
 const plus=g.rows.find(r=>r.plus),plusAt={x:g.sensor.x+plus.rect.x+3,y:g.sensor.y+plus.rect.y+3};
 let creates=0;const create=p.createIn;p.createIn=()=>creates++;
 p.fold(g);advance(30);
 p.railDown(g,g.items.length,plusAt);p.railUp(g,plusAt);
 assert.equal(creates,1,'plus works during motion');p.createIn=create;
 advance(600);
 // A suspended renderer must finish through the watchdog.
 for(const n of g.items)raf(n,10000);
 p.fold(g);advance(1000);
 assert.ok(!g.motion&&g.hidden&&!g.active.w.isVisible(),'watchdog completes fold');
 click(p,g,old);advance(1000);
 assert.ok(!g.motion&&!g.hidden&&old.w.isVisible(),'watchdog completes opening');
 console.log('OK animated click handoff, stale frames, visibility and watchdog');
 p.onunload();
}
main().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{Date.now=realNow;});
