const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync('src/side-tabs.js','utf8');
const navCode=source.split('// A sticky window owns an anchor; its native leaf can visit other vault files.')[1].split('class StackNote extends h{')[0];
const Nav=new Function(navCode+'\nreturn StickyNavigation;')();
function fixture(){
 const files=new Map(),file=(path)=>{const f={path,basename:path.split('/').pop().replace(/\.md$/,'')};files.set(path,f);return f;};
 const a=file('A.md'),b=file('B.md'),c=file('C.md'),d=file('folder/D.md');
 const vault={getAbstractFileByPath:p=>files.get(p)||null};
 const leaf={view:{file:a},calls:[],async openFile(f){this.calls.push(f);this.view.file=f;}};
 const n=new Nav(leaf,vault,a);n.observe();
 const visit=(f)=>{leaf.view.file=f;n.observe();};
 return {a,b,c,d,files,file,vault,leaf,n,visit};
}
test('multi-level actual native navigation and return, anchor unchanged',async()=>{
 const x=fixture();x.visit(x.b);x.visit(x.c);assert.equal(x.n.anchor,x.a);assert.equal(x.n.current,x.c);
 assert.equal(x.n.previous().file,x.b);assert.equal(await x.n.back(),true);assert.equal(x.leaf.view.file,x.b);
 assert.equal(await x.n.back(),true);assert.equal(x.n.current,x.a);assert.equal(x.n.previous(),null);
});
test('open same anchored sticky returns home, and reset visiting history',async()=>{
 const x=fixture();x.visit(x.b);x.visit(x.c);assert.equal(await x.n.home(x.a),true);assert.equal(x.leaf.view.file,x.a);
 assert.deepEqual(x.n.route,[x.a]);assert.equal(x.n.previous(),null);
});
test('native back/forward adjacent route and a new branch',()=>{
 const x=fixture();x.visit(x.b);x.visit(x.c);x.visit(x.b);assert.equal(x.n.index,1);x.visit(x.c);assert.equal(x.n.index,2);
 x.visit(x.b);x.visit(x.d);assert.deepEqual(x.n.route,[x.a,x.b,x.d]);
});
test('moves and renames preserve object identity; deleted files are skipped',async()=>{
 const x=fixture();x.visit(x.b);x.visit(x.c);x.files.delete(x.b.path);x.b.path='folder/B-renamed.md';x.b.basename='B-renamed';x.files.set(x.b.path,x.b);
 assert.equal(await x.n.back(),true);assert.equal(x.n.current,x.b);x.visit(x.c);x.files.delete(x.b.path);assert.equal(x.n.previous().file,x.a);
 assert.equal(await x.n.back(),true);assert.equal(x.n.current,x.a);
});
test('deleted anchor and same pathname replacement never become another note',async()=>{
 const x=fixture();x.visit(x.b);x.files.delete(x.a.path);const replacement=x.file('A.md');assert.equal(await x.n.home(replacement),false);
 assert.equal(await x.n.home(x.a),false);assert.equal(x.leaf.view.file,x.b);assert.equal(x.n.anchor,x.a);
});
test('target already has another sticky, and cross-vault file cannot navigate',async()=>{
 const x=fixture(),y=fixture();const secondLeaf={view:{file:x.b},async openFile(f){this.view.file=f;}};
 const other=new Nav(secondLeaf,x.vault,x.b);other.observe();x.visit(x.b);
 assert.equal(x.n.anchor,x.a);assert.equal(other.anchor,x.b);assert.equal(secondLeaf.view.file,x.b);
 x.visit(y.b);assert.equal(x.n.current,null);assert.equal(await x.n.home(y.a),false);
 assert.equal(await x.n.home(x.a),true);assert.equal(secondLeaf.view.file,x.b);
});
test('open failure and concurrent requests never claim a false target',async()=>{
 const x=fixture();x.visit(x.b);x.leaf.openFile=async()=>{throw Error('simulated open failure')};assert.equal(await x.n.back(),false);assert.equal(x.n.current,x.b);
 let resume;x.leaf.openFile=f=>new Promise(done=>{resume=()=>{x.leaf.view.file=f;done();}});const pending=x.n.back();assert.equal(await x.n.back(),false);resume();assert.equal(await pending,true);assert.equal(x.n.current,x.a);
});
test('bounded route retains original anchor; restart only stores anchor',()=>{
 const x=fixture(); for(let i=0;i<100;i++)x.visit(x.file('N'+i+'.md'));assert.equal(x.n.route.length,65);assert.equal(x.n.route[0],x.a);
 const restarted=new Nav({view:{file:x.a}},x.vault,x.a);restarted.observe();assert.equal(restarted.previous(),null);assert.equal(restarted.current,x.a);
 const service=fs.readFileSync('src/core/services/SettingService.ts','utf8');assert.match(service,/filePath: sn\.activeFile\?\.path/);
});
test('integration hooks retained native leaf, back hidden and reopened anchor guarded',()=>{
 assert.match(source,/n\.back\.hidden=!raw\.canGoBack\?\.\(\)/);assert.match(source,/await existing\.raw\.returnToAnchor\(file\)/);
 assert.match(source,/const keep=plugin\.settingsService\.settings\.saveWorkspace/);assert.match(source,/actual!==anchor/);
 assert.match(source,/new StickyNavigation\(this\.leaf,vault,this\.activeFile\)/);
});
test('actual StackNote title follows current view; anchor stays fixed and reopening restores it',async()=>{
 const x=fixture(),notices=[];
 class Base{
   constructor(){this.leaf=x.leaf;this.view=x.leaf.view;this.settingService={plugin:{app:{vault:x.vault},stacks:{sync(){}}}};}
   async initStickyNote(file){this.activeFile=file;this.refreshNoteTitle();}
   resolveHeaderTitle(){return this.activeFile.basename;}
   formatHeaderTitle(s){return s.toUpperCase();}
   refreshNoteTitle(){this.drawn=this.resolveHeaderTitle();}
   initView(){this.rebound=true;this.refreshNoteTitle();}
 }
 const classCode=source.split('class StackNote extends h{')[1].split('// Only exclude a floating window')[0];
 const Note=new Function('h','ssnText','Notice',navCode+'\nclass StackNote extends h{'+classCode+'\nreturn StackNote;')(Base,(a,b)=>b,class{constructor(s){notices.push(s)}});
 const n=new Note();await n.initStickyNote(x.a);assert.equal(n.drawn,'A');
 x.leaf.view.file=x.b;n.syncNavigation();assert.equal(n.drawn,'B');assert.equal(n.activeFile,x.a);assert.equal(n.canGoBack(),true);
 x.leaf.view={file:x.c};n.syncNavigation();assert.equal(n.view,x.leaf.view);assert.equal(n.rebound,true);assert.equal(n.drawn,'C');
 await n.goBack();assert.equal(n.drawn,'B');assert.equal(n.canGoBack(),true);
 assert.equal(await n.returnToAnchor(x.a),true);assert.equal(n.drawn,'A');assert.equal(n.canGoBack(),false);assert.equal(notices.length,0);
});
test('actual getLayout wrapper removes only temporary sticky visits, not other editors',()=>{
 class Host{addOnLayoutReadListener(){this.baseReady=true;}}
 const rawMap=new Map(),klass=source.split('// Only exclude a floating window')[1].split('class SimpleStickyNotes extends X{')[0].split('function stickyWindow')[1];
 const cls=source.split('class SimpleStickyNotes extends X{')[1].split('module.exports=SimpleStickyNotes;')[0];
 const Plugin=new Function('X','h','window','document','function stickyWindow'+klass+'\nclass SimpleStickyNotes extends X{'+cls+'\nreturn SimpleStickyNotes;')(Host,{leafsList:rawMap},{},{});
 const x=fixture();x.visit(x.b);
 rawMap.set('sticky',{leaf:{id:'stickyId',view:{file:x.b}},activeFile:x.a,nav:x.n});
 const win=(id,file)=>({type:'window',children:[{type:'leaf',id,state:{type:'markdown',state:{file}}}]});
 const visit=win('stickyId','B.md'),ordinary=win('ordinaryId','B.md'),anchor=win('anchorId','A.md');
 rawMap.set('anchor',{leaf:{id:'anchorId',view:{file:x.a}},activeFile:x.a,nav:new Nav(x.leaf,x.vault,x.a)});
 const layout={floating:{children:[visit,ordinary,anchor]}};
 const plugin=new Plugin();plugin.app={workspace:{getLayout:()=>layout,onLayoutReady(){}}};plugin.settingsService={settings:{saveWorkspace:true,workspaceNotes:[]}};
 plugin.addOnLayoutReadListener();assert.equal(plugin.baseReady,true);assert.deepEqual(plugin.app.workspace.getLayout().floating.children,[ordinary,anchor]);
 plugin.quitting=true;plugin.stopped=true;plugin.navLayoutOwned=new Map([['stickyId','B.md']]);rawMap.clear();
 assert.deepEqual(plugin.app.workspace.getLayout().floating.children,[ordinary,anchor]);
 plugin.restoreLayoutReader();assert.equal(plugin.app.workspace.getLayout(),layout);
});
test('current leaf file is used for relative image navigation, not the anchor',()=>{
 const leaf=fs.readFileSync('src/core/views/StickyNoteLeaf.ts','utf8');
 assert.match(leaf,/openFromElement\(img, this\.leaf\.view instanceof MarkdownView \? this\.leaf\.view\.file : null\)/);
 assert.match(leaf,/openFromLinkPath\(imagePath, this\.leaf\.view instanceof MarkdownView \? this\.leaf\.view\.file : null\)/);
});