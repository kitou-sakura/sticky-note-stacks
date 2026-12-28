const assert=require('node:assert/strict'),fs=require('node:fs');
const notices=[],tips=[];
class Plugin {
  constructor(){this.commands=[];this.app={workspace:{getActiveFile:()=>this.file}};}
  addRibbonIcon(icon,title,callback){return this.button={icon,title,callback,attrs:{},setAttribute(k,v){this.attrs[k]=v;}};}
  addCommand(c){this.commands.push(c);}
}
const obsidian={Plugin,AbstractInputSuggest:class{},PluginSettingTab:class{},Setting:class{},Menu:class{},
  Notice:class{constructor(s){notices.push(s);}},setTooltip:(el,s)=>tips.push([el,s]),setIcon(){}};
const env={obsidian,electron:{},'@electron/remote':{screen:{},BrowserWindow:class{}}};
const source=fs.readFileSync('dist/main.js','utf8')
  .replace('module.exports=SimpleStickyNotes;','module.exports={SimpleStickyNotes,StickyStacks,h};');
const mod={exports:{}};
new Function('module','require',source+"\nssnConfigure({language:'en'});")(mod,id=>env[id]||require(id));
const {SimpleStickyNotes,StickyStacks,h}=mod.exports;
async function main(){
  const p=new SimpleStickyNotes(),opened=[],selected=[],created=[];
  const stacks=p.stacks=new StickyStacks(p);
  p.initializing=Promise.resolve();
  p.openStickyNotePopup=async file=>opened.push(file);
  stacks.select=(...args)=>selected.push(args);
  stacks.createIn=async g=>created.push(g);
  p.addStickyNoteRibbonAction();
  const click=p.button.callback;
  assert.equal(p.button.icon,'sticky-note');
  assert.equal(p.button.title,'Open current note as a sticky note');
  assert.equal(tips.at(-1)[0],p.button);
  assert.equal(tips.at(-1)[1],p.button.attrs['aria-label']);
  assert.ok(tips.at(-1)[1].length);
  await click();p.file={path:'image.png'};await click();
  assert.equal(notices.length,2);assert.equal(opened.length,0);assert.equal(created.length,0);
  p.file={path:'Notes/Current.MD'};await click();assert.deepEqual(opened,[p.file]);
  const raw={activeFile:p.file},note={raw,w:{isDestroyed:()=>false}};
  h.leafsList.set('ribbon-test',raw);stacks.notes.set(raw,note);
  await click();assert.deepEqual(selected,[[note,true,true]]);assert.equal(opened.length,1);
  h.leafsList.delete('ribbon-test');stacks.notes.delete(raw);
  p.addStickyNoteCommand();
  p.commands.find(c=>c.id==='create-sticky-note').callback();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(created,[undefined]);
  const group={items:[note]};stacks.groups.add(group);
  stacks.railDown(group,group.items.length,{x:0,y:0});stacks.railUp(group,{x:0,y:0});
  assert.equal(created[1],group);
  console.log('OK ribbon registration, invalid files, current note, grouped note, Create note and rail plus');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
