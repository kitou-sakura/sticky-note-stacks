
// 2026-12-27 | Integrated paper tabs, layout and edge docking. AGPL-3.0.
// Original Simple Sticky Notes 1.0.7 by rephila is above.
;(()=>{
'use strict';
const {Setting, Menu, Notice, setIcon, setTooltip}=require('obsidian');
const remoteApi = require('@electron/remote');
const {screen, BrowserWindow, getCurrentWindow} = remoteApi;
const defaults={auto:true,snap:16,dwell:110,delay:450,duration:220,bottom:true,paper:true};
const limit = (n,l,h) => Math.max(l,Math.min(n,h));
const live = n => n && n.w && !n.w.isDestroyed();
const title = n => n.raw.activeFile?.basename || n.path.split('/').pop().replace(/\.md$/i,'');
const color = n => /^#[0-9a-f]{6}$/i.test(n.raw.color?.lightColor) ? n.raw.color.lightColor : '#e5dfcb';
function inside(p,b,pad=0) {
  return p.x>=b.x-pad && p.y>=b.y-pad && p.x<b.x+b.width+pad && p.y<b.y+b.height+pad;
}
function fit(b,a,edge) {
  const width=Math.min(b.width,a.width), height=Math.min(b.height,a.height);
  const right=a.x+a.width-width, bottom=a.y+a.height-height;
  return {x:edge==='left'?a.x:edge==='right'?right:limit(b.x,a.x,right),
          y:edge==='top'?a.y:edge==='bottom'?bottom:limit(b.y,a.y,bottom),width,height};
}
function edgeFor(b,a,r,bottom) {
  const v=[['left',b.x-a.x],['right',a.x+a.width-b.width-b.x],['top',b.y-a.y]];
  if(bottom) v.push(['bottom',a.y+a.height-b.height-b.y]);
  return v.find(x=>x[1]<=0&&(x[0]==='left'||x[0]==='right'))?.[0] ||
    v.filter(x=>x[1]<=r).sort((x,y)=>x[1]-y[1])[0]?.[0] || null;
}
function area(b) {return screen.getDisplayMatching(b).workArea;}

// The isolated page only receives plain display strings. No node, URLs or vault access.
function paperPage(){
  return '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'"><style>'+
  '*{box-sizing:border-box}body{margin:0;user-select:none;overflow:hidden;background:transparent;font:12px "Microsoft YaHei UI",sans-serif}'+
  'div{position:absolute;display:flex;align-items:center;padding:0 5px 0 3px;white-space:nowrap;overflow:hidden;cursor:pointer;touch-action:none;line-height:1;box-shadow:inset 0 1px #ffffff55,inset 0 -1px #39322415}'+
  '.left{clip-path:polygon(0 0,100% 0,100% 52%,calc(100% - 6px) 100%,0 100%)}'+
  '.right{clip-path:polygon(0 0,100% 0,100% 100%,6px 100%,0 52%);padding:0 3px 0 7px}'+
  '.top{clip-path:polygon(0 0,100% 0,100% 64%,calc(100% - 7px) 100%,0 100%)}'+
  '.bottom{clip-path:polygon(0 0,calc(100% - 7px) 0,100% 36%,100% 100%,0 100%)}'+
  'div:hover{filter:brightness(1.05);color:#141414!important}div:active{filter:brightness(.94)}'+
  'div.plus{clip-path:none;padding:0;box-shadow:none;font-size:0}'+
  '.plus:before,.plus:after{content:"";position:absolute;pointer-events:none}'+
  '.plus:before{inset:2px;border-radius:6px;border:1px solid #fffffff2;background:#253139cc;box-shadow:0 1px 2px #0004;transition:background .12s}'+
  '.plus:after{inset:6px;background:linear-gradient(white,white) center/12px 2px no-repeat,linear-gradient(white,white) center/2px 12px no-repeat}'+
  '.plus:hover:before{background:#425866}.plus:active:before{background:#152128}'+
  '</style><body><script>('+railClient.toString()+')()</script>';
}
function railClient(){
  let seq=0,pressed=null,pending=null;
  function send(type,i){document.title=['ssn',++seq,type,i].join('|');}
  function release(e,type,i){
    if(e.pointerId!==pressed)return;
    pressed=null;send(type,i);
    if(pending){const rows=pending;pending=null;window.draw(rows);}
  }
  window.draw=rows=>{
    if(pressed!==null){pending=rows;return;}
    document.body.replaceChildren();
    for(const r of rows){
      const el=document.createElement('div');
      el.className=r.edge+(r.plus?' plus':'');
      el.title=r.name;
      el.textContent=r.plus?'+':r.name;
      const {x,y,width,height}=r.rect;
      Object.assign(el.style,{left:x+'px',top:y+'px',width:width+'px',height:height+'px'});
      if(!r.plus){el.style.background=r.bg;el.style.color=r.ink;}
      el.onpointerdown=e=>{
        if(e.button!==0||pressed!==null)return;
        e.preventDefault();pressed=e.pointerId;el.setPointerCapture(pressed);send('down',r.i);
      };
      el.onpointerup=e=>release(e,'up',r.i);
      el.onlostpointercapture=el.onpointercancel=e=>release(e,'cancel',r.i);
      el.oncontextmenu=e=>{e.preventDefault();if(!r.plus)send('split',r.i);};
      document.body.appendChild(el);
    }
  };
  window.addEventListener('wheel',e=>{if(pressed===null)send('wheel',(e.deltaY||e.deltaX)>0?1:-1);});
}
const palette=['#b9eeee','#b2f499','#c7d3fb','#ffdaa8','#f3e8cf','#e8ee98','#bcdf64','#ffaacb','#ffe78e'];
function paint(n,index){
  const c=color(n);
  const bg=/^#f{6}$/i.test(c)?palette[index%palette.length]:c;
  const [r,g,b]=bg.slice(1).match(/../g).map(v=>parseInt(v,16));
  return {bg,ink:r*.299+g*.587+b*.114<142?'#fff':'#27302ac9'};
}
const sideEdge=e=>e==='left'||e==='right';
const overlap=(r,t)=>r.x<t.x+t.width+2&&r.x+r.width+2>t.x&&r.y<t.y+t.height+2&&r.y+r.height+2>t.y;
function railLayout(g,area,others){
  const b=g.b,edge=g.edge||(b.x+b.width+66<=area.x+area.width?'left':'right');
  const side=sideEdge(edge),length=side?area.height:area.width,step=side?32:68;
  const count=Math.min(g.items.length,Math.max(1,Math.floor(length/step)-1));
  const start=g.offset=limit(g.offset||0,0,g.items.length-count);
  const size=count*step+25;
  const width=side?66:size,height=side?size:32;
  const pos=side?b.y+25:b.x+18;
  const low=side?area.y:area.x,high=low+length-size;
  const sensor={x:side?(edge==='left'?area.x:area.x+area.width-width):limit(pos,low,high),
    y:side?limit(pos,low,high):(edge==='top'?area.y:area.y+area.height-height),width,height};
  if(g.edge){
    const occupied=others.filter(t=>t!==g&&t.edge===edge&&t.anchor).map(t=>t.anchor);
    const key=side?'y':'x',span=side?'height':'width';
    const options=[sensor[key],low,high,...occupied.flatMap(t=>[t[key]+t[span]+5,t[key]-size-5])]
      .filter(x=>x>=low&&x<=high).sort((a,b)=>Math.abs(a-pos)-Math.abs(b-pos));
    for(const x of options){
      const trial={...sensor,[key]:x};
      if(!occupied.some(t=>overlap(trial,t))){sensor[key]=x;break;}
    }
  }
  const rows=[];
  for(let k=0;k<=count;k++){
    const i=k+start,plus=k===count,n=plus?null:g.items[i],active=n===g.active&&!g.hidden;
    const w=plus?24:side?(active?66:52):62, h=plus?24:side?25:(active?32:25);
    const rect={x:side?(edge==='left'?0:width-w):k*step,y:side?k*step:(edge==='top'?0:height-h),width:w,height:h};
    rows.push({i:plus?g.items.length:i,plus,edge,rect,name:plus?ssnText('新建空白随记','New quick note'):title(n),...(plus?{}:paint(n,i))});
  }
  return {sensor,rows,edge,count};
}
function make(doc,parent,tag,cls,tip) {
  const el=doc.createElement(tag);el.className=cls;
  if(tip){el.title=tip;el.setAttribute('aria-label',tip);}
  parent.appendChild(el);return el;
}
function icon(doc,parent,id,tip,run){
  const el=make(doc,parent,'button','sst-icon',tip);el.type='button';setIcon(el,id);
  el.onclick=e=>{e.preventDefault();e.stopPropagation();run(e);};return el;
}
function listen(n,obj,key,fn,capture=false) {
  if(obj.addEventListener){
    obj.addEventListener(key,fn,capture);n.off.push(()=>obj.removeEventListener(key,fn,capture));
  }else{
    obj.on(key,fn);n.off.push(()=>{if(live(n))obj.removeListener(key,fn);});
  }
}
// Per-main-window tray controller. Owns no secondary windows and no global shortcuts.
const traySlot=Symbol.for('sticky-note-stacks.main-window-tray');
class MainWindowTray {
  constructor(owner,workspace,vault,view,doc,remote,platform=process.platform){
    Object.assign(this,{owner,workspace,vault,view,doc,remote,platform});
    this.off=[];this.active=false;this.hidden=false;
  }
  valid(){
    try{return this.platform==='win32' && this.owner && !this.owner.isDestroyed()
      && this.workspace.rootSplit?.containerEl?.ownerDocument===this.doc
      && !this.doc.documentElement?.getAttribute('note-id');}catch{return false;}
  }
  listen(obj,event,fn){
    obj.on(event,fn);this.off.push(()=>obj.removeListener(event,fn));
  }
  enable(){
    if(this.active)return true;
    if(!this.valid()||this.view[traySlot])return false;
    const {app,Tray,Menu,nativeImage}=this.remote;
    if(!app?.on||!app?.removeListener||!Tray||!Menu?.buildFromTemplate||!nativeImage?.createFromDataURL)return false;
    if (['hide','show','showInactive','focus','isVisible','close','on','removeListener'].some(k=>typeof this.owner[k]!=='function'))return false;
    try{
      const img=nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAJ0lEQVR4nGNgGDTg3bHY/6TgUQNGDaDYAAzNpBiAVTOxBuDUPKAAAKtcprDjM8E7AAAAAElFTkSuQmCC');
      if(img.isEmpty())return false;
      this.tray=new Tray(img);
      this.tray.setToolTip(this.vault.getName()+' — Sticky Note Stacks');
      this.tray.setContextMenu(Menu.buildFromTemplate([
        {label:ssnText('恢复此仓库主窗口','Show this vault'),click:()=>this.restore(true)},
        {label:ssnText('真正关闭此仓库','Close this vault'),click:()=>{this.disable();if(this.valid())this.owner.close();}}
      ]));
      this.listen(this.tray,'click',()=>this.restore(true));
      const exit=()=>this.disable();
      this.listen(app,'before-quit',exit);this.listen(app,'will-quit',exit);
      this.listen(this.owner,'query-session-end',exit);this.listen(this.owner,'session-end',exit);
      this.listen(this.owner,'closed',()=>this.disable(false));
      this.view[traySlot]=this;this.active=true;
      return true;
    }catch(err){this.disable();console.warn('Sticky tray unavailable',err);return false;}
  }
  startWhenReady(wanted,failed){
    if(!wanted())return;
    if(this.enable())return;
    if(this.platform!=='win32'||this.doc.documentElement?.getAttribute('note-id'))return;
    if(!this.owner){console.warn('Sticky tray unavailable: main window not obtained');failed();return;}
    this.startupPending=true;
    const cancel=()=>this.cancelStartup();
    const app=this.remote.app;
    this.startupOff=[];
    for(const [obj,event] of [[app,'before-quit'],[app,'will-quit'],[this.owner,'close'],[this.owner,'query-session-end'],[this.owner,'session-end'],[this.owner,'closed']]){
      if(!obj?.on||!obj?.removeListener)continue;obj.on(event,cancel);this.startupOff.push(()=>obj.removeListener(event,cancel));
    }
    this.workspace.onLayoutReady(()=>{
      if(!this.startupPending)return;this.cancelStartup();
      if(wanted()&&!this.enable()){console.warn('Sticky tray unavailable: layout or native prerequisite not met');failed();}
      this.onStartupStatus?.();
    });
  }
  cancelStartup(){
    this.startupPending=false;for(const off of this.startupOff?.splice(0)||[]){try{off();}catch{}}
  }
  restore(focus=false){
    if(!this.valid())return;
    try{if(focus){this.owner.show();this.owner.focus();}
      else if(this.hidden)this.owner.showInactive();
      this.hidden=false;}catch(err){console.warn('Sticky tray restore',err);}
  }
  disable(restore=true){
    this.cancelStartup();
    this.active=false;
    if(restore)this.restore();
    for(const off of this.off.splice(0)){try{off();}catch{}}
    try{this.tray?.destroy();}catch{}
    this.tray=null;this.hidden=false;
    if(this.view[traySlot]===this)delete this.view[traySlot];
  }
  intercept(event,renderer){
    if(!this.active||!this.valid()||!this.tray||this.tray.isDestroyed?.()||!event?.preventDefault)return false;
    if(renderer && (!event.cancelable||!event.stopImmediatePropagation))return false;
    try{
      this.owner.hide();this.hidden=true;
      if(this.owner.isVisible())throw Error('Main window did not hide');
      event.preventDefault();
      if(renderer){event.returnValue=false;event.stopImmediatePropagation();}
      return true;
    }catch(err){this.disable();console.warn('Sticky tray close declined',err);return false;}
  }
}

class StickyStacks {
  constructor(base){
    this.base=base;this.app=base.app;this.map=h.leafsList;
    this.notes=new Map();this.groups=new Set();this.dead=false;
    this.saved=[];this.opts={...defaults};this.serial=Promise.resolve();
  }
  async onload(){
    const service=this.base.settingsService;
    // Migrate once, leaving an explicit later opt-in to workspace restore intact.
    if(!service.settings.manualStartupV1){
      await service.updateSettings({manualStartupV1:true,saveWorkspace:false});
    }
    if(this.dead)return;
    const data=service.settings.stickyStacks;
    Object.assign(this.opts,data?.options);
    this.saved=(Array.isArray(data?.groups)?data.groups:[]).filter(s=>Array.isArray(s.paths)&&s.paths.length);
    this.ready=true;
    this.watchExit();
    this.base.addCommand({id:'compact-sticky-windows',name:ssnText('恢复便签为紧凑尺寸','Reset notes to compact size'),callback:()=>{
      for(const g of this.groups)this.compact(g);
      if(service.settings.sizeOption==='Remember last')service.updateWindowDimensions(320,420);
    }});
    this.base.addCommand({id:'stack-all',name:ssnText('堆叠全部便签','Stack all notes'),callback:()=>this.stackAll()});
    this.base.addCommand({id:'show-all',name:ssnText('展开所有便签并取消贴边','Show and undock all notes'),callback:()=>this.rescue()});
    this.base.addCommand({id:'split-all',name:ssnText('拆开所有便签并取消贴边','Separate and undock all notes'),callback:()=>{this.rescue();for(const g of [...this.groups])this.splitAll(g);}});
    this.base.registerEvent(this.app.vault.on('rename',(file,old)=>{
      const replace=p=>p===old||p.startsWith(old+'/')?file.path+p.slice(old.length):p;
      for(const s of this.saved){s.paths=s.paths.map(replace);s.active=replace(s.active||'');}
      for(const n of this.notes.values()){
        const path=replace(n.path);
        if(path!==n.path){n.path=path;n.raw.refreshNoteTitle();}
      }
      this.refresh();this.saveSoon();
    }));
    this.base.registerInterval(window.setInterval(()=>this.sync(),600));
    // Native links may reuse this popout leaf. Observe actual leaf state after host events;
    // do not intercept link gestures or rely on activeFile from another window.
    const syncNavigation=()=>queueMicrotask(()=>{if(!this.dead)this.sync();});
    for(const event of ['file-open','active-leaf-change','layout-change']){
      this.base.registerEvent(this.app.workspace.on(event,syncNavigation));
    }
    this.base.registerInterval(window.setInterval(()=>this.tick(),48));
    this.onDisplay=()=>{for(const g of this.groups){
      const hidden=g.hidden;this.show(g);this.place(g,fit(g.b,area(g.b),g.edge));
      if(hidden)this.fold(g);
    }};
    for(const k of ['display-removed','display-metrics-changed'])screen.on(k,this.onDisplay);
    this.sync();
  }
  watchExit(){
    const ws=this.app.workspace;
    try{this.owner=getCurrentWindow?.();}catch{}
    // A close request is cancellable. Remove only the disposable rails
    // here, leaving editors intact until shutdown is confirmed.
    this.prepareClose=()=>{
      this.tray?.cancelStartup();
      if(this.dead||this.closing)return;
      this.closing=true;
      for(const g of this.groups){
        try{this.destroyChip(g);}catch(err){console.warn('Sticky tabs cleanup',err);}
      }
      this.cancelClose=window.setTimeout(()=>{
        if(this.dead)return;
        this.closing=false;this.refresh();
      },1500);
    };
    this.finishClose=()=>{this.shutdown();};
    this.tray=new MainWindowTray(this.owner,ws,this.app.vault,window,document,remoteApi);
    this.tray.startWhenReady(()=>!this.dead&&!this.closing&&!this.base?.quitting&&this.base?.settingsService?.settings?.closeMainToTray===true,()=>{
      new Notice(ssnText('托盘暂不可用，仍按正常方式关闭','Tray unavailable; normal closing remains enabled'));
    });
    this.handleOwnerClose=e=>{if(!this.tray.intercept(e,false))this.prepareClose();};
    this.handleBeforeUnload=e=>{if(!this.tray.intercept(e,true))this.prepareClose();};
    this.owner?.on?.('close',this.handleOwnerClose);
    window.addEventListener?.('beforeunload',this.handleBeforeUnload,true);
    window.addEventListener?.('pagehide',this.finishClose,true);
    window.addEventListener?.('unload',this.finishClose,true);
    this.base.registerEvent(ws.on('quit',tasks=>{
      const saving=this.shutdown();
      if(saving)tasks?.addPromise?.(saving);
    }));
  }
  shutdown(){
    if(this.dead)return this.serial;
    this.base.quitting=true;
    this.base.navLayoutOwned=new Map();
    for(const raw of this.map?.values()||[]){
      const actual=raw.nav?.valid(raw.leaf?.view?.file)?raw.leaf.view.file.path:null,anchor=raw.activeFile?.path;
      if(raw.leaf?.id&&actual&&actual!==anchor)this.base.navLayoutOwned.set(raw.leaf.id,actual);
    }
    this.base.stopped=true;
    this.onunload(true);
    return this.serial;
  }
  release(quitting){
    for(const g of this.groups){
      try{this.destroyChip(g);}catch(err){console.warn('Sticky tabs cleanup',err);}
    }
    const notes=[...this.notes.values()];
    this.notes.clear();
    for(const n of notes){
      try{
        window.clearTimeout(n.raw.boundsSaveTimer);
        this.cleanup(n);
        if(!live(n))continue;
        if(quitting){
          if(n.doc===document||n.w===this.owner||(this.owner?.id!=null&&n.w.id===this.owner.id))continue;
          // Allow the editor to save. Never force-destroy an Obsidian window.
          if(n.doc.querySelectorAll?.('.workspace-leaf').length>1)n.raw.leaf.detach();
          else n.w.close();
        }else if(n.g.active!==n||n.g.hidden)n.w.showInactive();
      }catch(err){console.warn('Sticky editor cleanup',err);}
    }
    this.groups.clear();this.base=this.svc=this.map=null;
  }
  onunload(quitting=false){
    if(this.dead)return;
    this.tray?.disable();
    this.dead=true;window.clearTimeout(this.pending);window.clearTimeout(this.timer);
    window.clearTimeout(this.cancelClose);
    if(this.prepareClose){
      window.removeEventListener?.('beforeunload',this.handleBeforeUnload,true);
      window.removeEventListener?.('pagehide',this.finishClose,true);
      window.removeEventListener?.('unload',this.finishClose,true);
      try{this.owner?.removeListener?.('close',this.handleOwnerClose);}catch{}
    }
    // Each editor already saved its id and path when attached. During quit
    // the host may have removed some leaves, so keep the last complete list.
    if(this.ready)this.persist();
    if(this.onDisplay)for(const k of ['display-removed','display-metrics-changed'])screen.removeListener(k,this.onDisplay);
    this.cancelDrag();this.release(quitting);
  }
  sync(){
    if(!this.ready||this.dead||!this.map)return;
    for(const [raw,n] of this.notes){
      if(!live(n)||this.map.get(raw.title)!==raw){this.remove(n);continue;}
      raw.syncNavigation?.();
      if(n.header!==raw.view?.containerEl?.querySelector('.view-header')||!n.tools?.isConnected)this.mount(n);
      if(n.back)n.back.hidden=!raw.canGoBack?.();
      if(n.tint!==color(n)){n.tint=color(n);this.render(n.g);}
      if(n.g.active===n&&n.g.chip&&!n.g.motion&&!this.drag&&!this.railPress&&n.g.pinned!==(!!n.g.edge||n.w.isAlwaysOnTop()))this.syncRail(n.g);
    }
    for(const raw of this.map.values()){
      if(this.notes.has(raw)||!raw.activeFile?.path||!raw.mainWindow||raw.mainWindow.isDestroyed())continue;
      if(!raw.document?.documentElement?.getAttribute('note-id')||raw.document===document)continue;
      this.add(raw);
    }
  }
  add(raw){
    const n={raw,w:raw.mainWindow,doc:raw.document,path:raw.activeFile.path,off:[],ui:[],tint:color({raw})};
    this.notes.set(raw,n);
    const s=this.saved.find(s=>s.paths.includes(n.path));
    let g=s && [...this.groups].find(t=>t.saved===s);
    if(!g){
      const edge=s?.edge || null,b=s?.bounds || n.w.getBounds();
      g={items:[],active:n,saved:s,edge,b:fit(b,area(b),edge),hidden:false,hold:false,last:Date.now(),rank:Date.now()};
      this.groups.add(g);
    }
    n.g=g;g.items.push(n);
    if(s)g.items.sort((a,b)=>s.paths.indexOf(a.path)-s.paths.indexOf(b.path));
    this.mount(n);
    listen(n,n.w,'closed',()=>{if(this.notes.has(raw))this.remove(n);});
    listen(n,n.w,'focus',()=>{
      if(!this.notes.has(raw)||n.g.active!==n||n.g.hidden)return;
      n.g.rank=Date.now();n.g.last=Date.now();
    });
    listen(n,n.w,'show',()=>{
      if(this.notes.has(raw)&&(n.g.active!==n||n.g.hidden)&&n.w.isVisible())this.select(n,false);
    });

    // The original plugin saves window dimensions on resize. Windows can also
    // emit resize during a move, including at fractional scaling. Only genuine
    // user resizes should change the remembered editor size.
    const get=n.raw.getWindowBounds,save=n.raw.saveDimensions;
    n.raw.getWindowBounds=()=>({...n.g.b});
    n.raw.saveDimensions=()=>{if(n.resizing&&!n.g.motion&&this.drag?.source!==n)save.call(raw);};
    n.off.push(()=>{raw.getWindowBounds=get;raw.saveDimensions=save;});
    listen(n,n.w,'will-resize',()=>{n.resizing=true;});
    listen(n,n.w,'resized',()=>{
      if(!n.resizing)return;
      moved();n.resizing=false;
      if(n.g.edge)this.place(n.g,fit(n.g.b,area(n.g.b),n.g.edge));
    });
    const moved=()=>{
      const g=n.g;
      if(g.motion||g.hidden||g.active!==n||!this.notes.has(raw)||this.drag?.source===n||!live(n)||n.w.isMaximized()||n.w.isMinimized())return;
      if(!n.resizing&&!n.manual)return;
      const b=n.w.getBounds();
      if(!n.resizing){b.width=g.b.width;b.height=g.b.height;}
      g.b=b;g.last=Date.now();
      if(g.saved){g.saved.bounds={...b};this.saveSoon();}
      this.syncRail(g);
    };
    listen(n,n.w,'move',moved);listen(n,n.w,'resize',moved);
    listen(n,n.w,'will-move',()=>{if(!this.drag)n.manual=true;});
    listen(n,n.w,'moved',()=>{
      if(!n.manual)return;
      moved();n.manual=false;
      if(!this.drag&&n.g.active===n&&live(n)&&!n.w.isMaximized())this.snap(n.g);
    });
    listen(n,n.w,'minimize',()=>n.g.chip?.hide());
    listen(n,n.w,'restore',()=>this.syncRail(n.g));
    listen(n,n.doc,'keydown',e=>{
      n.g.last=Date.now();
      if(e.key==='Tab'&&e.ctrlKey&&n.g.items.length>1){
        e.preventDefault();e.stopPropagation();this.cycle(n.g,e.shiftKey?-1:1);
      }
      if(e.key==='Escape'&&this.drag)this.cancelDrag();
    },true);
    listen(n,n.doc,'pointerdown',()=>{
      this.pressed=n;
      if(n.g.active===n&&n.g.hidden&&n.g.motion)this.select(n,false,true);
    },true);
    for(const key of ['pointerup','pointercancel','blur'])listen(n,n.doc.defaultView,key,()=>{if(this.pressed===n)this.pressed=null;},true);
    listen(n,n.doc,'compositionstart',()=>n.composing=true,true);
    listen(n,n.doc,'compositionend',()=>{n.composing=false;n.g.last=Date.now();},true);
    if(g.active===n||s?.active===n.path)this.select(n,false);
    else {n.w.hide();this.render(g);}
  }
  cleanup(n){
    n.doc.documentElement.classList.remove('sst-paper');
    for(const fn of n.off.splice(0))try{fn();}catch{}
    this.unmount(n);
    if(this.pressed===n)this.pressed=null;
  }
  remove(n){
    if(this.drag?.source===n)this.cancelDrag();
    this.notes.delete(n.raw);this.cleanup(n);
    const g=n.g,idx=g.items.indexOf(n);if(idx<0)return;
    g.items.splice(idx,1);
    if(!g.items.length){this.destroyChip(g);this.groups.delete(g);return;}
    if(g.active===n)this.select(g.items[Math.min(idx,g.items.length-1)],false);
    else this.render(g);
    // Retain the association for files reopened by the original workspace.
  }

  compact(g){
    this.show(g);this.place(g,fit({...g.b,width:320,height:420},area(g.b),g.edge));this.remember(g);
  }
  place(g,b){
    this.stopMotion(g);
    g.b={...b};
    if(g.saved&&!this.dead&&JSON.stringify(g.saved.bounds)!==JSON.stringify(b)){
      g.saved.bounds={...b};this.saveSoon();
    }
    if(live(g.active))g.active.w.setBounds({...g.b},false);
    this.syncRail(g);
  }
  select(n,focus=true,slide=false){
    if(!live(n))return;
    const g=n.g,prev=g.active,wasHidden=g.hidden;
    // When the user changes tabs mid-slide, hand the current frame to
    // the incoming editor. Never reset the visible window to full size.
    const moving=g.edge&&g.motion&&g.motion.n===prev&&g.items.includes(prev)&&live(prev);
    if(!moving)this.stopMotion(g);
    g.active=n;g.rank=g.last=g.since=Date.now();g.hidden=false;g.hover=null;
    if(n.w.isMinimized())n.w.restore();
    const idx=g.items.indexOf(n);
    if(g.count && (idx<g.offset||idx>=g.offset+g.count))g.offset=Math.max(0,idx-g.count+1);
    if(moving){
      if(prev!==n||wasHidden)this.animate(g,true);
    }else if(slide&&wasHidden&&g.edge)this.animate(g,true);
    else{
      this.place(g,g.b);
      if(!n.w.isVisible())n.w.showInactive();
    }
    if(slide||moving)n.w.moveTop();
    if(!moving&&prev!==n&&live(prev))prev.w.hide();
    if(focus)n.raw.focusStickyWindow();
    if(g.saved && (focus||slide)){g.saved.active=n.path;this.saveSoon();}
    this.render(g);
  }
  cycle(g,step){this.select(g.items[(g.items.indexOf(g.active)+step+g.items.length)%g.items.length]);}
  remember(...groups){
    const paths=new Set(groups.flatMap(g=>g.items.map(n=>n.path)));
    for(const s of this.saved){
      s.paths=s.paths.filter(p=>!paths.has(p));
      if(!s.paths.includes(s.active))s.active=s.paths[0];
    }
    this.saved=this.saved.filter(s=>s.paths.length>1||(s.paths.length&&s.edge));
    for(const g of groups){
      g.saved=null;
      if(g.items.length && (g.items.length>1 || g.edge)){
        g.saved={paths:g.items.map(n=>n.path),active:g.active.path,edge:g.edge,bounds:{...g.b}};
        this.saved.push(g.saved);
      }
    }
    this.saveSoon();
  }
  saveSoon(){window.clearTimeout(this.timer);this.timer=window.setTimeout(()=>this.persist(),180);}
  persist(){
    const data=JSON.parse(JSON.stringify({options:this.opts,groups:this.saved}));
    this.serial=this.base.settingsService.updateSettings({stickyStacks:data}).catch(err=>console.error('Sticky Stacks',err));
    return this.serial;
  }

  transfer(source,target,only=null,index=target.items.length){
    if(source===target)return;
    this.stopMotion(source);this.stopMotion(target);
    const moved=only?[only]:[...source.items], active=only||source.active;
    const idx=source.items.indexOf(active);
    source.items=source.items.filter(n=>!moved.includes(n));
    if(!source.items.length){
      this.destroyChip(source);this.groups.delete(source);
    }else if(moved.includes(source.active)){
      source.active=source.items[Math.min(idx,source.items.length-1)];
      this.select(source.active,false);
    }else this.render(source);
    for(const n of moved)n.g=target;
    target.items.splice(index,0,...moved);
    this.select(active);this.remember(source,target);
  }
  split(n,point=null){
    const g=n.g;if(g.items.length<2)return;
    const b={...g.b};
    if(point){b.x=point.x-Math.round(b.width/2);b.y=point.y-18;}
    else {b.x+=42;b.y+=42;}
    const a=point?screen.getDisplayNearestPoint(point).workArea:area(b);
    const next={items:[],active:n,b:fit(b,a,null),edge:null,last:Date.now()};
    this.groups.add(next);this.transfer(g,next,n,0);
    if(point)this.snap(next);
  }
  splitAll(g){
    const keep=g.active;
    let i=0;
    for(const n of [...g.items])if(n!==keep){
      this.split(n);i++;
      const a=area(g.b),w=g.b.width,h=g.b.height;
      const offset=i*38;
      this.place(n.g,{...g.b,x:a.x+((g.b.x-a.x+offset)%Math.max(1,a.width-w)),y:a.y+((g.b.y-a.y+offset)%Math.max(1,a.height-h))});
    }
  }
  stackAll(target){
    const groups=[...this.groups];
    if(!target)target=groups.sort((a,b)=>b.rank-a.rank)[0];
    if(groups.length<2){new Notice(ssnText('请先打开至少两个独立便签窗口。','Open at least two sticky note windows first.'));return;}
    const keep=target.active;
    for(const g of groups)if(g!==target)this.transfer(g,target);
    this.select(keep);
  }
  rescue(){
    for(const g of this.groups){
      this.dock(g,null);this.show(g);
      if(live(g.active)){
        if(g.active.w.isMinimized())g.active.w.restore();
        this.place(g,fit(g.b,area(g.b),null));g.active.w.showInactive();g.active.w.moveTop();
      }
    }
  }
  snap(g){
    const a=area(g.b);
    this.dock(g,this.opts.auto?edgeFor(g.b,a,this.opts.snap,this.opts.bottom):null,a);
  }
  dock(g,edge,a=area(g.b)){
    this.show(g);g.edge=edge;g.hold=false;g.failed=false;g.last=Date.now();
    this.place(g,fit(g.b,a,edge));
    this.render(g);this.remember(g);
  }

  destroyChip(g){
    const w=g.chip;g.chip=null;g.sensor=g.anchor=g.key=g.rows=null;g.since=0;g.loaded=false;g.pinned=null;
    if(this.railPress?.g===g)this.railPress=null;
    try{this.stopMotion(g);}finally{if(w&&!w.isDestroyed())w.destroy();}
  }
  railFailure(g,w,err){
    if(g.chip!==w)return;
    console.warn('Simple Sticky Notes: side tabs',err);
    g.failed=true;this.destroyChip(g);g.hidden=false;g.edge=null;
    if(live(g.active)){g.active.w.setBounds({...g.b},false);g.active.w.showInactive();}
    new Notice(ssnText('侧签窗口未能打开，已将便签留在桌面。可用 Ctrl+Tab 切换或在标题菜单中拆分。','Side tabs could not open. Use Ctrl+Tab to switch notes or separate them from the title menu.'));
  }
  makeChip(g){
    let w;
    try{
      w=g.chip=new BrowserWindow({...g.sensor,title:'Sticky paper tabs',show:false,transparent:true,frame:false,focusable:false,
        resizable:false,hasShadow:false,skipTaskbar:true,backgroundColor:'#00000000',useContentSize:true,
        webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,devTools:false,backgroundThrottling:false}});
      w.on('page-title-updated',(_e,s)=>{
        if(this.dead||w!==g.chip||!this.groups.has(g))return;
        const m=/^ssn\|\d+\|(down|up|cancel|split|wheel)\|(-?\d+)$/.exec(s);
        if(!m)return;
        const i=Number(m[2]),p=screen.getCursorScreenPoint();
        if(m[1]==='down')this.railDown(g,i,p);
        else if(m[1]==='up')this.railUp(g,p);
        else if(m[1]==='cancel')this.railPress=null;
        else if(m[1]==='split'&&g.items[i]&&!this.railPress)this.split(g.items[i]);
        else if(m[1]==='wheel'&&!this.railPress){
          if(g.items.length>g.count){g.offset+=Math.sign(i);this.syncRail(g);}
          else if(!g.hidden)this.cycle(g,Math.sign(i));
        }
      });
      const fail=err=>this.railFailure(g,w,err);
      w.on('closed',()=>{if(g.chip===w)fail('closed');});
      w.webContents.on('render-process-gone',()=>fail('renderer stopped'));
      const ready=()=>{
        if(w!==g.chip||w.isDestroyed())return;
        g.loaded=true;this.draw(g);
      };
      const url='data:text/html;charset=utf-8,'+encodeURIComponent(paperPage());
      const promise=w.loadURL(url);
      if(promise?.then)promise.then(ready).catch(fail);else ready();
    }catch(err){this.railFailure(g,g.chip,err);}
  }
  draw(g){
    const w=g.chip;
    if(!w||!g.loaded||w.isDestroyed())return;
    const rows=g.rows;
    // Clip the gaps between tabs so they do not block the desktop underneath.
    try{w.setShape?.(rows.map(r=>r.rect));}catch{}
    const ready=()=>{
      if(w===g.chip&&!w.isDestroyed()&&!g.active.w.isMinimized()&&!w.isVisible())w.showInactive();
    };
    try{
      const promise=w.webContents.executeJavaScript('window.draw('+JSON.stringify(rows)+')');
      if(promise?.then)promise.then(ready).catch(err=>this.railFailure(g,w,err));else ready();
    }catch(err){this.railFailure(g,w,err);}
  }
  moveRail(g,b){
    if(!g.anchor||!g.chip||(!g.motion&&g.chip.isDestroyed()))return;
    const r={...g.anchor};
    if(b){
      if(g.dir==='left')r.x=b.x+b.width;
      if(g.dir==='right')r.x=b.x-r.width;
      if(g.dir==='top')r.y=b.y+b.height;
      if(g.dir==='bottom')r.y=b.y-r.height;
    }
    if(!g.sensor||!['x','y','width','height'].every(k=>r[k]===g.sensor[k])){
      g.sensor=r;g.chip.setBounds(r,false);
    }
  }
  syncRail(g){
    if(this.dead||this.closing||!live(g.active)||g.failed||!this.groups.has(g))return;
    if(!g.edge&&g.items.length<2){if(g.chip)this.destroyChip(g);return;}
    const {sensor,rows,edge,count}=railLayout(g,area(g.b),[...this.groups]);
    g.anchor=sensor;g.rows=rows;g.dir=edge;g.count=count;
    const key=JSON.stringify(rows),changed=g.key!==key;g.key=key;
    if(!g.chip){g.sensor={...sensor};this.makeChip(g);}
    if(!g.chip)return;
    this.moveRail(g,g.motion?.current||(g.hidden?null:g.b));
    const pinned=!!g.edge||g.active.w.isAlwaysOnTop();
    if(g.pinned!==pinned){g.pinned=pinned;g.chip.setAlwaysOnTop(pinned,pinned?'screen-saver':'normal');}
    if(changed)this.draw(g);
    if(g.active.w.isMinimized())g.chip.hide();
    else if(g.loaded&&!g.chip.isVisible())g.chip.showInactive();
  }
  hit(g,p){
    if(!g.sensor||!inside(p,g.sensor))return null;
    return g.rows.find(r=>inside({x:p.x-g.sensor.x,y:p.y-g.sensor.y},r.rect))||null;
  }
  railDown(g,index,point){
    if(this.drag||this.railPress||index<0||index>g.items.length)return;
    this.railPress={g,n:g.items[index],start:point,at:Date.now(),moving:!!g.motion};
  }
  railUp(g,p){
    const d=this.railPress;this.railPress=null;
    if(!d||d.g!==g||!this.groups.has(g))return;
    g.last=Date.now();
    const n=d.n;
    if(!n){this.createIn(g);return;}
    if(!live(n)||n.g!==g)return;
    if(d.moving||Math.hypot(p.x-d.start.x,p.y-d.start.y)<6){this.select(n,true,g.hidden);return;}
    const to=[...this.groups].find(t=>t!==g&&(this.hit(t,p)||(!t.hidden&&inside(p,t.b))));
    if(to){this.transfer(g,to,n,this.hit(to,p)?.i??to.items.length);return;}
    if(g.sensor&&inside(p,g.sensor,9)){
      const side=sideEdge(g.dir),slot=g.offset+Math.floor((side?p.y-g.sensor.y:p.x-g.sensor.x)/(side?32:68));
      g.items.splice(g.items.indexOf(n),1);g.items.splice(limit(slot,0,g.items.length),0,n);
      this.remember(g);this.select(n);return;
    }
    if(g.items.length>1)this.split(n,p);
    else{
      this.show(g);g.b={...g.b,x:p.x-Math.round(g.b.width/2),y:p.y-16};this.snap(g);
    }
  }
  async createBlankFile(){
    const vault=this.app.vault;
    const dir=(this.base.settingsService.settings.newStickyNotePath||'').trim()
      .replace(/\\/g,'/').replace(/^\/+|\/+$/g,'');
    const prefix=(dir?dir+'/':'')+ssnText('随记','Quick note ');
    const exists=async path=>!!vault.getAbstractFileByPath?.(path)||!!(await vault.adapter?.exists?.(path));
    for(let i=1;i<=99999;i++){
      const path=prefix+i+'.md';
      if(await exists(path))continue;
      try{return await vault.create(path,'');}
      catch(err){
        // Another device or window may have created this name in the meantime.
        if(!await exists(path))throw err;
      }
    }
    throw new Error('No free sticky note name');
  }
  async createIn(g=null){
    if(this.creating)return;
    this.creating=true;this.creatingGroup=g;
    let file;
    try{
      file=await this.createBlankFile();
      if(this.dead)return;
      this.newFile=file;
      if(this.groups.has(g))await this.base.openStickyNotePopup(file,null,false,null,null,{...g.b});
      else await this.base.openStickyNotePopup(file);
      if(this.dead)return;
      this.sync();
      const n=[...this.notes.values()].find(n=>n.path===file.path);
      if(!n)throw new Error('Missing sticky window');
      if(this.groups.has(g)&&n.g!==g)this.transfer(n.g,g,n);
      if(n.raw.view?.getMode?.()!=='source')await n.raw.setViewMode?.('source');
      if(!this.dead&&live(n)&&n.g.active===n&&!n.g.hidden){
        n.raw.view?.editor?.focus?.();
        n.g.last=Date.now();
      }
    }catch(err){
      console.warn('Simple Sticky Notes: quick note',err);
      new Notice(file?ssnText('随记已保存到 ','Your quick note was saved to ')+file.path+ssnText('，请从仓库中打开。','. Open it from your vault.'):ssnText('无法新建随记，请检查便签设置中的新建目录。','Could not create the note. Check the quick note folder in settings.'));
    }finally{this.creating=false;this.creatingGroup=null;this.newFile=null;}
  }
  cancelFrame(m){
    window.clearTimeout(m.timer);
    if(m.frame!=null){
      try{m.win.cancelAnimationFrame(m.frame);}catch{}
      m.frame=null;
    }
  }
  stopMotion(g){
    const m=g.motion;if(!m)return;
    g.motion=null;this.cancelFrame(m);
    if(live(m.n)){
      if(g.hidden)m.n.w.hide();
      m.n.w.setBounds({...g.b},false);
      if(m.clip)try{m.n.w.setShape([]);}catch{}
    }
  }
  animate(g,opening){
    const n=g.active,b=g.b,e=g.edge,side=sideEdge(e);
    const duration=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?0:limit(this.opts.duration,0,400);
    const previous=g.motion;
    if(previous)this.cancelFrame(previous);
    const win=n.doc.defaultView;
    const raf=typeof win?.requestAnimationFrame==='function';
    const switching=previous&&previous.n!==n;
    const needsPaint=opening&&(!previous||switching)&&!n.w.isVisible();
    const m=g.motion={n,win,current:switching?null:previous?.current,clip:!switching&&previous?.clip,
      phase:previous?.phase??(opening?0:1),warm:needsPaint&&raf&&!switching?2:0};
    const a=area(b);
    const dx=e==='left'?-b.width:e==='right'?b.width:0;
    const dy=e==='top'?-b.height:e==='bottom'?b.height:0;
    const outside={...b,x:b.x+dx,y:b.y+dy};
    const clip=(screen.getAllDisplays?.()||[]).some(d=>
      (d.workArea.x!==a.x||d.workArea.y!==a.y)&&overlap(outside,d.workArea));
    // The editor's own display drives the animation. A watchdog keeps it
    // moving if Chromium pauses the popout's frame callbacks while occluded.
    const schedule=()=>{
      let done=false;
      const advance=()=>{
        if(done||g.motion!==m)return;
        done=true;this.cancelFrame(m);step();
      };
      if(raf)m.frame=win.requestAnimationFrame(advance);
      m.timer=window.setTimeout(advance,raf?22:16);
    };
    let last=null;
    const step=()=>{
      if(g.motion!==m||this.dead)return;
      const now=window.performance?.now?.()??Date.now();
      if(last!==null&&m.warm>0)m.warm--;
      else if(last!==null&&duration){
        const elapsed=limit(now-last,0,40);
        m.phase=limit(m.phase+(opening?1:-1)*elapsed/duration,0,1);
      }
      last=now;
      if(!duration||m.phase===(opening?1:0)){
        this.stopMotion(g);
        if(opening&&live(n)&&!n.w.isVisible())n.w.showInactive();
        this.syncRail(g);g.last=Date.now();return;
      }
      // Smooth acceleration and braking at both ends. Reversal reuses the
      // phase and position of the last presented frame, even on another DPI.
      const f=1-m.phase*m.phase*(3-2*m.phase);
      const travel=Math.min((side?b.width:b.height)-1,Math.round((side?b.width:b.height)*f));
      const box={...b,x:b.x+Math.sign(dx)*travel,y:b.y+Math.sign(dy)*travel};
      if(!m.current||m.current.x!==box.x||m.current.y!==box.y){
        m.current=box;
        if(clip&&n.w.setShape){
          const width=side?b.width-travel:b.width,height=side?b.height:b.height-travel;
          try{n.w.setShape([{x:e==='left'?travel:0,y:e==='top'?travel:0,width,height}]);m.clip=true;}catch{}
        }
        n.w.setBounds(box,false);
        if(needsPaint&&!m.shown){m.shown=true;n.w.showInactive();}
        this.moveRail(g,box);
      }
      schedule();
    };
    step();
    if(switching&&live(previous.n)){
      const old=previous.n.w;
      old.hide();
      if(previous.clip)try{old.setShape([]);}catch{}
      old.setBounds({...b},false);
    }
  }
  fold(g){
    const n=g.active;
    if(!g.edge||g.hidden||g.hold||g.motion||!live(n)||n.w.isMinimized()||n.w.isMaximized())return;
    this.syncRail(g);
    if(!g.chip||!g.loaded)return;
    g.hidden=true;g.since=0;g.hover=null;
    this.animate(g,false);
  }
  show(g){if(g.hidden&&live(g.active))this.select(g.active,false);}
  tick(){
    if(this.railPress&&Date.now()-this.railPress.at>15000)this.railPress=null;
    if(this.dead||this.drag||this.railPress||this.menuOpen)return;
    let p,now=Date.now();
    for(const g of this.groups){
      if(!g.chip||g===this.creatingGroup||!live(g.active)||g.active.w.isMinimized())continue;
      p ||= screen.getCursorScreenPoint();
      const n=g.active,r=this.hit(g,p),hover=r&&!r.plus?g.items[r.i]:null;
      if(g.motion){
        if(g.hidden&&((g.motion.current&&inside(p,g.motion.current)&&inside(p,g.b))||hover)){
          this.select(hover||n,false,true);
        }
        continue;
      }
      if(hover!==g.hover){g.hover=hover;g.since=now;}
      if(g.hidden){
        if(hover&&now-g.since>=this.opts.dwell)this.select(hover,false,true);
      }else if(inside(p,g.b,3)||inside(p,g.sensor,2)||this.pressed===n||n.composing||n.raw.colorPicker?.isOpen()||n.doc.querySelector('.menu, .modal-container')){
        g.last=now;
        if(hover&&hover!==n&&!n.composing&&!this.pressed&&now-g.since>=Math.max(155,this.opts.dwell))this.select(hover,false,true);
      }else if(g.edge&&!g.hold&&now-g.last>=this.opts.delay)this.fold(g);
    }
  }
  unmount(n){
    n.tools?.remove();
    for(const fn of n.ui.splice(0))fn();
    n.header?.classList.remove('sst-header','sst-hot','sst-moving');
  }
  mount(n){
    const h=n.raw.view?.containerEl?.querySelector('.view-header');
    if(!h?.parentElement)return;
    this.unmount(n);
    n.header=h;h.classList.add('sst-header');
    const doc=n.doc,tools=n.tools=make(doc,h,'div','sst-tools');
    n.back=icon(doc,tools,'arrow-left',ssnText('返回上一笔记','Back to previous note'),()=>void n.raw.goBack?.());
    n.back.hidden=!n.raw.canGoBack?.();
    icon(doc,tools,'layers',ssnText('堆叠与贴边','Stacking and docking'),e=>this.menu(e,n));
    n.lock=icon(doc,tools,'panel-right-close',ssnText('暂停自动收起','Pause auto-hide'),()=>{n.g.hold=!n.g.hold;n.g.last=Date.now();this.render(n.g);});
    const down=e=>{if(!e.target.closest('.view-actions, .sst-tools, button, input'))this.begin(e,n,null);};
    const context=e=>{if(!e.target.closest('.view-actions, .sst-tools'))this.menu(e,n);};
    h.addEventListener('pointerdown',down);
    h.addEventListener('contextmenu',context);
    n.ui.push(()=>{h.removeEventListener('pointerdown',down);h.removeEventListener('contextmenu',context);});
    this.render(n.g);
  }
  refresh(){for(const g of this.groups)this.render(g);}
  render(g){
    const n=g.active;if(!n?.lock||!live(n))return;
    const paper=this.opts.paper&&(g.edge||g.items.length>1)&&/^#ffffff$/i.test(color(n));
    const root=n.doc.documentElement;
    root.style.setProperty('--sst-paper',paint(n,g.items.indexOf(n)).bg);
    root.classList.toggle('sst-paper',!!paper);
    this.syncRail(g);
    n.lock.hidden=!g.edge;
    if(g.edge){
      n.lock.title=g.hold?ssnText('恢复自动收起','Resume auto-hide'):ssnText('暂停自动收起','Pause auto-hide');
      n.lock.setAttribute('aria-label',n.lock.title);
      n.lock.classList.toggle('sst-held',!!g.hold);
      setIcon(n.lock,g.hold?'pause':'panel-'+g.edge+'-close');
    }
  }
  close(n){if(live(n)){n.raw.closeStickyNote();this.sync();}}
  menu(e,n){
    e.preventDefault();e.stopPropagation();
    const g=n.g,menu=new Menu();
    const add=(name,id,fn)=>menu.addItem(i=>i.setTitle(name).setIcon(id).onClick(fn));
    add(ssnText('新建空白随记','New quick note'),'plus',()=>this.createIn(g));
    add(ssnText('恢复紧凑尺寸','Reset to compact size'),'minimize-2',()=>this.compact(g));
    if(g.items.length>1)for(const entry of g.items)if(entry!==n)add(ssnText('切换到「','Switch to “')+title(entry)+ssnText('」','”'),'file-text',()=>this.select(entry));
    menu.addSeparator();
    const others=[...this.groups].filter(t=>t!==g);
    if(others.length){
      for(const t of others)add(ssnText('合并到「','Merge into “')+title(t.active)+ssnText('」','”')+(t.items.length>1?' · '+t.items.length:''),'layers',()=>this.transfer(g,t,n));
      if(this.groups.size>2 || g.items.length>1)add(ssnText('全部堆叠到这里','Stack all notes here'),'layers-3',()=>this.stackAll(g));
      menu.addSeparator();
    }
    if(g.items.length>1){
      add(ssnText('将「','Move “')+title(n)+ssnText('」拆为独立窗口','” to a separate window'),'external-link',()=>this.split(n));
      add(ssnText('拆开本组全部便签','Separate all notes in this stack'),'ungroup',()=>this.splitAll(g));
      menu.addSeparator();
    }
    if(g.edge){
      add(g.hold?ssnText('恢复自动收起','Resume auto-hide'):ssnText('暂停自动收起','Pause auto-hide'),'pause',()=>{g.hold=!g.hold;g.last=Date.now();this.render(g);});
      add(ssnText('取消贴边','Undock'),'unlink',()=>this.dock(g,null));menu.addSeparator();
    }
    for(const [dir,name] of Object.entries({left:ssnText('左侧','left'),right:ssnText('右侧','right'),top:ssnText('顶部','top'),bottom:ssnText('底部','bottom')})){
      if(dir!==g.edge)add(ssnText('贴到屏幕','Dock to the ')+name,'panel-'+dir+'-close',()=>this.dock(g,dir));
    }
    this.menuOpen=true;
    menu.onHide(()=>{this.menuOpen=false;g.last=Date.now();});
    menu.showAtMouseEvent(e);
  }


  begin(e,n){
    if(e.button!==0||this.drag||!live(n)||n.w.isMaximized())return;
    e.preventDefault();
    const g=n.g,el=e.currentTarget,id=e.pointerId;
    this.stopMotion(g);
    const origin={...g.b};
    const d=this.drag={source:n,origin,start:screen.getCursorScreenPoint(),el,id};
    const move=ev=>{
      if(ev.pointerId!==id||this.drag!==d)return;
      const p=screen.getCursorScreenPoint(),dx=p.x-d.start.x,dy=p.y-d.start.y;
      if(!d.started&&Math.hypot(dx,dy)<5)return;
      if(d.box&&d.box.x===origin.x+dx&&d.box.y===origin.y+dy)return;
      d.started=true;
      const b=d.box={...origin,x:origin.x+dx,y:origin.y+dy};
      n.header.classList.add('sst-moving');
      n.w.setBounds(b,false);
      if(g.chip){
        const shift={...g.anchor,x:g.anchor.x+dx,y:g.anchor.y+dy};
        if(g.dir==='left')shift.x=b.x+b.width;
        if(g.dir==='right')shift.x=b.x-shift.width;
        if(g.dir==='top')shift.y=b.y+b.height;
        if(g.dir==='bottom')shift.y=b.y-shift.height;
        g.sensor=shift;g.chip.setBounds(shift,false);
      }
      const goal=[...this.groups].sort((a,b)=>b.rank-a.rank).find(t=>t!==g&&live(t.active)&&!t.active.w.isMinimized()&&
        (this.hit(t,p)||(!t.hidden&&inside(p,t.b)&&p.y-t.b.y<=Math.max(46,(t.active.header?.offsetHeight||35)+10))));
      if(goal!==d.target){
        d.target?.active.header?.classList.remove('sst-hot');
        d.target=goal;goal?.active.header?.classList.add('sst-hot');
      }
      d.area=screen.getDisplayNearestPoint(p).workArea;
      d.edge=this.opts.auto?edgeFor(b,d.area,this.opts.snap,this.opts.bottom):null;
      if(goal||d.edge)n.header.setAttribute('data-sst-edge',goal?'merge':d.edge);
      else n.header.removeAttribute('data-sst-edge');
    };
    const up=ev=>{
      if(ev.pointerId!==id||this.drag!==d)return;
      move(ev);this.endDrag();
      if(!d.started)return;
      if(d.target&&this.groups.has(d.target)){this.transfer(g,d.target);return;}
      g.b=d.box;this.dock(g,d.edge,d.area);
    };
    const cancel=()=>{if(this.drag===d)this.cancelDrag();};
    d.finish=()=>{
      el.removeEventListener('pointermove',move);el.removeEventListener('pointerup',up);
      el.removeEventListener('lostpointercapture',up);el.removeEventListener('pointercancel',cancel);
      if(el.hasPointerCapture(id))el.releasePointerCapture(id);
      n.header?.classList.remove('sst-moving');n.header?.removeAttribute('data-sst-edge');
      d.target?.active.header?.classList.remove('sst-hot');this.pressed=null;
    };
    el.addEventListener('pointermove',move);el.addEventListener('pointerup',up);
    el.addEventListener('lostpointercapture',up);el.addEventListener('pointercancel',cancel);
    try{el.setPointerCapture(id);}catch{this.cancelDrag();}
  }
  endDrag(){const d=this.drag;this.drag=null;d?.finish();}
  cancelDrag(){
    const d=this.drag;if(!d)return;
    this.endDrag();if(!d.tab&&live(d.source))this.place(d.source.g,d.origin);
  }
}
class IntegratedSettings extends G{
  addNotesWorkspaceSection(){
    const settings=this.settings,service=this.settingService;
    const change=async patch=>{
      await service.updateSettings(patch);
      ssnConfigure(service.settings);
      this.display();
      service.plugin.stacks?.refresh();
    };
    new Setting(this.containerEl).setName(ssnText('语言和配色','Language and palette')).setHeading();
    new Setting(this.containerEl).setName('界面语言 / Language')
      .setDesc(ssnText('切换后重新启用插件可更新命令和已打开窗口的提示。','Re-enable the plugin to refresh commands and tooltips in open windows.'))
      .addDropdown(d=>d.addOptions({auto:ssnText('跟随 Obsidian','Match Obsidian'),zh:'简体中文',en:'English'})
        .setValue(settings.language||'auto').onChange(value=>change({language:value})));
    new Setting(this.containerEl).setName(ssnText('使用标准中文色名','Use standard Chinese color names'))
      .setDesc(ssnText('关闭时用「果粒橙」等个性色名。只改变显示，不改色值、笔记属性或自定义名称。','Applies to built-in Chinese labels. Custom names, colors and note properties stay unchanged.'))
      .addToggle(t=>t.setValue(!!settings.standardColorNames).onChange(value=>change({standardColorNames:value})));
    super.addNotesWorkspaceSection();
  }
  display(){
    super.display();
    const c=this.containerEl,p=this.settingService.plugin.stacks;
    if(process.platform==='win32'){
      const traySetting=new Setting(c).setName(ssnText('关闭主窗口时隐藏到托盘','Hide main window to tray on close'));
      const updateDesc=()=>traySetting.setDesc(ssnText('仅隐藏本仓库主窗口，保留悬浮便签。托盘菜单可真正关闭此仓库。默认关闭。','Only hides this vault main window; leaves sticky notes visible. Use its tray menu to close the vault. Off by default.')+
        (this.settingService.settings.closeMainToTray?(p.tray?.active?ssnText(' 当前已生效。',' Active.'):p.tray?.startupPending?ssnText(' 已开启，等待布局就绪。',' Enabled; waiting for workspace.'):ssnText(' 已开启，但托盘暂不可用；仍正常关闭。',' Enabled, but tray unavailable; normal closing remains enabled.')):''));
      if(p.tray)p.tray.onStartupStatus=updateDesc;
      updateDesc();
      traySetting.addToggle(t=>t.setValue(!!this.settingService.settings.closeMainToTray).onChange(async value=>{
        p.tray?.cancelStartup();
        if(!value)p.tray?.disable();
        else if(!p.tray?.enable())new Notice(ssnText('托盘暂不可用，仍按正常方式关闭','Tray unavailable; normal closing remains enabled'));
        await this.settingService.updateSettings({closeMainToTray:value});
        updateDesc();
      }));
    }
    new Setting(c).setName(ssnText('便签堆叠与贴边','Stacking and docking')).setHeading();
    c.createEl('p',{text:ssnText('拖动标题到另一张便签的标题栏即可堆叠。拖动侧签可排序，拖出可拆分。贴边后，移到彩色侧签上即可展开对应便签。','Drag one title bar onto another to stack notes. Drag tabs to reorder or pull one out to separate it. Hover over a docked tab to reveal its note.')});
    const toggle=(key,name,desc)=>new Setting(c).setName(name).setDesc(desc).addToggle(t=>t.setValue(p.opts[key]).onChange(v=>{
      p.opts[key]=v;
      if(key==='paper')p.refresh();
      if(key==='auto'&&!v)p.rescue();
      if(key==='bottom'&&!v)for(const g of p.groups)if(g.edge==='bottom')p.dock(g,null);
      p.saveSoon();
    }));
    toggle('auto',ssnText('拖到屏幕边缘自动收起','Auto-hide notes at screen edges'),ssnText('关闭时会展开现有便签。仍可用便签菜单手动贴边。','Turning this off undocks existing notes. You can still dock them from the title menu.'));
    toggle('bottom',ssnText('允许底边吸附','Dock to the bottom edge'),ssnText('以显示器工作区为准，避开任务栏。','Use the available area above the taskbar.'));
    toggle('paper',ssnText('让白色便签跟随侧签配色','Match white notes to their tabs'),ssnText('仅在堆叠或贴边时应用，不改笔记文件。手动选定的其他颜色始终保留。','Applies only to white notes in stacks or at screen edges. Files and other colors stay unchanged.'));
    for(const [key,name,min,max,step,unit] of [['snap',ssnText('吸附距离','Snap distance'),4,40,2,' px'],['dwell',ssnText('悬停展开延迟','Hover delay'),0,600,20,' ms'],['delay',ssnText('移出收起延迟','Auto-hide delay'),150,2000,50,' ms'],['duration',ssnText('滑动动画时长（0 为关闭）','Slide duration (0 disables animation)'),0,400,20,' ms']]){
      const s=new Setting(c).setName(name).setDesc(p.opts[key]+unit);
      s.addSlider(t=>t.setLimits(min,max,step).setValue(p.opts[key]).setDynamicTooltip().onChange(v=>{
        p.opts[key]=v;s.setDesc(v+unit);p.saveSoon();
      }));
    }
    new Setting(c).setName(ssnText('找回便签','Recover notes')).setDesc(ssnText('展开所有已收起的便签组，保留标签顺序。','Reveal all hidden stacks and keep the tab order.')).addButton(b=>b.setButtonText(ssnText('全部展开并取消贴边','Show all and undock')).onClick(()=>p.rescue()));
  }
}

// During openFile the leaf can still have an empty view. The active view in
// the main workspace belongs to a different note and must not supply its title.
// A sticky window owns an anchor; its native leaf can visit other vault files.
class StickyNavigation {
  constructor(leaf,vault,anchor){
    this.leaf=leaf;this.vault=vault;this.anchor=anchor;this.route=anchor?[anchor]:[];
    this.index=this.route.length-1;this.current=null;this.pending=null;
  }
  valid(file){
    if(!file?.path)return false;
    try{return this.vault.getAbstractFileByPath(file.path)===file;}catch{return false;}
  }
  observe(){
    const f=this.leaf.view?.file,actual=this.valid(f)?f:null;
    const changed=actual!==this.current;
    if(!changed)return false;
    this.current=actual;
    if(!actual)return true;
    if(this.pending?.file===actual){this.index=this.pending.index;return true;}
    if(this.route[this.index]===actual)return true;
    if(this.index>0&&this.route[this.index-1]===actual){this.index--;return true;}
    if(this.index+1<this.route.length&&this.route[this.index+1]===actual){this.index++;return true;}
    this.route=this.route.slice(0,this.index+1);
    this.route.push(actual);this.index=this.route.length-1;
    // Keep the anchor plus the most recent visits; never persist history.
    if(this.route.length>65){this.route.splice(1,1);this.index--;}
    return true;
  }
  previous(){
    for(let i=this.index-1;i>=0;i--)if(this.valid(this.route[i]))return {file:this.route[i],index:i};
    return null;
  }
  async go(target){
    if(this.pending||!target||!this.valid(target.file))return false;
    this.pending=target;
    try{
      await this.leaf.openFile(target.file);
      this.observe();
      return this.current===target.file&&this.valid(target.file);
    }catch{return false;}
    finally{this.pending=null;this.observe();}
  }
  async back(){
    this.observe();
    return this.go(this.previous());
  }
  async home(requested=this.anchor){
    this.observe();
    if(requested!==this.anchor||!this.valid(this.anchor)||this.pending)return false;
    if(this.current!==this.anchor&&!await this.go({file:this.anchor,index:0}))return false;
    this.route=[this.anchor];this.index=0;return true;
  }
}
class StackNote extends h{
  async initStickyNote(...args){
    await super.initStickyNote(...args);
    const vault=this.settingService.plugin.app.vault;
    if(this.activeFile&&vault.getAbstractFileByPath?.(this.activeFile.path)===this.activeFile){
      this.nav=new StickyNavigation(this.leaf,vault,this.activeFile);this.syncNavigation();
    }
  }
  syncNavigation(){
    if(!this.nav)return false;
    const changed=this.nav.observe(),view=this.leaf.view;
    const title=this.resolveHeaderTitle();
    if(view&&view!==this.view){
      this.appearanceObserver?.disconnect();this.appearanceObserver=undefined;
      this.titleObserver?.disconnect();this.titleObserver=undefined;
      this.viewInitialized=false;this.view=view;this.initView();
      return true;
    }
    if(changed||title!==this.lastHeaderName){this.refreshNoteTitle();return true;}
    return false;
  }
  resolveHeaderTitle(){
    if(!this.nav)return super.resolveHeaderTitle();
    const file=this.nav.current;
    return file?this.formatHeaderTitle(file.basename):ssnText('文件不可用','File unavailable');
  }
  canGoBack(){return !!this.nav?.previous();}
  async goBack(){
    if(!this.nav||this.nav.pending)return;
    if(!await this.nav.back())new Notice(ssnText('无法返回上一笔记','Cannot return to the previous note'));
    this.syncNavigation();this.settingService.plugin.stacks?.sync();
  }
  async returnToAnchor(file){
    if(!this.nav)this.nav=new StickyNavigation(this.leaf,this.settingService.plugin.app.vault,this.activeFile);
    const ok=await this.nav.home(file);
    this.syncNavigation();
    if(!ok)new Notice(ssnText('无法返回原便签，原文件可能已移除或正在跳转','Cannot return to the original note; it may be missing or still loading'));
    return ok;
  }
  getCurrentFile(){
    return this.activeFile || this.leaf.view?.file || super.getCurrentFile();
  }
  refreshNoteTitle(){
    const name=this.resolveHeaderTitle();
    if(this.lastHeaderName!==name){
      this.titleObserver?.disconnect();
      this.titleObserver=null;this.lastHeaderName=name;
    }
    super.refreshNoteTitle();
  }
  viewModeAction(mode){
    if(mode==='preview'&&this.activeFile===this.settingService.plugin.stacks?.newFile)mode='source';
    return super.viewModeAction(mode);
  }
}
// Only exclude a floating window when every tab belongs to this plugin.
// In particular, opening the same file in another window is not a match.
function stickyWindow(node,owned){
  if(node?.type==='leaf'){
    return node.state?.type==='markdown'&&owned.has(node.id)&&
      owned.get(node.id)===node.state?.state?.file;
  }
  return Array.isArray(node?.children)&&node.children.length>0&&node.children.every(child=>stickyWindow(child,owned));
}
class SimpleStickyNotes extends X{
  async onload(){
    ssnConfigure(await this.loadData()||{});
    await super.onload();
    await this.initializing;
  }
  addSettings(){
    return this.initializing=this.prepareSettings();
  }
  async prepareSettings(){
    this.settingsService=new V(this);
    await this.settingsService.initSettings();
    if(this.stopped)return;
    this.stacks=new StickyStacks(this);
    await this.stacks.onload();
    if(this.stopped)return;
    this.addSettingTab(new IntegratedSettings(this.app,this,this.settingsService));
    this.addOnLayoutReadListener();
  }
  addOnLayoutReadListener(){
    const ws=this.app.workspace,settings=this.settingsService.settings;
    // Keep normal host restore for anchored notes when requested, but never
    // serialize a temporary visiting leaf as another independent editor.
    const previous=new Map((settings.workspaceNotes||[]).filter(r=>r?.id&&r.filePath).map(r=>[r.id,r.filePath]));
    const original=ws.getLayout,plugin=this;
    if(typeof original==='function'){
      const filtered=function(...args){
        const layout=original.apply(this,args),windows=layout?.floating?.children;
        if((plugin.stopped&&!plugin.quitting)||!Array.isArray(windows))return layout;
        const keep=plugin.settingsService.settings.saveWorkspace;
        const owned=keep?new Map():new Map(previous);
        if(plugin.quitting){
          if(!keep)for(const r of plugin.settingsService.settings.workspaceNotes||[]){
            if(r?.id&&r.filePath)owned.set(r.id,r.filePath);
          }
          for(const [id,path] of plugin.navLayoutOwned||[])owned.set(id,path);
        }
        for(const raw of h.leafsList.values()){
          const anchor=raw.activeFile?.path,actual=raw.nav?.valid(raw.leaf.view?.file)?raw.leaf.view.file.path:anchor;
          if(raw.leaf.id&&actual&&(!keep||actual!==anchor))owned.set(raw.leaf.id,actual);
        }
        if(!owned.size)return layout;
        const children=windows.filter(w=>w.type!=='window'||!stickyWindow(w,owned));
        if(children.length===windows.length)return layout;
        const result={...layout};
        if(children.length)result.floating={...layout.floating,children};
        else delete result.floating;
        return result;
      };
      ws.getLayout=filtered;
      this.restoreLayoutReader=()=>{if(ws.getLayout===filtered)ws.getLayout=original;};
    }
    if(settings.saveWorkspace)return super.addOnLayoutReadListener();
    // Older releases let the workspace remember each editor separately.
    // Match the saved leaf id AND path; never close a main-window tab.
    ws.onLayoutReady(()=>{
      if(this.stopped||this.settingsService.settings.saveWorkspace)return;
      const clean=()=>{
        if(this.stopped||!previous.size||this.settingsService.settings.saveWorkspace)return;
        const matches=[];
        ws.iterateAllLeaves(leaf=>{
          const path=previous.get(leaf.id);
          if(!path||h.findByFilePath(path))return;
          const root=leaf.getRoot?.();
          if(!root||[ws.rootSplit,ws.leftSplit,ws.rightSplit].includes(root))return;
          if(leaf.getContainer?.()?.doc===document)return;
          const state=leaf.getViewState?.();
          if((leaf.view?.file?.path||state?.state?.file)===path&&(!state?.type||state.type==='markdown'))matches.push(leaf);
        });
        for(const leaf of matches){previous.delete(leaf.id);leaf.detach();}
        if(matches.length)ws.requestSaveLayout?.();
      };
      clean();
      if(previous.size){
        this.cleanRestored=window.setTimeout(()=>{clean();previous.clear();},2500);
      }
    });
  }
  addStickyNoteRibbonAction(){
    const button=this.addRibbonIcon('sticky-note',ssnText('将当前笔记打开为便签','Open current note as a sticky note'),()=>this.openCurrentStickyNote());
    const label=ssnText('将当前笔记打开为便签','Open current note as a sticky note');
    button.setAttribute('aria-label',label);
    setTooltip(button,label);
  }
  async openCurrentStickyNote(){
    const file=this.app.workspace.getActiveFile();
    if(!file||!(/\.md$/i.test(file.path))){
      new Notice(ssnText('请先打开一篇 Markdown 笔记。','Open a Markdown note first.'));
      return;
    }
    await this.initializing;
    if(this.stopped)return;
    this.openingNotes??=new Set();
    if(this.openingNotes.has(file))return;
    this.openingNotes.add(file);
    try{
      const existing=this.stacks.notes.get(h.findByFilePath(file.path));
      if(live(existing)){
        if(!existing.raw.returnToAnchor||await existing.raw.returnToAnchor(file))this.stacks.select(existing,true,true);
      }
      else await this.openStickyNotePopup(file);
    }catch(err){
      console.warn('Simple Sticky Notes: open current note',err);
      new Notice(ssnText('未能打开当前笔记的便签，请稍后重试。','Could not open the current note. Try again.'));
    }finally{this.openingNotes.delete(file);}
  }
  async openStickyNotePopup(file=null,...args){
    const requested=file??this.app.workspace.getActiveFile();
    const existing=requested&&h.findByFilePath(requested.path);
    if(existing?.returnToAnchor&&existing.mainWindow&&!existing.mainWindow.isDestroyed()){
      if(await existing.returnToAnchor(requested))existing.focusStickyWindow();
      return;
    }
    return super.openStickyNotePopup(file,...args);
  }
  async createNewStickyNote(){
    await this.initializing;
    if(!this.stopped)await this.stacks.createIn();
  }
  async attachStickyNoteToLeaf(leaf,...args){
    if(this.stopped)return;
    await new StackNote(leaf,this.settingsService,this.markdownService).initStickyNote(...args);
    this.stacks?.sync();
  }
  onunload(){
    window.clearTimeout(this.cleanRestored);
    if(this.stopped)return;
    if(this.stacks?.closing){this.stacks.shutdown();return;}
    this.restoreLayoutReader?.();
    this.stopped=true;
    this.stacks?.onunload();
    if(this.settingsService?.settings)super.onunload();
  }
}
module.exports=SimpleStickyNotes;
})();
