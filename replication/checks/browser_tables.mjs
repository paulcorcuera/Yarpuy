// Convertir cuadros largos de UN lenguaje a los niveles que necesita 18_browser.
// Los porcentajes, variaciones y puntajes se calculan en Stata o en Python.
import assert from 'node:assert/strict';
import {createReadStream, existsSync, renameSync, writeFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {createHash, randomUUID} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WORK, digest, inputs, read, selectSource} from './browser_inputs.mjs';

const HEADER = 'period,region,area,group,metric,n,num,den,estimate,se,lower,upper,flag';
const SURVEYS = ['mobility','poverty','profiles','underemployment','trends',
                 'history','prices','earnings','deciles','imr'];
const PLANILLA = ['payroll','exposure','benchmark'];
const GROUPS = ['formal','informal','independent'];
const STATES = [...GROUPS,'family','unemployed','inactive','other'];

// El contrato de estos cuadros contiene identificadores simples y números.
// Leer por línea para no cargar los millones de filas de perfiles e ingresos.
async function scan(path, count, store, national=false) {
  const stream=createReadStream(path), hash=createHash('sha256');
  stream.on('data',chunk=>hash.update(chunk));
  const lines=createInterface({input:stream,crlfDelay:Infinity});
  let n=0;
  for await (const line of lines) {
    if (!n++) {
      assert.equal(line.replace(/^\uFEFF/,''),HEADER,path);
      continue;
    }
    if(national && !line.includes(',00,total,')) continue;
    const fields=line.split(',');
    assert.equal(fields.length,13,path+' fila '+n);
    const [period,code,area,group,key,bases,num,den,value,,lower,upper,flag]=fields;
    assert(/^[\w.-]+$/.test(period) && /^\d\d$/.test(code) &&
           [area,group,key].every(s=>/^[\p{L}\p{M}\d_.+ -]+$/u.test(s)) && /^[01]$/.test(flag),line);
    store({period,code,area,group,key,bases,num,den,value,lower,upper,flag:flag==='1'});
  }
  assert.equal(n-1,count,'Número de filas de '+path+' (se necesitan todos los períodos)');
  return hash.digest('hex');
}

function branch(root,...keys) {
  for (const key of keys) root=root[key]??=Object.create(null);
  return root;
}
function put(target,key,value) {
  assert(!Object.hasOwn(target,key),'Celda repetida '+key);
  target[key]=value;
}
function number(value,digits) {
  assert(value!=='' && Number.isFinite(+value),'Falta un nivel numérico');
  return digits===undefined ? +value : Number((+value).toFixed(digits));
}
function ordered(values,periods) {
  return periods.map(p=>{
    assert(Object.hasOwn(values,p),'Falta el período '+p);
    return values[p];
  });
}

async function panel(load) {
  const data={enaho:{},epen:{}};
  await load('mobility',({period,area,group,key,value,bases,num,lower,upper})=>{
    const [source,sample]=group.split('_');
    if(sample!=='total'||area!==(source==='epen'?'month':'quarter'))return;
    const total=branch(data[source],period,'quarter','total');
    if(/^o2_d[1-6]$/.test(key)){
      const origin=(total.rows??=[null,{rates:[]}])[1];
      put(origin.rates,+key.at(-1)-1,value===''?null:number(value,9));
    } else if(key==='wageIF_raw'||key==='wageIF_adjusted'){
      const model=branch(total,'profiles','wageIF','model');
      if(key==='wageIF_raw')put(model,'raw',number(value,6));
      else{
        put(model,'adjusted',number(value,6));
        Object.assign(model,{low:number(lower,6),high:number(upper,6),
                            movers:number(bases),stayers:number(num)});
      }
    }
  });
  return data;
}

async function national(load) {
  const poor={},age={},sub={};
  await load('poverty',({period,group,key,value})=>{
    if((group==='all'||group==='informal') && (key==='poor'||key==='total'))
      put(branch(poor,period,group),key,number(value,8));
  },true);
  await load('profiles',({period,group,key,num})=>{
    if(!group.startsWith('age.all.')||!/^population\.[0-6]$/.test(key))return;
    const band=branch(age,period,'00','total','all',group.slice('age.all.'.length));
    // El numerador se expresó en puntos porcentuales en el cuadro de origen.
    put(band.people??=[],+key.at(-1),number(number(num)/100,6));
  },true);
  await load('underemployment',({period,group,key,num,den})=>{
    if(group==='pea'||!['income','hours'].includes(key))return;
    const cell=branch(sub,period,group);
    const workers=number(den,6);
    assert.equal(cell.workers??=workers,workers);
    put(cell,key,{people:number(num,6)});
  },true);
  const levels=rows=>({years:Object.keys(rows),data:{'00':{total:rows}}});
  return {poverty:levels(poor),ageProfiles:{states:STATES,data:age},underemployment:levels(sub)};
}

