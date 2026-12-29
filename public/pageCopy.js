// Editable text can change independently of charts and the active selection.
import {labels,topics} from './labels.js';
import {inline} from './factsMarkdown.js';
import {indexMethod,wageNote} from './changes.js';

const sections=new Set();
for(const page of [...topics.flatMap(t=>t.pages),'levels','compare','benchmark']){
  sections.add(page+'.intro');
  sections.add(page+'.reading');
}
const extra={
  inicio:'intro territories subjects laborIncome formalJobs mapHint',
  home:'comparison source method',
  mapa:'coverage',
  tendencias:'enaho epen formula geography',
  employment:'method',
  structure:'method',
  industry:'classification method',
  workers:'method threshold panel enaho epen events',
  businesses:'method',
  pensions:'baseline fietz method',
  ageProfiles:'legend population employed method',
  informality:'method',
  underemployment:'method imr',
  mobility:'profileGuide profileMethod tenure adjustment interval population epen enaho coverage',
  earnings:'method main growth growthMethod',
  distribution:'method',
  perspective:'lima method epen estimate hours enaho',
  workHours:'method',
  hours:'method',
  minimum:'method',
  poverty:'method',
  surveyGaps:'robustness sample gap controls industries centering mean rif standard payroll adjustments experience',
  payroll:'method pay selection',
  contributions:'payrollMethod payroll enaho method',
  transitions:'method',
  exposure:'rule breakdown method',
  variance:'sample network model',
  gender:'population sensitivity identification anchor',
  methods:'intro repositories guide',
  levels:'payroll difference secondJob source registration',
  compare:'method rate services weights',
  benchmark:'jobs people proportional stable method industry',
  about:'intro'
};
for(const [page,names] of Object.entries(extra)){
  for(const name of names.split(' '))sections.add(page+'.'+name);
}

function payrollSource(l){
  const url='https://www.datosabiertos.gob.pe/dataset/puestos-de-trabajo-registrados-en-el-sector-formal-asalariado-privado-periodo-primer-0';
  return `<a class="payrollSource" href="${url}" target="_blank" rel="noopener noreferrer">${l(
    'versión de datos abiertos de la Planilla Electrónica del MTPE',
    'MTPE’s open data release of the electronic payroll')}</a>`;
}

const tokens={'home.source':['planilla'],'methods.guide':['planilla','indice','rmv']};
const snippets={planilla:payrollSource,indice:indexMethod,rmv:wageNote};

function parse(source,l){
  const result=new Map();
  let key;
  for(const line of source.replace(/^\uFEFF/,'').split(/\r?\n/)){
    if(/^#\s/.test(line)){key=null;continue}
    const marker=line.trim().match(/^<!--\s*(\w+\.\w+)\s*-->$/);
    if(marker){
      key=marker[1];
      if(!sections.has(key))throw Error(l('Sección desconocida','Unknown section')+' '+key);
      if(result.has(key))throw Error(l('Sección repetida','Duplicate section')+' '+key);
      result.set(key,[]);
    }else if(line.includes('<!--')||(!key&&line.trim())){
      throw Error(l('Revisa el marcador cerca de','Check the marker near')+' '+line.slice(0,60));
    }else if(key)result.get(key).push(line.trim());
  }
  for(const name of sections){
    if(!result.has(name))throw Error(l('Falta el marcador','Missing marker')+' '+name);
    const text=result.get(name).join('\n').trim();
    const required=tokens[name]||[];
    const found=text.match(/\{\{.*?\}\}/g)||[];
    if(found.length!==required.length||required.some(t=>!found.includes('{{'+t+'}}'))){
      throw Error(name+' · '+l('Revisa las etiquetas','Check placeholders')+' '+required.map(t=>'{{'+t+'}}').join(' '));
    }
    const format=text=>inline(text).replace(/\[([^\[\]<>]+)\]\((#[a-zA-Z]+(?:\/[\w,-]+)*)\)/g,(_,label,href)=>{
      // Distinguish the two “here” links for readers navigating by link name.
      const describe=name==='inicio.intro' && (href==='#about'||href==='#methods');
      const aria=describe?` aria-label="${label} — ${l(...labels[href.slice(1)])}"`:'';
      return `<a href="${href}"${aria}>${label}</a>`;
    })
      .replace(/\{\{(\w+)\}\}/g,(_,tag)=>snippets[tag](l));
    const blocks=text?text.split(/\n{2,}/):[];
    const html=blocks.map(block=>{
      const lines=block.split('\n');
      if(lines.every(s=>s.startsWith('- ')))return '<ul>'+lines.map(s=>'<li>'+format(s.slice(2))+'</li>').join('')+'</ul>';
      if(block.startsWith('## '))return '<h2>'+format(block.slice(3))+'</h2>';
      return '<p>'+format(lines.join(' '))+'</p>';
    }).join('');
    result.set(name,{html,short:blocks.map(s=>format(s.replaceAll('\n',' '))).join('<br><br>')});
  }
  return result;
}

const pages={};
export function setPageCopy(lang,source){
  const content=parse(source,(es,en)=>lang==='es'?es:en);
  pages[lang]={source,content};
}
function render(l,name,short){
  const lang=l('es','en');
  const item=pages[lang]?.content.get(name);
  const attr='data-copy="'+name+'" data-language="'+lang+'"';
  return short?'<span '+attr+'>'+(item?.short||'')+'</span>':
    '<div class="pageCopy" '+attr+'>'+(item?.html||'')+'</div>';
}
export const copy=(l,name)=>render(l,name,false);
export const inlineCopy=(l,name)=>render(l,name,true);

export async function loadPageCopy(){
  const preview=['localhost','127.0.0.1','[::1]'].includes(location.hostname);
  const warning=document.getElementById('copyWarning');
  const errors=new Map();
  async function refresh(lang){
    const path='textos/'+lang+'.md';
    try{
      const response=await fetch(path,{cache:preview?'no-store':'default'});
      if(!response.ok)throw Error('HTTP '+response.status);
      const source=await response.text();
      const previous=pages[lang];
      if(previous?.source!==source){
        setPageCopy(lang,source);
        for(const el of document.querySelectorAll('[data-copy][data-language="'+lang+'"]')){
          const name=el.dataset.copy;
          const field=el.tagName==='SPAN'?'short':'html';
          const value=pages[lang].content.get(name)[field];
          if(value!==previous?.content.get(name)[field])el.innerHTML=value;
        }
      }
      errors.delete(lang);
    }catch(error){
      errors.set(lang,path+' · '+error.message);
    }
    warning.hidden=!errors.size;
    warning.textContent=[...errors.values()].join(' · ');
  }
  async function update(){
    if(!document.hidden)await Promise.all(['es','en'].map(refresh));
    if(preview)setTimeout(update,1800);
  }
  await Promise.all(['es','en'].map(refresh));
  if(preview)setTimeout(update,1800);
}
