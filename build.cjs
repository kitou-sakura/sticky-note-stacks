// Build with Node 24. No package installation, shell commands or runtime code generation.
const fs=require('node:fs');
const path=require('node:path');
const {stripTypeScriptTypes}=require('node:module');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
const manifest=JSON.parse(read('manifest.json'));
const versions=JSON.parse(read('versions.json'));
if(versions[manifest.version]!==manifest.minAppVersion)throw Error('Version mismatch');
const parts=['// Sticky Note Stacks '+manifest.version+' | AGPL-3.0 | see LICENSE and NOTICE.md',"'use strict';",read('src/locale.js')];
const seen=new Map();
function bundle(id){
  if(['obsidian','electron','@electron/remote'].includes(id))return 'require('+JSON.stringify(id)+')';
  if(seen.has(id))return seen.get(id);
  const name='unit_'+id.replace(/[^a-zA-Z0-9]/g,'_');
  seen.set(id,name);
  // Make type-only imports explicit so Node does not emit side-effect
  // imports for interfaces or create a cycle back to the window class.
  const ts=read('src/'+id+'.ts').replace(/import\s*\{\s*type\s+(\w+)\s*,?\s*\}\s*from/g,'import type { $1 } from');
  let source=stripTypeScriptTypes(ts,{mode:'transform'});
  const imports=[];
  source=source.replace(/^\s*import\s*\{([^}]*)\}\s*from\s*["']([^"']+)["'];?/gm,(_,items,dep)=>{
    if(dep.startsWith('.'))dep=path.posix.join(path.posix.dirname(id),dep);
    if(items.trim())imports.push('const {'+items.trim().replace(/\s+as\s+/g,': ')+'} = '+bundle(dep)+';');
    return '';
  });
  const names=[];
  source=source.replace(/^export\s+(?:default\s+)?(class|function|var|const|let)\s+(\w+)/gm,(_,kind,key)=>{
    names.push(key);return kind+' '+key;
  }).replace(/^export\s*\{\s*\};?$/gm,'');
  if(/^\s*(?:import|export)\s/m.test(source))throw Error('Unknown module syntax in '+id);
  parts.push('// '+id+'.ts\nconst '+name+' = (()=>{\n'+imports.join('\n')+'\n'+source+'\nreturn { '+names.join(', ')+' };\n})();');
  return name;
}
for(const [id,exported,alias] of [
  ['main','StickyNotesPlugin','X'],['core/services/SettingService','SettingService','V'],
  ['core/views/StickyNoteLeaf','StickyNoteLeaf','h'],['core/views/StickyNotesSettingsTab','StickyNotesSettingsTab','G'],
  ['core/constants/defaultColorSettings','DEFAULT_COLORS','x'],['core/constants/defaultTextColorSettings','DEFAULT_TEXT_COLORS','O']
])parts.push('const '+alias+' = '+bundle(id)+'.'+exported+';');
parts.push(read('src/side-tabs.js'));
const dir=path.join(__dirname,'dist');
fs.mkdirSync(dir,{recursive:true});
const write=(f,data)=>fs.writeFileSync(path.join(dir,f),data.trimEnd()+'\n');
write('main.js',parts.join('\n\n'));
write('manifest.json',read('manifest.json'));
write('styles.css',read('styles.css'));