async function series(load,topic) {
  const table={},dates={};
  await load(topic,({period,code,area,group,key,value,flag})=>{
    const freq=period.includes('Q')?'quarter':'annual';
    (dates[freq]??=new Set()).add(period);
    const cells=branch(table,freq,group,code,area,key);
    assert(value!==''||flag,'Nivel sin marca de reserva');
    put(cells,period,[value===''?null:number(value,8),null,null,null,flag]);
  });
  const result={};
  for(const [freq,{all,...ages}] of Object.entries(table)){
    const periods=Array.from(dates[freq]).sort();
    for(const sample of [all,...Object.values(ages)])
      for(const region of Object.values(sample))
        for(const area of Object.values(region))
          for(const [key,points] of Object.entries(area))area[key]=ordered(points,periods);
    result[freq]={periods,data:all,ages};
  }
  return result;
}

async function thresholds(load) {
  const data={},national={},groups={};
  await load('prices',({period,group,key,value})=>{
    if(group==='survey'&&key==='national')put(national,period,number(value));
  });
  await load('earnings',({period,group,key,value})=>{
    if(!group.startsWith('all.')||!key.startsWith('rmv.'))return;
    const rmv=branch(data,period,group.slice(4),'rmv');
    const [,field,point]=key.split('.');
    if(field==='below')put(rmv,field,number(value));
    if(field==='cdf'||field==='density')
      put(rmv[field]??=[],+point,number(value,field==='cdf'?6:5));
  },true);
  await load('deciles',({period,group,key,value})=>{
    assert.equal(period,'2025');
    const [p,field]=key.split('_');
    const cuts=branch(groups,group).cuts??=[];
    put(cuts[+p.slice(1)/10-1]??={},field,number(value,field==='cents'?undefined:6));
  });
  return {minimumReference:{survey:{national}},deciles:{groups},
    earnings:{years:Object.keys(data),groups:GROUPS,data:{'00':{total:data}}}};
}

async function imr(load) {
  const levels={},estimates={};
  await load('imr',({period,group,key,value})=>{
    if(key!=='official'&&key!=='estimate')return;
    const table=key==='official'?levels:estimates;
    put(table[group]??=[],+period.at(-1)-1,number(value,key==='official'?undefined:9));
  });
  return {year:2024,levels,estimates:{2025:{year:2025,levels:estimates}}};
}

async function payroll(load) {
  const hires={},wages={};
  await load('payroll',({period,group,key,value,flag})=>{
    if(group==='contracts'){
      // Mantener la reserva. El numerador interno nunca sustituye a la estimación.
      assert(!flag,'Revisar reserva en contratos nacionales de '+period);
      const count=number(value);
      assert(Number.isSafeInteger(count)&&count>=0);
      put(branch(hires,period),key,count);
    } else if(group==='nacional'&&['mean','median','meanReal','medianReal'].includes(key))
      put(branch(wages,key),period,number(value));
  });
  const periods=Object.keys(wages.mean).sort();
  const nacional={};
  for(const [key,series] of Object.entries(wages))nacional[key]=ordered(series,periods);
  const records=Object.keys(hires).sort().map(month=>({month,...hires[month]}));
  return {payrollContracts:records,payrollTrends:{periods,groups:{nacional}}};
}

async function exposure(load) {
  const events={};
  await load('exposure',({period,code,area,group,key,value})=>{
    const id=period+'.'+area;
    const event=events[id]??={effective:period,variant:area,regions:{},bySector:{}};
    if(group==='regions' && /^(firms|jobs)(NoPart)?$/.test(key)){
      put(branch(event.regions,code),key,number(value));
      return;
    }
    const part=/^bySector\.(\d+(?:-\d+)*)\.(all|noPart)$/.exec(group);
    if(!part)return;
    const cell=branch(event.bySector,code,part[1],part[2]);
    if(['firms','jobs','payShare'].includes(key))
      put(cell,key,number(value,key==='payShare'?8:6));
    else if(/^(benchmark|between)\.(bill|below)(Pooled)?$/.test(key)){
      const [rule,metric]=key.split('.');
      put(branch(cell,rule),metric,number(value,6));
    }
  });
  for(const event of Object.values(events)){
    assert.equal(Object.keys(event.bySector).length,26);
    for(const [code,parts] of Object.entries(event.bySector)){
      // Igual orden que payroll_industries.csv, con el grupo residual al final.
      const order=key=>key.includes('-')?Infinity:Number(key);
      const ids=Object.keys(parts).sort((a,b)=>order(a)-order(b));
      assert(ids.filter(k=>k.includes('-')).length<=1,code);
      event.bySector[code]=ids.map(id=>parts[id]);
    }
  }
  return {events:Object.values(events)};
}

