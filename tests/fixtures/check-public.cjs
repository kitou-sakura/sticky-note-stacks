const assert=require("node:assert/strict"),fs=require('fs'),{EventEmitter}=require("node:events");
const load=(path,env,extra='')=>{
  let mod={exports:{}};
  new Function('module','require',fs.readFileSync(path,'utf8')+'\n'+extra)(mod,id=>env[id]||require(id));
  return mod.exports;
};
class Element extends EventTarget{
  constructor(name='div'){super();this.name=name;this.children=[];this.style={setProperty(){}};this.classList={add(){},remove(){},toggle(){}};this.isConnected=true;this.offsetHeight=34;}
  appendChild(el){el.parentElement=this;this.children.push(el);}
  after(el){this.parentElement.appendChild(el)}
  querySelector(sel){if(sel==='.view-header')return this.header;}
  setAttribute(){}
  removeAttribute(){}
  getAttribute(){return 'sticky-note-1'}
  closest(){return null}
  replaceChildren(){this.children=[]}
  remove(){this.isConnected=false;}
  setPointerCapture(){}
  hasPointerCapture(){return false}
  getBoundingClientRect(){return {left:this.parentElement.children.indexOf(this)*115,width:115,top:0,height:34,right:(this.parentElement.children.indexOf(this)+1)*115,bottom:34}}
  scrollIntoView(){}
  createElement(type){return new Element(type)}
}
let point={x:0,y:0};
const screen=new EventEmitter();
const display={workArea:{x:0,y:0,width:1920,height:1040}},other={workArea:{x:-1600,y:-100,width:1600,height:860}};
screen.getCursorScreenPoint=()=>point;
screen.getDisplayMatching=b=>b.x+b.width/2<0?other:display;
screen.getDisplayNearestPoint=p=>p.x<0?other:display;
class Win extends EventEmitter{
  constructor({x,y,width,height,show}){super();this.b={x,y,width,height};this.history=[];this.visible=show!==false;this.webContents=new EventEmitter();this.webContents.executeJavaScript=async()=>true;}
  setBounds(b){this.b={...b};this.history.push({...b});this.emit('move')}
  getBounds(){return {...this.b}}
  setPosition(){throw new Error('Simulated native setPosition failure')}
  hide(){this.visible=false}
  showInactive(){if(!this.visible){this.visible=true;this.emit('show')}}
  show(){this.showInactive()}
  isDestroyed(){return !!this.closed}
  isMinimized(){return false}
  isMaximized(){return false}
  isVisible(){return this.visible}
  setIgnoreMouseEvents(){}
  setAlwaysOnTop(){}
  isAlwaysOnTop(){return false}
  loadURL(url){assert.ok(url.startsWith('data:text/html'));this.url=url;}
  moveTop(){}
  focus(){this.emit('focus')}
  destroy(){this.closed=true;this.emit('closed')}
}
global.document={};global.window={setInterval(){},setTimeout,clearTimeout};
const app={workspace:{onLayoutReady(fn){},on(){return {}},setActiveLeaf(){}},vault:{on(){}},plugins:{plugins:{}}};
class Plugin{
 constructor(){this.app=app}
 registerEvent(){}registerInterval(){}addCommand(){}addSettingTab(){}
 async saveData(d){this.data=structuredClone(d);}
 async loadData(){return this.data}
}
const env={electron:{},'@electron/remote':{screen,BrowserWindow:Win},obsidian:{getLanguage:()=> 'zh',Plugin,AbstractInputSuggest:class{},PluginSettingTab:class{},setIcon(){},Notice:class{}}};

