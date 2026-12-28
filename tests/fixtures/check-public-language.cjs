const assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync('dist/main.js','utf8');
const commands=[],tips=[],settings=[];
class Plugin {
 constructor(){this.app={vault:{},workspace:{on(){return {}}}}}
 addCommand(c){commands.push(c)}
 addRibbonIcon(icon,title,callback){return {icon,title,callback,setAttribute(){}}}
 registerEvent(){} registerInterval(){} addSettingTab(){}
}
class Setting {
 constructor(){this.settingEl={createDiv(){return {}}}}
 setName(s){settings.push(s);return this}
 setDesc(){return this} setHeading(){return this} setClass(){return this}
 addText(){return this} addToggle(){return this} addDropdown(){return this}
 addSlider(){return this} addColorPicker(){return this} addExtraButton(){return this}
}
const obsidian={Plugin,Setting,AbstractInputSuggest:class{},PluginSettingTab:class{},setTooltip:(el,t)=>tips.push(t),setIcon(){},getLanguage:()=> 'en'};
const env={obsidian,electron:{},'@electron/remote':{screen:{},BrowserWindow:class{}}};
const mod={exports:{}};
new Function('module','require',source+'\nmodule.exports={PluginClass:module.exports,ssnConfigure,ssnLabel,ssnText,isChinese:()=>ssnChinese,x,O,G,V};')(mod,id=>env[id]||require(id));
const api=mod.exports;
const hex=o=>[o.lightColor,o.darkColor,o.color];
const originalColors=JSON.stringify([...api.x,...api.O].map(hex));
function verify(language,standardColorNames){
 api.ssnConfigure({language,standardColorNames});
 assert.equal(api.isChinese(),language==='zh');
 assert.equal(api.ssnText('中文','English'),language==='zh'?'中文':'English');
 const p=new api.PluginClass();commands.length=0;tips.length=0;
 p.addStickyNoteCommand();p.addStickyNoteRibbonAction();
 assert.ok(commands.length>=3);assert.ok(tips.length);
 const labels=commands.map(c=>c.name).concat(tips);
 assert.ok(labels.every(s=>typeof s==='string'&&s.length));
 assert.ok(labels.every(s=>language==='zh'?/[\u4e00-\u9fff]/.test(s):!/[\u4e00-\u9fff]/.test(s)),JSON.stringify(labels));
 return api.x.map(api.ssnLabel);
}
const zh=verify('zh',false),standard=verify('zh',true),en=verify('en',false);
assert.notDeepEqual(zh,standard,'Chinese naming options differ');
assert.deepEqual(verify('en',true),en,'English names independent of Chinese naming preference');
assert.equal(JSON.stringify([...api.x,...api.O].map(hex)),originalColors,'language changes preserve color values');
console.log('OK bilingual command and ribbon labels, color names and color values');