async function benchmark(load) {
  const sets={
    grouped:['primary','manufacture','construction','commerce','businessFinance','care','personal'],
    detail:['agro','mining','manufacture','energy','construction','commerce','hotels','transport',
            'finance','services','education','health','other']
  };
  const data={};
  await load('benchmark',({period,code,group,key,value,flag})=>{
    if(group.includes('.')||!['enaho','epen','puestos','personas','stable'].includes(key))return;
    const survey=key==='enaho'||key==='epen';
    put(branch(data,code,period,group),key,survey?(flag?null:[number(value,8)]):number(value));
  });
  for(const years of Object.values(data))for(const [year,branches] of Object.entries(years)){
    for(const name of ['ALL',...sets.grouped,...sets.detail]){
      const keys=['puestos','personas','enaho','epen'];
      if(['2023','2024'].includes(year))keys.push('stable');
      for(const k of keys)assert(Object.hasOwn(branches[name],k),[year,name,k].join('/'));
    }
    assert(Number.isFinite(branches.unknown.puestos));
  }
  return {data,sets};
}

function validate(rows,surveysOnly) {
  // Número de niveles por módulo de la edición. Estos totales incluyen las
  // observaciones reservadas y todas las frecuencias que se mostrarán juntas.
  const counts={mobility:21,wages:2,poverty:13,age:195,under:6,series:138414,
                wageIndex:20,threshold:2379,decile:36,imr:56};
  if(!surveysOnly)Object.assign(counts,{contracts:71,series:138702,shares:3788,benchmark:836});
  const seen=new Set();
  for(let i=1;i<rows.length;i++){
    const row=rows[i],kind=row[3],key=row.slice(0,5).join('/');
    assert(!seen.has(key),'Nivel repetido '+key);
    seen.add(key);
    counts[kind]--;
    // Las series y comparaciones pueden tener celdas reservadas. Las bajas
    // del primer mes no tienen stock previo en el cuadro de altas.
    if(kind==='series'||kind==='benchmark'||kind==='mobility')continue;
    const width={wages:6,poverty:3,age:7,under:3,wageIndex:4,threshold:5,decile:12,
                 imr:2,shares:9,contracts:row[0]==='2020-02'?5:6}[kind];
    for(let j=0;j<width;j++)assert(Number.isFinite(row[j+5]),'Falta un nivel de '+key);
  }
  for(const [key,missing] of Object.entries(counts))
    assert.equal(missing,0,'Cobertura incorrecta de '+key);
}

export async function fromTables(language,surveysOnly=false) {
  assert(['python','stata'].includes(language),'Indique python o stata');
  const folder=resolve(WORK,language);
  const topics=surveysOnly ? SURVEYS : [...SURVEYS,...PLANILLA];
  const files=topics.map(name=>resolve(folder,name+'.csv'));
  const missing=files.filter(path=>!existsSync(path));
  assert(!missing.length,'Faltan cuadros de '+language+'\n'+missing.join('\n'));
  const spec=read(resolve(WORK,'../spec/keys.csv')).trim().split(/\r?\n/).slice(1);
  const sizes=Object.fromEntries(spec.map(line=>line.split(',')));
  const sources={};
  const load=async(name,store,national)=>{
    sources[name]=await scan(resolve(folder,name+'.csv'),+sizes[name],store,national);
  };
  const data={surveysOnly,mobility:await panel(load),...await national(load),
              trends:await series(load,'trends'),history:await series(load,'history'),
              ...await thresholds(load),imr:await imr(load)};
  if(!surveysOnly)Object.assign(data,await payroll(load),
                               {exposure:await exposure(load),benchmark:await benchmark(load)});
  const {rows,text}=inputs(null,data);
  validate(rows,surveysOnly);
  return {rows,text,sources};
}