const base=load('dist/main.js',env,'module.exports={PluginClass:module.exports,Base:X,Sticky:h,Settings:V}');
const original=app.plugins.plugins['sticky-note-stacks']=new base.PluginClass();
let service,p;
function add(file,x,y=100){
  const doc=new Element();doc.defaultView=new Element();doc.defaultView.innerWidth=360;doc.documentElement=new Element();
  const root=new Element();root.ownerDocument=doc;root.header=new Element();root.appendChild(root.header);
  const leaf={id:file,view:{containerEl:root},detach(){raw.mainWindow.destroy()}};
  const raw=new base.Sticky(leaf,service,original.markdownService);
  raw.activeFile={path:file+'.md',basename:file};
  raw.mainWindow=new Win({x,y,width:360,height:320});
  service.updateWorkspaceNotes(base.Sticky.leafsList);p.sync();
  return p.notes.get(raw);
}
function move(n,tab,start,end){
  point=start;
  const el=tab?n.row.children[n.g.items.indexOf(tab)]:n.header;
  p.begin({button:0,currentTarget:el,pointerId:2,preventDefault(){}},n,tab);
  point=end;
  for(const key of ['pointermove','pointerup'])el.dispatchEvent(Object.assign(new Event(key),{pointerId:2}));
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function checkBlankFiles(stacks,g){
 const vault=app.vault,getSettings=()=>stacks.base.settingsService.settings;
 const oldVault={...vault},oldPath=getSettings().newStickyNotePath;
 const oldOpen=stacks.base.openStickyNotePopup;
 const files=new Map([['Notes/随记1.md',{path:'Notes/随记1.md'}]]);
 const opened=[];
 vault.getAbstractFileByPath=path=>files.get(path)||null;
 vault.adapter={async exists(path){return files.has(path)}};
 vault.create=async(path,content)=>{
   assert.equal(content,'');assert.ok(!files.has(path),'never overwrite existing notes');
   const file={path,content};files.set(path,file);return file;
 };
 let focused=0;
 stacks.base.openStickyNotePopup=async(...args)=>{
   opened.push(args);
   const file=args[0],n=add(file.path.slice(0,-3),300);
   n.raw.activeFile={...file,basename:file.path.split('/').pop().replace(/\.md$/,'')};
   n.raw.view={getMode:()=> 'source',editor:{focus(){focused++}}};
 };
 try{
   getSettings().newStickyNotePath='Notes';
   await stacks.createIn(g);await stacks.createIn(g);
   assert.deepEqual([...files.keys()],['Notes/随记1.md','Notes/随记2.md','Notes/随记3.md']);
   assert.deepEqual(opened.map(args=>args[0].path),['Notes/随记2.md','Notes/随记3.md']);
   assert.ok(opened.every(args=>args[0]&&args[2]===false),'open the new file independently');
   getSettings().newStickyNotePath='';
   await stacks.createIn(g);
   assert.equal(opened.at(-1)[0].path,'随记1.md','empty folder uses vault root');
   assert.ok(!stacks.creating);
   assert.equal(focused,3,'new notes receive editor focus');
   console.log('OK blank files, configured folder, collision avoidance and independent opening');
 }finally{
   for(const key of Object.keys(vault))delete vault[key];
   Object.assign(vault,oldVault);
   getSettings().newStickyNotePath=oldPath;stacks.base.openStickyNotePopup=oldOpen;
 }
}
async function checkStackNoteLifecycle(plugin){
 const proto=base.Sticky.prototype,init=proto.initStickyNote,priorObserver=global.MutationObserver;
 const observers=[],instances=[];
 global.MutationObserver=class {
   constructor(callback){this.callback=callback;observers.push(this);}
   observe(){this.connected=true;}
   disconnect(){this.connected=false;}
 };
 proto.initStickyNote=async function(file){
   instances.push(this);
   this.activeFile=file;
   this.hideInlineTitleOnly=()=>{};
   this.mainWindow={isDestroyed:()=>false,setTitle(title){this.title=title}};
   this.refreshNoteTitle();
 };
 function makeLeaf(){
   const header={setText(s){this.text=s}},title={textContent:''};
   const doc={querySelector(sel){return sel==='title'?title:null}};
   const view={file:{path:'Old.md',basename:'Old'},containerEl:{ownerDocument:doc,
     querySelector(sel){return sel==='.view-header-title'?header:null}}};
   return {view,header,title,detach(){this.detached=true}};
 }
 try{
   const file={path:'Notes/New.md',basename:'New'},first=makeLeaf();
   await plugin.attachStickyNoteToLeaf(first,file);
   const n=instances.at(-1),old=observers.at(-1);
   assert.equal(n.getCurrentFile(),file,'target file wins over stale leaf view');
   assert.equal(first.header.text,'NEW');assert.ok(old.connected);
   n.activeFile={path:'Notes/Renamed.md',basename:'Renamed'};
   n.refreshNoteTitle();
   assert.equal(first.header.text,'RENAMED');assert.equal(old.connected,false);
   const renamedObserver=observers.at(-1);assert.ok(renamedObserver.connected);
   n.closeStickyNote();assert.ok(first.detached);assert.equal(renamedObserver.connected,false);
   const reopened=makeLeaf();
   await plugin.attachStickyNoteToLeaf(reopened,n.activeFile);
   assert.equal(reopened.header.text,'RENAMED','reopened title uses target file');
   instances.at(-1).closeStickyNote();
   console.log('OK StackNote target title, rename observer cleanup and close/reopen');
 }finally{
   proto.initStickyNote=init;global.MutationObserver=priorObserver;
 }
}
function checkRailPage(g){
 const vm=require('node:vm'),w=g.chip,events=[];
 const doc={
   body:{children:[],replaceChildren(){this.children=[]},appendChild(el){this.children.push(el)}},
   createElement(){return {style:{},setPointerCapture(id){this.capture=id}}}
 };
 Object.defineProperty(doc,'title',{set(s){events.push(s);w.emit('page-title-updated',{},s)}});
 const win={addEventListener(){}},ctx=vm.createContext({document:doc,window:win});
 const html=decodeURIComponent(w.url.slice(w.url.indexOf(',')+1));
 const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
 assert.ok(script,'rail page contains a script');
 vm.runInContext(script,ctx);
 win.draw(g.rows);
 assert.equal(doc.body.children.length,g.rows.length);
 assert.equal(doc.body.children[0].textContent,g.rows[0].name);
 assert.equal(doc.body.children.at(-1).textContent,'+');
 const row=g.rows[1],el=doc.body.children[1];
 const at=r=>({x:g.sensor.x+r.rect.x+5,y:g.sensor.y+r.rect.y+5});
 point=at(row);
 el.onpointerdown({button:0,pointerId:9,preventDefault(){}});
 assert.equal(el.capture,9);assert.equal(p.railPress.n,g.items[row.i]);
 const chosen=g.items[row.i];
 el.onpointerup({pointerId:9});
 assert.equal(g.active,chosen);assert.equal(p.railPress,null);
 assert.match(events[0],/^ssn\|\d+\|down\|\d+$/);
 assert.match(events[1],/^ssn\|\d+\|up\|\d+$/);
 win.draw(g.rows);
 const dragRow=g.rows.find(r=>!r.plus&&g.items[r.i]!==g.active);
 const dragEl=doc.body.children[g.rows.indexOf(dragRow)],dragged=g.items[dragRow.i];
 point=at(dragRow);
 dragEl.onpointerdown({button:0,pointerId:10,preventDefault(){}});
 point={x:400,y:600};
 dragEl.onpointerup({pointerId:10});
 assert.notEqual(dragged.g,g);
 console.log('OK rendered rail titles, plus, page messages, click and drag split');
}
async function checkLegacy(){
 const legacy={options:{dwell:240},groups:[{paths:['Legacy.md','Second.md'],active:'Legacy.md',edge:null,
   bounds:{x:120,y:100,width:757,height:684}}]};
 const vault=app.vault;
 vault.configDir='.obsidian';
 for(const dimensions of ['758x685','900x700']){
   base.Sticky.leafsList.clear();
   let reads=0;
   vault.adapter={async exists(path){assert.equal(path,'.obsidian/plugins/sticky-stacks/data.json');return true},
     async read(){reads++;return JSON.stringify(legacy)}};
   const migrated=app.plugins.plugins['sticky-note-stacks']=new base.PluginClass();
   migrated.data={dimensions,sizeOption:'Remember last',taskbarVisibility:false,defaultOpacity:0.65,pinOption:'Never'};
   migrated.addServices();await migrated.addSettings();
   service=migrated.settingsService;p=migrated.stacks;
   assert.equal(reads,1);
   assert.deepEqual([p.saved[0].bounds.width,p.saved[0].bounds.height],[320,420]);
   assert.equal(service.settings.dimensions,dimensions==='758x685'?'320x420':dimensions);
   assert.equal(service.settings.taskbarVisibility,false);
   assert.equal(service.settings.defaultOpacity,0.65);
   assert.equal(service.settings.pinOption,'Never');
   assert.equal(p.opts.dwell,240);
   const n=add('Legacy',120);
   assert.deepEqual([n.w.b.width,n.w.b.height],[320,420]);
   await p.persist();
   assert.equal(migrated.data.dimensions,service.settings.dimensions);
   assert.equal(migrated.data.taskbarVisibility,false);
   migrated.onunload();
 }
 delete vault.adapter;
 base.Sticky.leafsList.clear();
 const plain=new base.PluginClass();plain.addServices();await plain.addSettings();
 assert.ok(plain.stacks.ready);assert.equal(plain.stacks.saved.length,0);
 plain.onunload();
 console.log('OK legacy size migration, settings preservation and absent vault adapter');
}
(async()=>{
 original.addServices();await original.addSettings();
 service=original.settingsService;p=original.stacks;
 const old=service.updateWorkspaceNotes;
 let a=add('Alpha',150),b=add('Bravo',750),c=add('Charlie',1250);
 assert.equal(p.groups.size,3);assert.equal(service.settings.workspaceNotes.length,3);
 move(a,null,{x:175,y:120},{x:810,y:125});
 assert.equal(p.groups.size,2);assert.equal(a.g,b.g);assert.equal(a.w.b.x,750);assert.equal(b.w.visible,false);
 assert.equal(a.g.active,a);
 p.cycle(a.g,1);assert.equal(b.w.visible,true);assert.equal(a.w.visible,false);
 const size={width:b.w.b.width,height:b.w.b.height};
 for(let i=0;i<8;i++)move(b,null,{x:b.w.b.x+20,y:b.w.b.y+20},{x:b.w.b.x+30,y:b.w.b.y+25});
 assert.deepEqual({width:b.w.b.width,height:b.w.b.height},size);
 console.log('OK merge, cycle and repeated native bounds movement');
 // Tear one note from a stack, then combine all groups.
 p.railDown(b.g,b.g.items.indexOf(a),{x:b.w.b.x+b.w.b.width-20,y:b.w.b.y+45});p.railUp(b.g,{x:400,y:500});
 assert.equal(p.groups.size,3);assert.ok(a.w.visible&&b.w.visible);
 p.stackAll(c.g);assert.equal(c.g.items.length,3);assert.equal(c.g.active,c);
 a.raw.focusStickyWindow();assert.equal(c.g.active,a);assert.ok(!c.w.visible);
 checkRailPage(c.g);
 p.stackAll(c.g);a.raw.focusStickyWindow();
 console.log('OK split, stack all and original focus');
 move(a,null,{x:a.w.b.x+30,y:a.w.b.y+20},{x:1915,y:125});
 assert.equal(a.g.edge,'right');
 point={x:700,y:500};a.g.last=0;p.tick();await sleep(300);
 assert.ok(a.g.hidden&&!a.w.visible);assert.ok(a.g.sensor);
 const g=a.g,first=g.items[0];
 point={x:g.sensor.x+40,y:g.sensor.y+10};p.tick();
 g.since=Date.now()-1000;p.tick();assert.ok(g.motion,'opening animation started');await sleep(40);assert.ok(g.motion,'opening animation remains in progress');await sleep(260);assert.ok(!g.motion,'opening animation completed');
 assert.ok(!g.hidden&&first.w.visible);assert.equal(g.active,first);
 // Reverse an unfinished fold from its current position.
 p.fold(g);await sleep(55);
 assert.ok(g.motion&&g.hidden,'fold is still in progress');
 const halfway=g.active.w.getBounds(),oldMotion=g.motion;
 const hoverRow=g.rows.find(r=>!r.plus&&g.items[r.i]===g.active);
 point={x:g.sensor.x+hoverRow.rect.x+5,y:g.sensor.y+hoverRow.rect.y+5};
 p.tick();g.since=Date.now()-p.opts.dwell-1;p.tick();
 const reversed=g.active.w.getBounds();
 assert.notEqual(g.motion,oldMotion);
 assert.ok(Math.abs(reversed.x-halfway.x)<=8&&Math.abs(reversed.y-halfway.y)<=8,
   'reversal starts at the current bounds without jumping to an endpoint');
 await sleep(300);
 assert.ok(!g.motion&&!g.hidden&&g.active.w.visible);
 assert.deepEqual(g.active.w.getBounds(),g.b,'old fold timer cannot hide or move reopened window');
 // Cancel a header drag and verify the original bounds are restored.
 const origin={...g.b},el=g.active.header;
 point={x:origin.x+20,y:origin.y+20};
 p.begin({button:0,currentTarget:el,pointerId:3,preventDefault(){}},g.active);
 point={x:point.x-100,y:point.y+40};
 el.dispatchEvent(Object.assign(new Event('pointermove'),{pointerId:3}));
 assert.notDeepEqual(g.active.w.getBounds(),origin);
 p.cancelDrag();assert.deepEqual(g.active.w.getBounds(),origin);
 for(const n of g.items)for(const b of n.w.history){assert.equal(b.width,360);assert.equal(b.height,320);}
 console.log('OK edge animation, hover selection and canceled drag restoration');
 for(const dir of ['top','bottom','left','right']){p.dock(g,dir);assert.equal(g.edge,dir);}
 p.dock(g,null);assert.equal(g.edge,null);
 p.place(g,{x:-1540,y:100,width:360,height:320});p.dock(g,'left');assert.equal(g.b.x,-1600);
 const bounds=g.active.w.getBounds();await p.persist();await service.updateWorkspaceNotes(base.Sticky.leafsList);
 const stored=service.settings.workspaceNotes.find(n=>n.filePath===g.active.path);
 assert.deepEqual(stored.bounds,bounds);
 const savedData=structuredClone(original.data),savedPaths=g.items.map(n=>n.path);
 p.rescue();assert.ok(a.w.visible||b.w.visible||c.w.visible);assert.equal(g.edge,null);
 console.log('OK docking, secondary display, original workspace settings and rescue');
 base.Sticky.leafsList.clear();
 const restored=app.plugins.plugins['sticky-note-stacks']=new base.PluginClass();
 restored.data=savedData;restored.addServices();await restored.addSettings();
 service=restored.settingsService;p=restored.stacks;
 c=add('Charlie',-1470);b=add('Bravo',-1460);a=add('Alpha',-1460);
 assert.deepEqual(a.g.items.map(n=>n.path),savedPaths);assert.equal(a.g.edge,'left');assert.equal(p.groups.size,1);
 p.close(a);assert.equal(b.g.items.length,2);p.splitAll(b.g);assert.ok(b.w.visible&&c.w.visible);
 p.dock(b.g,'left');p.dock(c.g,'left');p.fold(b.g);p.fold(c.g);await sleep(300);
 assert.notEqual(b.g.sensor.y,c.g.sensor.y);
 p.rescue();await sleep(300);assert.ok(b.w.visible&&c.w.visible&&!b.g.edge&&!c.g.edge);
 await checkBlankFiles(p,b.g);
 await checkStackNoteLifecycle(restored);
 restored.onunload();original.onunload();
 console.log('OK reverse-order restore, close, split, strip collision and rescue');
 // Legacy plugin data is deliberately not migrated in the public version.
})().catch(e=>{console.error(e);process.exitCode=1;});




