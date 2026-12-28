const assert=require('node:assert/strict'),fs=require('node:fs');
class Plugin {
  constructor(){this.events=new Map();this.app={workspace:{on:(key,fn)=>{this.events.set(key,fn);return {key,fn};}}};}
  registerEvent(){} registerInterval(){} addCommand(){}
}
const obsidian={Plugin,AbstractInputSuggest:class{},PluginSettingTab:class{},Setting:class{},Notice:class{},setIcon(){}};
const env={obsidian,electron:{},'@electron/remote':{screen:{on(){},removeListener(){}},BrowserWindow:class{}}};
const source=fs.readFileSync('dist/main.js','utf8')
  .replace('module.exports=SimpleStickyNotes;','module.exports={SimpleStickyNotes,StickyStacks};');
const mod={exports:{}};
new Function('module','require',source)(mod,id=>env[id]||require(id));
const {SimpleStickyNotes,StickyStacks}=mod.exports;
function setup(){
  global.document={};
  global.window=new EventTarget();window.clearTimeout=clearTimeout;window.setTimeout=setTimeout;
  const p=new SimpleStickyNotes(),s=p.stacks=new StickyStacks(p);
  const windows=[];
  function win(){
    const w={closed:false,shown:0,destroyed:0,close(){this.closed=true;},destroy(){this.destroyed++;this.closed=true;},
      isDestroyed(){return this.closed;},showInactive(){this.shown++;}};
    windows.push(w);return w;
  }
  const chip=win(),a=win(),b=win(),g={chip,active:null,hidden:true,items:[]};
  function note(w){return {w,g,raw:{},off:[],ui:[],doc:{documentElement:{classList:{remove(){}}}}};}
  const n=note(a),m=note(b);g.active=n;g.items=[n,m];s.groups.add(g);s.notes.set(n.raw,n);s.notes.set(m.raw,m);
  s.watchExit();
  return {p,s,chip,a,b,g,windows};
}
for(const kind of ['quit','pagehide','unload']){
  const {p,s,chip,a,b}=setup();
  const unrelated={closed:false};
  if(kind==='quit')p.events.get('quit')();
  else window.dispatchEvent(new Event(kind));
  assert.ok(chip.closed,kind+' closes rail');
  assert.ok(a.closed&&b.closed,kind+' closes note windows');
  assert.equal(a.destroyed+b.destroyed,0,'note windows must close normally');
  assert.equal(a.shown+b.shown,0,'shutdown must not show hidden notes');
  assert.equal(unrelated.closed,false);
  s.shutdown();window.dispatchEvent(new Event('unload'));
  assert.equal(a.shown+b.shown,0,'repeated events do not reopen notes');
}
{
  const {s,chip,a,b}=setup();
  window.dispatchEvent(new Event('blur'));
  assert.ok(!chip.closed&&!a.closed&&!b.closed,'minimization does not shut down');
  s.onunload();
  assert.ok(chip.closed,'manual disable removes rail');
  assert.ok(!a.closed&&!b.closed&&a.shown&&b.shown,'manual disable restores hidden notes');
}
console.log('OK quit, pagehide, unload, repeated shutdown, minimization and manual disable');
{
  const {p,s,chip,a,b}=setup();
  let delayed,refresh=0;
  window.setTimeout=fn=>{delayed=fn;return 0;};s.refresh=()=>refresh++;
  window.dispatchEvent(new Event('beforeunload'));
  assert.ok(chip.closed&&!a.closed&&!b.closed,'a cancellable close only removes rails');
  p.events.get('quit')();delayed();
  assert.ok(a.closed&&b.closed);assert.equal(refresh,0,'late close cancellation cannot reopen windows');
}
async function startup(){
  global.document={};global.window=new EventTarget();window.clearTimeout=clearTimeout;window.setTimeout=setTimeout;
  window.setInterval=()=>0;
  const p=new SimpleStickyNotes(),changes=[];
  p.app.vault={on(){}};
  p.settingsService={settings:{saveWorkspace:true,stickyStacks:{groups:[]}},async updateSettings(v){changes.push(v);Object.assign(this.settings,v);}};
  const s=p.stacks=new StickyStacks(p);
  await s.onload();
  assert.deepEqual(changes,[{manualStartupV1:true,saveWorkspace:false}]);
  s.onunload();
  const ws=p.app.workspace,root={},main={},left={},right={};let ready,save=0;
  Object.assign(ws,{rootSplit:main,leftSplit:left,rightSplit:right,onLayoutReady(fn){ready=fn;},
    requestSaveLayout(){save++;},iterateAllLeaves(fn){leaves.forEach(fn);},getLayout(){return layout;}});
  const detached=[];
  function leaf(id,path,r,doc={},stateOnly=false){return {id,getRoot:()=>r,getContainer:()=>({doc}),
    view:stateOnly?{}:{file:{path}},getViewState:()=>({type:'markdown',state:{file:path}}),detach(){detached.push(id);}};}
  const leaves=[leaf('owned','A.md',root),leaf('state','B.md',root,{},true),leaf('wrong','Wrong.md',root),
    leaf('main','C.md',main),leaf('unknown','A.md',root),leaf('mainDoc','D.md',root,document)];
  const tab=(id,file)=>({type:'leaf',id,state:{type:'markdown',state:{file}}});
  const floating=(...children)=>({type:'window',children});
  const keep=floating(tab('owned','A.md'),tab('other','Other.md'));
  const layout={main:{},floating:{children:[floating(tab('owned','A.md')),keep,floating(tab('wrong','Wrong.md'))]}};
  p.settingsService.settings.workspaceNotes=[['owned','A.md'],['state','B.md'],['wrong','Expected.md'],['main','C.md'],['mainDoc','D.md'],['late','E.md']].map(([id,filePath])=>({id,filePath}));
  p.addOnLayoutReadListener();
  assert.deepEqual(ws.getLayout().floating.children,[keep,layout.floating.children[2]]);
  let delayed;window.setTimeout=fn=>{delayed=fn;return 0;};
  ready();assert.deepEqual(detached,['owned','state']);assert.equal(save,1);
  leaves.push(leaf('late','E.md',root));delayed();assert.deepEqual(detached,['owned','state','late']);
  p.stopped=true;p.quitting=true;
  assert.deepEqual(ws.getLayout().floating.children,[keep,layout.floating.children[2]],'quit still filters saved sticky windows');
  p.quitting=false;
  assert.equal(ws.getLayout(),layout,'manual disable leaves layout untouched');
  p.restoreLayoutReader();
  console.log('OK startup migration, matching floating leaves and layout filtering');
}
startup().catch(e=>{console.error(e);process.exitCode=1;});