function programs(language) {
  const script=language==='stata'?'stata/18_browser.do':'python/18_browser.py';
  const files=[script,'checks/browser_tables.mjs','checks/browser_inputs.mjs','spec/keys.csv'];
  return Object.fromEntries(files.map(file=>[file,digest(read(resolve(WORK,'..',file)))]));
}

async function prepare(language,surveysOnly) {
  const folder=resolve(WORK,language);
  assert(existsSync(folder),'Prepare primero los cuadros de '+language);
  selectSource(language,'pending');
  const {rows,text,sources}=await fromTables(language,surveysOnly);
  const path=resolve(folder,'browser_inputs.csv');
  const mode=surveysOnly?'surveys':'tables';
  const record={run:randomUUID(),language,mode,sources,levels:digest(text),code:programs(language)};
  writeFileSync(path+'.tmp',text);
  renameSync(path+'.tmp',path);
  writeFileSync(resolve(folder,'browser_inputs.json'),JSON.stringify(record));
  selectSource(language,mode);
  console.log(rows.length-1,'niveles',surveysOnly?'(solo encuestas)':'',path,record.levels);
}

async function fingerprint(path) {
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(path))hash.update(chunk);
  return hash.digest('hex');
}

async function proof(language,publication) {
  const path=file=>resolve(WORK,language,file);
  const mode=read(path('browser_source.txt')).trim();
  assert(mode==='tables'||(!publication&&mode==='surveys'),
         'Se requieren cuadros propios completos de '+language);
  const record=JSON.parse(read(path('browser_inputs.json')));
  assert.deepEqual(JSON.parse(read(path('browser_run.json'))),record,
                   'Falta calcular el visor con los niveles actuales de '+language);
  assert.equal(record.mode,mode);
  assert.equal(record.language,language);
  assert.deepEqual(record.code,programs(language),'Cambiaron los programas del visor');
  const topics=mode==='surveys'?SURVEYS:[...SURVEYS,...PLANILLA];
  assert.deepEqual(Object.keys(record.sources).sort(),[...topics].sort());
  for(const topic of topics)
    assert.equal(await fingerprint(path(topic+'.csv')),record.sources[topic],
                 'Cambió '+language+'/'+topic+'.csv');
  assert.equal(await fingerprint(path('browser_inputs.csv')),record.levels,'Cambiaron los niveles');
  return {...record,output:await fingerprint(path('browser.csv'))};
}

// El sello se genera al terminar 18_browser y vuelve a comprobarse en la edición.
async function seal(language) {
  const record=await proof(language,false);
  const path=resolve(WORK,language,'browser_proof.json');
  writeFileSync(path,JSON.stringify(record));
  console.log(language,record.mode,'browser.csv',record.output);
}

export async function checkPublication(language,expected) {
  const folder=resolve(WORK,language);
  const record=await proof(language,true);
  assert.deepEqual(JSON.parse(read(resolve(folder,'browser_proof.json'))),record,
                   'La tabla del visor no coincide con el cálculo de '+language);
  // La presentación se exporta desde Python. Ambas bases deben coincidir con
  // sus niveles, incluso en las columnas auxiliares que no se ven en cada gráfico.
  const rows=read(resolve(folder,'browser_inputs.csv')).trimEnd().split(/\r?\n/);
  assert.equal(rows.shift(),expected[0].join(','));
  assert.equal(rows.length,expected.length-1);
  const byKey=new Map();
  for(const line of rows){
    const row=line.split(',');
    byKey.set(row.slice(0,5).join(','),row);
  }
  for(let i=1;i<expected.length;i++){
    const row=expected[i],key=row.slice(0,5).join(','),own=byKey.get(key);
    assert(own&&own.length===row.length,'Falta '+key+' en '+language);
    for(let j=5;j<row.length;j++){
      const target=row[j],got=own[j]===''?null:Number(own[j]);
      if(target==null)assert.equal(got,null,key);
      else assert(Number.isFinite(got)&&Math.abs(target-got)<=1e-6+Math.abs(target)*1e-10,
                  'Nivel distinto en '+language+' '+key+' columna '+(j+1));
    }
    byKey.delete(key);
  }
  assert.equal(byKey.size,0);
}

if (process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const [language,option,...rest]=process.argv.slice(2);
  assert(!rest.length&&[undefined,'--surveys','--seal'].includes(option),
         'Uso: node replication/checks/browser_tables.mjs python|stata [--surveys|--seal]');
  assert(['python','stata'].includes(language),'Indique python o stata');
  if(option==='--seal')await seal(language);
  else await prepare(language,option==='--surveys');
}
