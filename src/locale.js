// AGPL-3.0. Translate only built-in labels. Stored properties use stable keys.
let ssnChinese=false, ssnStandard=false;
function ssnConfigure(settings={}){
  let locale=settings.language||'auto';
  if(locale==='auto'){
    const api=require('obsidian');
    locale=api.getLanguage?.()||api.moment?.locale?.()||globalThis.navigator?.language||'en';
  }
  ssnChinese=/^zh(?:[-_]|$)/i.test(locale);
  ssnStandard=settings.standardColorNames===true;
}
function ssnText(zh,en){return ssnChinese?zh:en;}
const ssnPapers=[
  ['Base','White','白色','妲己白','#ffffff','#1e1e1e'],
  ['Red','Red','红色','円香红','#fadadf','#bf2227'],
  ['Orange','Orange','橙色','果粒橙','#fae7d0','#ce721c'],
  ['Yellow','Yellow','黄色','皇上皇','#faf0d0','#ca8a04'],
  ['Green','Green','绿色','甲基绿','#d0f0df','#199a53'],
  ['Black','Black','黑色','尼格','#000000'],
  ['Blue','Blue','蓝色','胖次蓝','#d0e3fa','#247ad6'],
  ['Purple','Purple','紫色','基佬紫','#e7dffa','#6442d1'],
  ['Pink','Pink','粉色','猪肠粉','#f5dae7','#bb3a7a']
];
const ssnInks=[
  ['Black','黑色','#1a1a1a','丝袜黑'],['White','白色','#ffffff','妲己白'],
  ['Blue','蓝色','#1a4f8b'],['Red','红色','#b42318'],['Green','绿色','#1a6638'],
  ['Purple','紫色','#5b3ea8'],['Brown','棕色','#6b4423'],['Pink','粉色','#db2777'],
  ['Google Blue','谷歌蓝','#4285F4'],['Google Red','谷歌红','#EA4335'],
  ['Google Yellow','谷歌黄','#F9AB00'],['Google Green','谷歌绿','#34A853'],
  ['Dark Gray','深灰色','#4a4a4a']
];
function ssnPaperDefaults(){
  return ssnPapers.map(([value,en,zh,custom,lightColor,darkColor])=>({
    property:'background_color',value,lightColor,darkColor:darkColor||lightColor,
    isDefault:value==='Base',presetKey:value
  }));
}
function ssnInkDefaults(){
  return ssnInks.map(([name,zh,color])=>({name,color,presetKey:name}));
}
function ssnLabel(entry){
  const ink=entry.name!==undefined;
  const value=ink?entry.name:entry.value;
  if(!entry.presetKey||entry.presetKey!==value)return value;
  const preset=(ink?ssnInks:ssnPapers).find(row=>row[0]===value);
  if(!preset)return value;
  const standard=ink?preset[1]:preset[2];
  return ssnText(ssnStandard?standard:(preset[3]||standard),ink?value:preset[1]);
}
ssnConfigure();
