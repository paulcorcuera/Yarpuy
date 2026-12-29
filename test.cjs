// --assets-only runs cross-platform. The complete Windows browser test needs Playwright and Chrome.
const {spawn,execFileSync} = require('node:child_process');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const publicDir = path.join(__dirname,'public');
const data = require('./public/data.json').datasets;
const base = 'http://127.0.0.1:18765/';
const assets=['levels.json','levels.js','benchmark.json','benchmark.js','jointLima.json','surveyBreakdown.json','compareSurveys.js','serviceComparison.js','minimumReference.json','changes.js','payrollTrends.json','figures.js','methods.js','growth.json','perspective.js','perspective.css','incomeGroups.json','imr.json','deciles.json','home.js','piura.json','yarpuy.css','market.js','market.json','favicon.svg','mobility.js','mobility.json','mobility.css','app.js','atlas.css','atlas.js','data.json','fonts/Montserrat-Regular.ttf','fonts/Montserrat-SemiBold.ttf',
  'facts.js','factsData.js','factsMarkdown.js','facts.css','hechos/es.md','hechos/en.md','payrollContracts.json',
  'businesses.js','businesses.json','salariedSize.json','payrollCreation.json','netEarnings.json','earningsCdf.json',
  'pensions.js','pensions.json',
  'workerTransitions.js','workerTransitions.json',
  'workerEvents.js','workerEvents.json',
  'pageCopy.js','textos/es.md','textos/en.md',
  'surveyGaps.js','surveyGaps.css','surveyGaps.json','surveyControls.json',
  'variance.js','variance.css','variance.json',
  'gender.js','gender.css','gender.json',
  'profiles.js','profiles.css','ageProfiles.json','workHours.json',
  'contributions.js','contributions.css','contributions.json','surveyContributions.js','surveyContributions.json',
  'LICENSE.txt','fonts/OFL.txt','github.svg','index.html','labels.js','marca.svg','perfiles-departamentales.pdf','style.css','territories.js',
  'panels.js','panels.css','trends.json','earnings.json','boundaries.json','exposure.json','exposure.js','exposure.css','history.json',
  'employmentDetails.js','employmentDetails.css','poverty.js','poverty.css','underemployment.json','poverty.json','transitions.json'].sort();
const payrollSourceUrl='https://www.datosabiertos.gob.pe/dataset/puestos-de-trabajo-registrados-en-el-sector-formal-asalariado-privado-periodo-primer-0';
const packaged=fs.readdirSync(publicDir,{recursive:true,withFileTypes:true})
  .filter(f=>!f.isDirectory()).map(f=>{ assert(f.isFile(), 'Expected a regular file: '+f.name); return path.relative(publicDir,path.join(f.parentPath,f.name)).replaceAll('\\','/'); });
assert.deepEqual(packaged.sort(),assets);
const ccBy='https://creativecommons.org/licenses/by/4.0/';
const repository='https://github.com/paulcorcuera/Yarpuy';
const sourceRepos=['ENAHO-Peru','EPEN-Peru','PLAME-Peru-public'].map(name=>'https://github.com/paulcorcuera/'+name);
const mitText=file=>fs.readFileSync(file,'utf8').replace(/\r\n/g,'\n');
assert.equal(mitText(path.join(publicDir,'LICENSE.txt')),mitText(path.join(__dirname,'LICENSE')));
assert.match(mitText(path.join(publicDir,'LICENSE.txt')),/^MIT License\n\nCopyright \(c\) 2026 Paul J\. Corcuera\n/);
const {about}=require('./public/market.js');
const {methods}=require('./public/methods.js');
const {copy,setPageCopy}=require('./public/pageCopy.js');
for(const language of [0,1]){
  const lang=language?'en':'es',local=(es,en)=>language?en:es;
  const source=mitText(path.join(publicDir,'textos',lang+'.md'));
  const marker='<!-- employment.intro -->';
  const draft=source.replace(marker,marker+'\n**Test** <b> & *a* [Home](#inicio)\n\n- x\n- y\n\n');
  setPageCopy(lang,draft.replaceAll('\n','\r\n'));
  const rendered=copy(local,'employment.intro');
  assert(rendered.includes('<strong>Test</strong> &lt;b&gt; &amp; <em>a</em> <a href="#inicio">Home</a>'));
  assert(rendered.includes('<ul><li>x</li><li>y</li></ul>'));
  for(const bad of [source+'\n'+marker,source.replace(marker,''),source.replace('{{planilla}}',''),source+'\n<!-- typo.intro -->']){
    assert.throws(()=>setPageCopy(lang,bad));
    assert.equal(copy(local,'employment.intro'),rendered);
  }
  setPageCopy(lang,source);
  const html=about((...variants)=>variants[language]);
  for(const url of [ccBy,'./LICENSE.txt','./fonts/OFL.txt'])assert(html.includes('href="'+url+'"'),url);
  assert(html.includes(language?'Reuse and attribution':'Cómo reutilizar y citar'));
  const guide=methods((...variants)=>variants[language]);
  assert(guide.includes(language?'GitHub repositories':'Repositorios en GitHub'));
  for(const url of sourceRepos)assert(guide.includes('href="'+url+(language?'#english':'#español')+'"'),url);
}
for (const asset of assets) {
  if(!/\.(js|css|html|svg|json|md)$/.test(asset))continue;
  let content=fs.readFileSync(path.join(publicDir,asset),'utf8');
  if(asset.endsWith('.svg'))content=content.replace('xmlns="http://www.w3.org/2000/svg"','');
  if(asset==='index.html'){
    assert(content.includes('href="'+repository+'"'));
    content=content.replace('href="'+repository+'"','');
  }
  if(asset==='pageCopy.js')content=content.replace(payrollSourceUrl,'');
  if(asset==='variance.js')content=content.replace('https://doi.org/10.3982/ECTA16410','');
  if(asset==='gender.js')content=content.replace('https://doi.org/10.1093/qje/qjv038','');
  if(asset==='contributions.js'){
    for(const source of [
      'https://www.sunat.gob.pe/legislacion/oficios/2007/oficios/i0032007.htm',
      'https://orientacion.sunat.gob.pe/3290-07-principales-conceptos-gravados-con-el-aporte-a-la-onp',
      'https://www.sbs.gob.pe/sistema-privado-de-pensiones/deberes-y-derechos-del-afiliado',
      'https://busquedas.elperuano.pe/dispositivo/NL/2328060-1',
      'https://busquedas.elperuano.pe/dispositivo/NL/2249422-1',
      'https://www3.congreso.gob.pe/Docs/DGP/DIDP/files/ley_30003.pdf'
    ])content=content.replace("'"+source+"'","''");
  }
  if(asset==='pensions.js')content=content.replace('https://hdl.handle.net/10986/43535','').replace('https://reproducibility.worldbank.org/catalog/330','');
  if(asset==='methods.js'){
    for(const url of sourceRepos)content=content.replace("'"+url+"'","''");
  }
  if(asset==='market.js')content=content.replace(ccBy,'').replace('https://repositorio.minedu.gob.pe/handle/20.500.12799/11159','').replace('https://bdpi.cultura.gob.pe/pueblos/quechuas','');
  assert(!/Dropbox|Users[\\/]|\.dta|Comisi[oó]n|UUID_|codperso|conglome,|https?:\/\/|api[_-]?key|password/i.test(content),asset);
}
// Reconcile packaged aggregates independently of the external survey and payroll files.
const near=(v,w,tol=1e-5)=>assert(Math.abs(v-w)<tol, v+' differs from '+w);
const workerProfiles=require('./public/workerTransitions.json');
const workerEvents=require('./public/workerEvents.json');
const workerFlows=['informal:formal','formal:informal','wage:independent','independent:wage',
  'wageInformal:wageFormal','wageFormal:wageInformal','wageInformal:independent','independent:wageInformal'];
for(const [survey,first] of [['enaho',2007],['epen',2022]]){
  assert.equal(Object.keys(workerProfiles[survey]).length,2025-first);
  const origin=workerEvents.origin[survey],gap=workerEvents.gap[survey];
  assert.deepEqual(Object.keys(gap).sort(),Object.keys(origin).sort());
  assert.deepEqual(Object.keys(origin).sort(),Object.keys(workerEvents[survey]).sort());
  for(const [year,studies] of Object.entries(workerEvents[survey])){
    assert.deepEqual(Object.keys(gap[year]).sort(),Object.keys(studies).sort());
    assert.deepEqual(Object.keys(origin[year]).sort(),Object.keys(studies).sort());
    for(const [flow,points] of Object.entries(studies)){
      const shares=origin[year][flow],central=points.find(p=>p.t===0);
      const coefficients=gap[year][flow];
      assert.deepEqual(coefficients.map(p=>p.t),shares.map(p=>p.t));
      assert.deepEqual(shares.map(p=>p.t),shares.map((_,i)=>shares[0].t+i));
      if(survey==='epen')assert.deepEqual(shares.map(p=>p.t),[-1,0]);
      for(const [i,p] of shares.entries()){
        const g=coefficients[i];
        assert.equal(g.pairs,p.pairs);
        assert.deepEqual([g.movers,g.stayers],[p.movers.n,p.stayers.n]);
        assert(g.clusters>=Math.max(p.movers.clusters,p.stayers.clusters)&&
          g.clusters<=p.movers.clusters+p.stayers.clusters);
        if(p.t===-1||p.t===0){
          const fixed=p.t===-1?0:-100;
          assert.deepEqual([g.estimate,g.se,g.lower,g.upper],[fixed,0,fixed,fixed]);
        }else{
          assert(g.se>0);
          near(g.lower,g.estimate-1.95996398454*g.se);
          near(g.upper,g.estimate+1.95996398454*g.se);
        }
        assert(p.t>=-3&&p.t<=2);
        if(year==='pooled')assert.equal(p.pairs,points.find(q=>q.t===p.t).pairs);
        else assert(+year+1+p.t>=first&&+year+1+p.t<=2025);
        for(const arm of ['movers','stayers']){
          const {n,estimate,se,lower,upper,clusters}=p[arm];
          assert(n>=100&&n<=central[arm]&&clusters>=30&&clusters<=n);
          if(p.t===-1||p.t===0){
            const fixed=p.t===-1||arm==='stayers'?100:0;
            assert.deepEqual([n,estimate,se,lower,upper],[central[arm],fixed,0,fixed,fixed]);
          }else{
            assert(se>0&&0<estimate&&estimate<100);
            near(lower,Math.max(0,estimate-1.95996398454*se));
            near(upper,Math.min(100,estimate+1.95996398454*se));
          }
        }
      }
      for(const t of [-1,0])assert(shares.some(p=>p.t===t));
    }
  }
  const {pooled,...individual}=workerEvents[survey];
  assert.deepEqual(Object.keys(pooled).sort(),[...workerFlows].sort());
  assert.deepEqual(Object.keys(individual),Object.keys(workerProfiles[survey]));
  for(const flow of workerFlows){
    const series=pooled[flow];
    assert.deepEqual(series.map(p=>p.t),survey==='enaho'?[-3,-2,-1,0,1,2]:[-1,0]);
    for(const p of series){
      const n=Object.keys(individual).filter(y=>+y+1+p.t>=first&&+y+1+p.t<=2025).length;
      assert.equal(p.pairs,n);
      assert(Math.min(p.movers,p.stayers)>=100&&p.clusters>=30);
      if(p.t===-1)assert.deepEqual([p.estimate,p.se,p.lower,p.upper],[0,0,0,0]);
      else assert(p.se>0);
      near(p.upper-p.estimate,1.95996398454*p.se);
      near(p.estimate-p.lower,1.95996398454*p.se);
    }
    const center=series.find(p=>p.t===0);
    const years=Object.values(individual).flatMap(d=>d[flow]||[]).filter(p=>p.t===0);
    const sum=k=>years.reduce((total,p)=>total+p[k],0);
    if(years.length===center.pairs){
      near(center.estimate,sum('estimate')/years.length);
      assert.equal(center.movers,sum('movers'));
      assert.equal(center.stayers,sum('stayers'));
    }else{
      assert.equal(survey+':'+flow,'enaho:wageFormal:wageInformal');
      assert.equal(center.movers-sum('movers'),86);
    }
  }
  for(let year=first;year<2025;year++){
    const groups=workerProfiles[survey][year],events=workerEvents[survey][year];
    assert.equal(Object.keys(groups).length,14);
    for(const flow of workerFlows){
      const origin=flow.split(':')[0],m=groups[flow],s=groups[origin+':'+origin];
      for(const group of [m,s]){
        assert(group.n>=100&&group.age.value>=14&&group.hours.value<=168);
        assert.equal('married' in group,survey==='enaho');
        assert(group.secondary.n===group.higher.n&&group.higher.value<=group.secondary.value);
        for(const [key,stat] of Object.entries(group)){
          if(key==='n')continue;
          assert(stat.n<=group.n&&stat.n>=100&&stat.value>=0);
          if(!['age','hours'].includes(key))assert(stat.value<=100);
        }
      }
      const points=events[flow];
      if(survey==='enaho'&&year===2009&&flow==='wageFormal:wageInformal'){
        assert.equal(points,undefined);
        continue;
      }
      if(survey==='epen')assert.deepEqual(points.map(p=>p.t),[-1,0]);
      const ref=points.find(p=>p.t===-1);
      assert.equal(ref.estimate,0);
      assert.equal(ref.se,0);
      assert(points.some(p=>p.t===0));
      for(const p of points){
        assert(p.movers<=m.n&&p.stayers<=s.n&&p.movers>=100&&p.stayers>=100&&p.clusters>=30);
        assert(p.t>=-3&&p.t<=2&&year+1+p.t>=first&&year+1+p.t<=2025);
        near(p.upper-p.estimate,1.95996398454*p.se);
        near(p.estimate-p.lower,1.95996398454*p.se);
      }
    }
  }
}
const payExtra=require('./public/payrollTrends.json');
assert.deepEqual(payExtra.periods,data.payroll.periods);
assert.equal(Object.keys(payExtra.groups).length,49);
for(const [id,g] of Object.entries(payExtra.groups)){
  const monthly=g.posts||data.payroll.groups[id].raw.map(r=>r[0]);
  for(const [resolution,n] of [['annual',12],['quarter',3]]){
    assert.equal(g[resolution].length,72/n);
    g[resolution].forEach((v,i)=>near(v,monthly.slice(n*i,n*(i+1)).reduce((sum,x)=>sum+x,0)/n));
  }
  for(let i=0;i<72;i++){
    assert(g.valid[i]>=1000&&g.valid[i]<=monthly[i]);
    near(g.meanReal[i]/g.mean[i],g.medianReal[i]/g.median[i]);
  }
}
const variance=require('./public/variance.json');
const {varianceShare}=require('./public/variance.js');
function validateVariance(){
  assert.deepEqual(variance.windows.map(w=>[w.start,w.end]),[[2020,2021],[2021,2022],[2022,2023],[2023,2024],[2024,2025]]);
  assert.deepEqual([variance.pooled.start,variance.pooled.end],[2020,2025]);
  assert(variance.probes>=200 && Number.isInteger(variance.seed));
  // The decimal annual-pay selector adds one February in 2021 and removes one in 2022.
  // A check on pooled headcounts alone would miss both changes.
  assert.deepEqual(variance.windows.map(w=>w.samples.all.n),[5603853,5524091,5985776,6198552,6448622]);
  assert.deepEqual(variance.windows.map(w=>w.samples.leaveout.n),[2383458,2324386,2593314,2730496,2881144]);
  assert.equal(variance.pooled.samples.all.n,18038251);
  assert.equal(variance.pooled.samples.leaveout.movers,1489042);
  for(const w of [...variance.windows,variance.pooled]){
    const {samples,fits,mcse}=w;
    assert(samples.all.n>=samples.eligible.n && samples.eligible.n>=samples.largest.n && samples.largest.n>=samples.leaveout.n);
    for(const r of Object.values(samples)){
      assert(r.n>=r.workers && r.workers>=r.movers && r.firms>0 && r.variance>0 && Number.isFinite(r.mean));
      assert(Number.isInteger(r.atCap) && r.atCap>0 && r.atCap<=r.n);
      if(r!==samples.all && w!==variance.pooled)assert.equal(r.n,2*r.workers);
    }
    const {maxLeverage,sketches}=samples.leaveout;
    if(maxLeverage!=null){
      assert(maxLeverage>0&&maxLeverage<1);
      assert(Number.isInteger(sketches)&&sketches>0);
    }
    if(fits.ho){
      assert(Number.isInteger(fits.ho.probes)&&fits.ho.probes>0);
      assert(Number.isFinite(fits.ho.traceMCSE)&&fits.ho.traceMCSE>=0);
    }
    for(const m of ['largest','plugin','kss',...(fits.ho?['ho']:[])]){
      const d=fits[m];
      assert(d.firm>0&&d.worker>0&&d.adjusted>0&&d.total>0);
      near(d.sorting,2*d.covariance,1e-8);
      near(d.total,d.worker+d.firm+d.sorting,1e-8);
      near(d.correlation,d.covariance/Math.sqrt(d.firm*d.worker),1e-8);
      near(d.r2,d.total/d.adjusted,1e-8);
      near(varianceShare(d,'worker'),d.worker/d.adjusted,1e-10);
      near(varianceShare(d,'firm'),d.firm/d.adjusted,1e-10);
      near(varianceShare(d,'sorting'),2*d.covariance/d.adjusted,1e-10);
      near(varianceShare(d,'total'),d.r2,1e-8);
      if(m!=='largest')near(d.adjusted,fits.kss.adjusted,1e-8);
    }
    for(const key of ['worker','firm','covariance','sorting','total'])assert(Number.isFinite(mcse[key])&&mcse[key]>=0);
    near(mcse.sorting,2*mcse.covariance,1e-8);
  }
}
validateVariance();
const gaps=require('./public/surveyGaps.json');
const contrasts=['formal','gender','salaried'], gapStats=['mean','p50p10','p90p10','p90p50','gini'];
assert.equal(gaps.year,2025);
assert(gaps.reps>=499);
for (const c of contrasts){
  const {sample,models}=gaps.contrasts[c];
  for (const d of [sample.a,sample.b]){
    assert(d.people>0 && d.meanPEN>0 && d.p10>0 && d.p10<=d.median && d.median<=d.p90);
    for(const key of ['zeroPct','negativePct','missingPct'])assert(d[key]>=0 && d[key]<100);
  }
  for (const model of ['base','sector']){
    const {stats}=models[model];
    for(const key of ['a','b','gap']){
      near(stats.p90p10[key].value,stats.p90p50[key].value+stats.p50p10[key].value);
    }
    for(const stat of gapStats){
      const r=stats[stat];
      near(r.a.value-r.b.value,r.gap.value);
      near(r.gap.value,models.sector.stats[stat].gap.value);
      if(stat==='gini')assert(r.a.value>=0 && r.a.value<=1 && r.b.value>=0 && r.b.value<=1);
      for(const method of ['standard','reweighted']){
        const d=r.methods[method];
        assert(['ok','caution','withheld'].includes(d.status));
        assert(d.status==='ok'||d.flags.length);
        if(d.status==='withheld'){
          assert.equal(d.blocks.length,0);
          for (const key of ['composition','structure'])for(const f of ['value','se','lo','hi'])assert.equal(d[key][f],null);
          continue;
        }
        near(d.composition.value+d.structure.value,r.gap.value,1e-9);
        if(stat==='mean'){
          const ratio=Math.exp(r.a.value)/Math.exp(r.b.value);
          near(100*Math.expm1(r.gap.value),100*(ratio-1),1e-9);
          near(Math.exp(d.composition.value)*Math.exp(d.structure.value),ratio,1e-9);
        }
        const keys=d.blocks.map(b=>b.key);
        assert.equal(keys.length,new Set(keys).size);
        assert.equal(keys.includes('sector'),model==='sector');
        assert.equal(keys.includes('sex'),c!=='gender');
        assert.equal(keys.includes('errors'),method==='reweighted');
        for(const key of ['composition','structure']){
          near(d[key].value,d.blocks.reduce((sum,block)=>sum+block[key].value,0));
          for(const row of [d,...d.blocks])assert(Number.isFinite(row[key].value)&&row[key].lo<=row[key].hi&&row[key].se>=0);
        }
      }
    }
  }
}
const gender=require('./public/gender.json');
const main=gender.results.main;
for(const fit of Object.values(gender.results)){
  near(fit.men.meanLog-fit.women.meanLog,fit.gap);
  near((fit.maleSchedule+fit.femaleSchedule)/2,fit.sorting);
  near(fit.sorting+fit.remainder,fit.gap);
  for(const sex of [fit.men,fit.women])assert(sex.payments>=sex.workers&&sex.workers>=sex.movers);
}
assert.equal(gender.bins.reduce((total,bin)=>total+bin.firms,0),main.firms);
assert.equal(main.men.payments+main.women.payments,10507236);
assert.equal(gender.split.firms,17922);
near(main.sorting,0.06406509749679984,1e-9);
const market=require('./public/market.json');
const mobility=require('./public/mobility.json');
for(const [source,n] of [['enaho',18],['epen',3]]){
  assert.equal(Object.keys(mobility[source]).length,n);
  for(const pair of Object.values(mobility[source]))for(const slice of Object.values(pair)){
    for(const group of Object.values(slice)){
      assert(group.n<=group.linked&&group.linked<=group.base);
      for(const row of group.rows)if(row){
        const visible=row.rates.filter(Number.isFinite);
        assert(visible.every(x=>x>=0&&x<=100));
        near(visible.reduce((x,y)=>x+y,0)+(row.pooled||0),100,.0001);
      }
    }
  }
}
for(const year of Object.values(market.data))for(const region of Object.values(year))
  for(const area of Object.values(region))for(const row of [...area.mix,...area.within])if(row){
    near(row[0].reduce((a,b)=>a+b,0),100);
    assert(row[2]>=30&&row[3]>0);
  }
const pay=market.earnings.groups.nacional;
for(const [i,row] of pay.workers.entries()){
  near(row[0]+row[1]+row[2],row[3]);
  for(const key of ['lima_mean','national_mean']){
    const means=pay[key][i];
    if(i<6&&key==='national_mean')assert.equal(means,null);
    else near(means.slice(0,3).reduce((s,v,j)=>s+v*row[j],0)/row[3],means[3]);
  }
}
const monthly=market.minimum.groups.nacional;
assert.equal(monthly.lima[55][0],675);
assert.equal(monthly.national.filter(Boolean).length,168);
for(const series of Object.values(monthly))assert.deepEqual(series.at(-1),[1130,1130]);
const historical=require('./public/history.json').annual;
const trends=require('./public/trends.json');
const earnings=require('./public/earnings.json');
for(const [sample,n,count] of [[historical,13,26],[trends.annual,4,25],[trends.quarter,16,25]]){
  assert.equal(sample.periods.length,n);
  assert.equal(Object.keys(sample.data).length,count);
  for(const territory of Object.values(sample.data)){
    for(const area of ['total','urban']){
      const d=territory[area];
      for(const key of ['informal','ocupacion','acceso','secundaria','informal_independiente','informal_asalariado'])assert.equal(d[key].length,n);
      for(let i=0;i<n;i++){
        assert(d.secundaria[i][0]>0&&d.secundaria[i][0]<100);
        if(sample!==historical)for(const k of ['ingreso_principal','ingreso_secundario']){
          assert(d[k][i][0]>0||d[k][i][4]&&d[k][i][0]==null);
        }
        near(d.acceso[i][0],d.ocupacion[i][0]*(1-d.informal[i][0]/100));
        let statusShare=0;
        for(const group of ['asal_formal','asal_informal','independiente']){
          const row=d['s_'+group][i];
          assert(row[0]>=0&&row[0]<=100);
          statusShare+=row[0];
          if(sample===trends.quarter)assert.equal(row[3],null);
          else near(row[0],100*d['n_'+group][i][0]/d.empleados[i][0]);
        }
        assert(statusShare<=100.00001);
        for(const k of ['n_asal_formal','n_asal_informal','n_independiente','n_secundaria']){
          if(sample===trends.quarter)assert(!d[k]);
          else assert(d[k][i][0]>0&&d[k][i][0]<=d.empleados[i][0]);
        }
        if(sample===trends.quarter){assert(!d.empleados);assert.equal(d.informal[i][3],null);}
        else {
          near(d.empleados[i][0],d.formales[i][0]+d.informales[i][0]);
          near(d.informal[i][3],d.empleados[i][0]);
          near(d.ocupacion[i][3]*d.ocupacion[i][0]/100,d.empleados[i][0],.01);
        }
      }
    }
  }
}
for(const code of Object.keys(earnings.data))for(const area of ['total','urban']){
  for(const [i,y] of earnings.years.entries()){
    const g=earnings.data[code][area][y];
    const d=historical.data[code][area];
    const employees=g.formal.workers+g.informal.workers;
    near(100*g.informal.workers/employees,d.informal_asalariado[i][0]);
    for(const cell of Object.values(g)){
      near(cell.female+cell.male,100);
      assert(cell.positiveWorkers<=cell.workers && cell.positiveWorkers>0 && !('n' in cell));
      assert(cell.secondary>=cell.higher && cell.rmv.below>=0 && cell.rmv.below<=100);
      for(const unit of Object.keys(earnings.scales)){
        const {density,mean,median,tail}=cell[unit];
        assert(density.length===61 && density.every(n=>Number.isFinite(n)&&n>=0));
        assert(mean>0 && median>0 && tail>=0 && tail<=100);
      }
    }
  }
}
const profiles=require('./public/ageProfiles.json');
for(const frequency of ['annual','quarter'])for(const age of ['young','adult']){
  const block=trends[frequency];
  for(const region of Object.values(block.ages[age]))for(const d of Object.values(region)){
    for(const [i] of block.periods.entries()){
      const value=k=>d[k][i][0];
      if(['ocupacion','participacion','desempleo'].every(k=>value(k)!=null)){
        near(value('ocupacion'),value('participacion')*(1-value('desempleo')/100));
      }
      if(frequency==='quarter')assert.equal(d.horas[i][3],null);
      else if(value('empleados')!=null){
        near(value('empleados'),d.ocupacion[i][3]*value('ocupacion')/100,.01);
        for(const k of ['asal_formal','asal_informal','independiente']){
          if(value('n_'+k)!=null)near(value('s_'+k),100*value('n_'+k)/value('empleados'));
        }
      }
    }
  }
}
const hoursByGroup=require('./public/workHours.json').data;
for(const [i,y] of earnings.years.entries())for(const code in earnings.data)for(const area of ['total','urban']){
  const profilesByAge=profiles.data[y][code][area].all;
  const hours=hoursByGroup[y][code][area];
  for(const basis of Object.values(hours))for(const cell of Object.values(basis)){
    if(!cell)continue;
    assert(cell.mean>=0&&cell.mean<=168&&cell.median>=0&&cell.median<=168);
    assert(cell.workers>0&&cell.mass.length<=169&&cell.mass.every(v=>v>=0));
    near(cell.mass.reduce((a,b)=>a+b,0),100,.001);
  }
  for(const age of ['all','young','adult']){
    const series=(age==='all'?historical.data:historical.ages[age])[code][area];
    const totals=(age==='all'?earnings.data:earnings.ages[age])[code][area][y];
    for(const g of Object.values(totals)){
      if(!g?.rmv)continue;
      const {cdf,tail,below}=g.rmv;
      assert.equal(cdf.length,61);
      assert(cdf[0]===0&&cdf.every((v,j)=>!j||v>=cdf[j-1]));
      assert(cdf[10]+1e-6>=below);
      near(cdf[60]+tail,100);
    }
    if(age==='all')continue;
    const {people}=profilesByAge[age];
    const pop=people.reduce((sum,n)=>sum+n,0),work=pop-people[4]-people[5];
    near(pop,series.ocupacion[i][3]);
    near(work,series.empleados[i][0]);
    for(const [k,g] of earnings.groups.entries()){
      if(totals[g])near(people[k],totals[g].workers);
    }
    near(100*people[0]/work,series.s_asal_formal[i][0]);
  }
}
near(hoursByGroup['2025']['00'].total.all.men.mean,46.001497);
near(hoursByGroup['2025']['00'].total.all.women.median,40);
const exposure=require('./public/exposure.json');
assert.equal(exposure.events.length,3);
const rmvChecks={
  '2025-01/calendar':[8.203544,5.145105,2318795,281840],
  '2022-05/calendar':[10.526023,4.943378,2145645,260798],
  '2022-05/prior3':[10.396407,4.901489,2146315,262129]
};
for(const event of exposure.events){
  const alt=event.between['00'];
  assert.deepEqual([event.regions['00'].bill,alt.bill,alt.belowJobs,alt.exposedFirms],
    rmvChecks[event.effective+'/'+event.variant]);
  for(const [code,ref] of Object.entries(event.regions)){
    checkSizeGroups(event,code);
    checkSectorGroups(event,code);
    const band=event.between[code];
    for(const s of ['','NoPart']){
      for(const k of ['firms','jobs','belowOldJobs','atOldJobs'])assert.equal(band[k+s],ref[k+s]);
      assert.equal(band['belowJobs'+s],ref['belowJobs'+s]-ref['belowOldJobs'+s]);
      near(band['below'+s]+ref['belowOld'+s],ref['below'+s]);
      for(const k of ['exposedFirms','bill','billPooled'])assert(band[k+s]<=ref[k+s]);
      assert(band['billExposed'+s]<=100*(event.new/event.old-1)+1e-6);
    }
  }
  assert.equal(event.months.length,3);
  checkExposure(event.regions);
  checkExposure(event.between);
}
function checkSizeGroups(event,code){
  const {bands,detail}=event.bySize[code],ref=event.regions[code],sens=event.between[code];
  assert.equal(bands[0].upper,10);
  assert.equal(detail.at(-1).upper,10);
  if(code==='00'){
    assert.deepEqual(bands.map(b=>b.upper),[10,50,100,500,null]);
    assert.deepEqual(detail.map(b=>b.upper),[1,5,10]);
    if(event.variant==='calendar'){
      const v=bands[0].all;
      const [firms,share,base,alt,pooled]=event.effective==='2025-01'
        ? [331464,12.83388620,8.93063765,5.64962724,3.28945303]
        : [300881,13.56558371,11.44755705,5.38657551,3.29576681];
      assert.equal(v.firms,firms);
      near(v.payShare,share);
      near(v.benchmark.bill,base);
      near(v.between.bill,alt);
      near(v.between.billPooled,pooled);
    }
  }
  for(const rows of [bands,detail.concat(bands.slice(1))]){
    assert.equal(rows[0].lower,0);
    assert.equal(rows.at(-1).upper,null);
    rows.slice(1).forEach((row,i)=>assert.equal(row.lower,rows[i].upper));
    for(const [sample,s] of [['all',''],['noPart','NoPart']]){
      const parts=rows.map(r=>r[sample]);
      const sum=fn=>parts.reduce((acc,v)=>acc+fn(v),0);
      near(sum(v=>v.payShare),100);
      for(const k of ['firms','jobs'])assert.equal(sum(v=>v[k]),ref[k+s]);
      for(const v of parts){
        assert(v.between.exposedFirms>=30 && v.between.exposedFirms<=v.benchmark.exposedFirms);
        assert(v.benchmark.exposedFirms<=v.firms && v.benchmark.belowJobs<=v.jobs);
        for(const k of ['belowJobs','bill','below','billPooled','belowPooled'])assert(v.between[k]<=v.benchmark[k]);
      }
      for(const [rule,total] of [['benchmark',ref],['between',sens]]){
        for(const k of ['belowJobs','exposedFirms'])assert.equal(sum(v=>v[rule][k]),total[k+s]);
        near(sum(v=>v.payShare*v[rule].billPooled/100),total['billPooled'+s]);
        near(sum(v=>v.jobs*v[rule].belowPooled)/total['jobs'+s],total['belowPooled'+s]);
        for(const k of ['bill','below']){
          near(sum(v=>v.firms*v[rule][k])/total['firms'+s],total[k+s]);
          near(sum(v=>v[rule].exposedFirms*v[rule][k+'Exposed'])/total['exposedFirms'+s],total[k+'Exposed'+s]);
        }
      }
    }
  }
}
function checkSectorGroups(event,code){
  const sectors=event.bySector[code];
  assert.equal(new Set(sectors.map(s=>s.id)).size,sectors.length);
  const members=sectors.flatMap(s=>s.members);
  assert.equal(new Set(members).size,members.length);
  if(code==='00'){
    assert.equal(members.length,18);
    assert.equal(sectors.length,16);
    assert.deepEqual(sectors.find(s=>s.id==='grouped').members,['public','domestic','international']);
    const hotels=sectors.find(s=>s.id==='hotels');
    const trade=sectors.find(s=>s.id==='commerce');
    if(event.variant==='calendar'){
      const year25=event.effective==='2025-01';
      assert.equal(hotels.all.firms,year25?21510:19027);
      near(hotels.all.benchmark.bill,year25?9.78485:13.39624);
      near(hotels.all.between.billPooled,year25?1.56646:1.96388);
      near(hotels.bands[0].all.between.bill,year25?6.69913:6.66301);
      near(hotels.bands[1].all.benchmark.billPooled,year25?2.41760:3.11525);
      near(trade.bands[0].all.between.billPooled,year25?3.77164:3.77134);
      near(trade.bands[1].all.between.bill,year25?1.27865:1.31073);
    }
  }
  for(const [sample,suffix] of [['all',''],['noPart','NoPart']]){
    for(const [rule,region] of [['benchmark',event.regions[code]],['between',event.between[code]]]){
      const totals=Object.fromEntries(['firms','jobs','exposedFirms','belowJobs','bill','below','billPooled',
        'belowPooled','billExposed','belowExposed'].map(k=>[k,region[k+suffix]]));
      const reconcile=(parts,parent)=>{
        const sum=fn=>parts.reduce((v,row)=>v+fn(row[sample],row[sample][rule]),0);
        near(sum(v=>v.payShare),100);
        for(const k of ['firms','jobs'])assert.equal(sum(v=>v[k]),parent[k]);
        for(const k of ['exposedFirms','belowJobs'])assert.equal(sum((v,r)=>r[k]),parent[k]);
        near(sum((v,r)=>v.payShare*r.billPooled)/100,parent.billPooled);
        near(sum((v,r)=>v.jobs*r.belowPooled)/parent.jobs,parent.belowPooled);
        for(const k of ['bill','below']){
          near(sum((v,r)=>v.firms*r[k])/parent.firms,parent[k]);
          near(sum((v,r)=>r.exposedFirms*r[k+'Exposed'])/parent.exposedFirms,parent[k+'Exposed']);
        }
      };
      reconcile(sectors,totals);
      for(const sector of sectors){
        const parent=sector[sample];
        for(const rows of [sector.bands,...(sector.detail.length?[sector.detail.concat(sector.bands.slice(1))]:[])]){
          assert.equal(rows[0].lower,0);
          assert.equal(rows.at(-1).upper,null);
          for(const [i,row] of rows.entries()){
            if(i)assert.equal(row.lower,rows[i-1].upper);
            const v=row[sample];
            assert(v.between.exposedFirms>=30&&v.between.exposedFirms<=v.benchmark.exposedFirms);
            assert(v.benchmark.exposedFirms<=v.firms&&v.benchmark.belowJobs<=v.jobs);
            for(const k of ['bill','below','billPooled','belowPooled','belowJobs'])assert(v.between[k]<=v.benchmark[k]);
          }
          reconcile(rows,{...parent,...parent[rule]});
        }
      }
    }
  }
}
function checkExposure(regions){
  const codes=Object.keys(regions).filter(c=>c!=='00');
  assert.equal(codes.length,25);
  for(const k of ['bill','below','billNoPart','belowNoPart']){
    const f=k.endsWith('NoPart')?'firmsNoPart':'firms';
    assert.equal(codes.reduce((sum,c)=>sum+regions[c][f],0),regions['00'][f]);
    near(codes.reduce((sum,c)=>sum+regions[c][k]*regions[c][f],0)/regions['00'][f],regions['00'][k]);
  }
  for(const r of Object.values(regions)){
    assert(r.firms>=120 && r.firmsNoPart>=30 && r.jobs<=r.allJobs);
    for(const suffix of ['','NoPart']){
      near(r['billExposed'+suffix]*r['exposedFirms'+suffix]/r['firms'+suffix],r['bill'+suffix]);
      near(r['belowPooled'+suffix],100*r['belowJobs'+suffix]/r['jobs'+suffix]);
      assert(r['atOldJobs'+suffix]<=r['belowJobs'+suffix]);
      near(r['belowExposed'+suffix]*r['exposedFirms'+suffix]/r['firms'+suffix],r['below'+suffix]);
    }
    for(const k of ['quartiles','billQuartiles']){
      assert.equal(r[k].length,4);
      const order=k==='quartiles'?'below':'bill';
      for(const [i,q] of r[k].entries()){
        assert(i===0||q[order]>=r[k][i-1][order]);
        for(const key of ['size','commerce','services','manufacturing','temporary','partTime','below','bill'])assert(Number.isFinite(q[key]));
      }
      for(const key of ['below','bill'])near(r[k].reduce((sum,q)=>sum+q[key]/4,0),r[key]);
    }
  }
}
const transitions=require('./public/transitions.json');
assert.equal(transitions.periods.length,60);
assert.equal(Object.keys(transitions.data).length,26);
assert.deepEqual(transitions.destinations,['T_mismo','P_mismo','T_otro','P_otro','sin_planilla','otro_o_incierto']);
const feb=transitions.data['00']['2024-02'];
assert.deepEqual(feb.T,[1259189,41530,358042,42283,528465,52428]);
assert.deepEqual(feb.P,[5068,944240,49449,36813,129218,10502]);
for(const [code,series] of Object.entries(transitions.data)){
  for(const period of transitions.periods)for(const o of ['T','P']){
    const row=series[period],n=row.total[o],values=row[o];
    assert.equal(values.length,6);
    assert(values.every(x=>x===null||Number.isInteger(x)&&(x===0||x>=10)));
    const masked=values.filter(x=>x===null).length;
    if(code==='00')assert.equal(masked,0);
    if(masked)assert(masked>=2);
    else assert.equal(n,values.reduce((a,v)=>a+v,0));
  }
}
const poverty=require('./public/poverty.json');
assert.equal(Object.keys(poverty.data).length,26);
for(const [code,territory] of Object.entries(poverty.data)){
  for(const area of ['total','urban'])for(const [i,y] of poverty.years.entries()){
    const r=territory[area][y];
    near(r.all.total,historical.data[code][area].empleados[i][0],.0001);
    for(const field of ['poor','nonpoor','total']){
      near(r.all[field],r.formal[field]+r.informal[field]);
      near(r.all[field],r.formalEmployee[field]+r.informalEmployee[field]+r.independent[field]+r.other[field]);
    }
    near(r.formal.poorShare+r.informal.poorShare+r.formal.nonpoorShare+r.informal.nonpoorShare,100);
  }
}
const under=require('./public/underemployment.json');
assert.deepEqual(under.years,[2022,2023,2024]);
assert.equal(Object.keys(under.data).length,25);
for(const [code,territory] of Object.entries(under.data)){
  for(const area of ['total','urban'])for(const [i,y] of under.years.entries()){
    const r=territory[area][y];
    near(r.pea-r.unemployed.people,trends.annual.data[code][area].empleados[i][0],.0001);
    near(r.under.people,r.formal.under.people+r.informal.under.people);
    near(r.under.rate+r.adequate.rate+r.unemployed.rate,100);
    for(const g of [r,r.formal,r.informal])near(g.under.rate,g.hours.rate+g.income.rate);
  }
}
if(process.argv.includes('--assets-only')){
  console.log('Verified '+assets.length+' dashboard assets and aggregate consistency.');
  process.exit(0);
}
const {chromium}=require('playwright');
const offline=process.argv.includes('--offline');
const policy="default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
function listeners(){
  return execFileSync('netstat.exe',['-ano'],{encoding:'utf8'}).split('\n')
    .filter(x=>/^\s*TCP\s+\S+:18765\s+\S+:0\s/.test(x));
}
async function test(){

  const server=offline?null:spawn('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',
    path.join(__dirname,'serve.ps1'),'-NoBrowser','-Port','18765'],{cwd:__dirname,windowsHide:true});
  let browser;
  try{
    if(server){
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Startup timeout')),8000);
      server.stdout.on('data',chunk=>{
        console.log(String(chunk));
        if(String(chunk).includes(base)){clearTimeout(timer);resolve();}
      });
      server.stderr.on('data',x=>reject(Error(String(x))));
    });
    const sockets=listeners();
    console.log(sockets);
    assert(sockets.length===1 && sockets[0].includes('127.0.0.1:18765'));
    for(const route of ['',...assets,'README.md','export.py','export_atlas.py','inputs/prices.csv','build_transitions.py','build_underemployment.py','build_poverty.py','build_exposure.py','build_earnings.py','build_history.py','build_trends.py','..%2fREADME.md','.git/config',
      'data/','%2e%2e/AGENTS.md','hechos/ES.md','hechos/es.md?x','hechos/draft.md','hechos/..%2fREADME.md',
      'plan/plan.html','plan/maqueta.html','plan/analisis.md','plan/soporte_epen.csv',
      'build_analyses.py','build_variance.py','build_gender.py','plan/soporte_planilla.csv','plan/referencia_akm.csv','public/data.json','fonts/','App.js','atlas.js?extra=1']){
      const r=await fetch(base+route);
      assert.equal(r.status,route===''||assets.includes(route)?200:404,route);
      if(r.ok && route.endsWith('.md'))assert.equal(r.headers.get('content-type'),'text/markdown; charset=utf-8');
      assert.equal(r.headers.get('content-security-policy'),policy);
      const contents=Buffer.from(await r.arrayBuffer());
      if(r.ok)assert(contents.equals(fs.readFileSync(path.join(publicDir,route||'index.html'))),route);
    }
    }
    browser=await chromium.launch({channel:'chrome',timeout:10000});
    const p=await browser.newPage({viewport:{width:1440,height:950}});
    const screenshot=async name=>{if(process.env.PREVIEW_DIR)await p.screenshot({path:path.join(process.env.PREVIEW_DIR,name+'.png'),fullPage:!name.startsWith('revision/menu-')})};
    const errors=[];
    p.setDefaultTimeout(4500);
    p.on('requestfailed',r=>{
      if(r.failure()?.errorText!=='net::ERR_ABORTED'){
        console.log('Resource failure',r.failure()?.errorText,r.url().slice(0,110),p.url());
      }
    });
    p.on('pageerror',e=>{errors.push(e.message); console.log(e.message)});
    p.on('console',m=>{if(m.type()==='error'){errors.push(m.text()); console.log(m.text(),m.location().url.slice(0,110),p.url())}});
    await p.route('**/*',r=>{
      if(r.request().url().startsWith(base)){
        if(!offline)return r.continue();
        const file=new URL(r.request().url()).pathname.slice(1)||'index.html';
        assert(assets.includes(file),file);
        return r.fulfill({path:path.join(publicDir,file),headers:{'content-security-policy':policy}});
      }
      errors.push(r.request().url());return r.abort();
    });
    await p.goto(base);
    await p.waitForSelector('.opening');
    assert.equal(await p.locator('.interests section').count(),4);
    assert.equal(await p.locator('.firstReading a').count(),3);
    for(const [name,value] of [['empleados','17,575,150'],['earnings','1,188'],['payroll','4,601,595']])
      assert((await p.locator('.firstReading a[href="#home/'+name+'"]').innerText()).includes(value));
    assert.equal(await p.getAttribute('.incomeLink','href'),'#perspective');
    assert.deepEqual(await p.locator('.statChange span').allTextContents(),['vs. 2024','vs. 2024','vs. dic. 2024']);
    assert.equal(await p.locator('.miniPeru a').count(),24);
    assert.equal(await p.locator('#sidebar details').count(),4);
    const github=p.locator('.siteHeader .githubLink');
    assert.equal(await github.getAttribute('href'),repository);
    assert.equal(await github.getAttribute('target'),'_blank');
    assert.match(await github.getAttribute('rel'),/\bnoopener\b/);
    assert(await github.locator('img').evaluate(img=>img.naturalWidth>0));
    const menuPages=await p.locator('#sidebar [data-action="nav"]').evaluateAll(items=>items.map(item=>item.dataset.id));
    assert.equal(new Set(menuPages).size,menuPages.length);
    assert.equal(menuPages.length,32);
    const owner=id=>p.locator('#sidebar details:has([data-id="'+id+'"])').getAttribute('data-topic');
    assert.equal(await owner('ageProfiles'),'subjects');
    assert.equal(await owner('businesses'),'subjects');
    assert.equal(await owner('pensions'),'subjects');
    for(const id of ['gender','variance','payroll','transitions','exposure','contributions'])assert.equal(await owner(id),'formalJobs');
    for(const id of ['minimum','surveyGaps','distribution','perspective','hours','workHours','poverty','earnings'])assert.equal(await owner(id),'laborIncome');
    await p.evaluate(()=>document.fonts.ready);
    const click = async(action,id)=>{
      const selector='[data-action="'+action+'"][data-id="'+id+'"]';
      const target=action==='nav'?'#sidebar '+selector:selector;
      if(action==='nav'&&!await p.isVisible(target)){
        await p.click('#sidebar details:has('+selector+') summary');
      }
      await p.click(target);
    };
    const select = (id,val)=>p.selectOption('#'+id,val);
    const text = id=>p.locator(id).innerText();
    const csv = async (n,selector='#csv')=>{
      const download=p.waitForEvent('download');
      await p.click(selector);
      const file=await download;
      const contents=fs.readFileSync(await file.path(),'utf8');
      if(n!==null)assert.equal(contents.split('\n').length,n+1);
      assert(!/Dropbox|Users[\\/]|\.dta|Comisi[oó]n|UUID_|codperso/i.test(contents));
      return contents;
    };
    const fits=async()=>{
      const width=await p.evaluate(()=>[document.documentElement.scrollWidth,innerWidth]);
      assert(width[0]<=width[1],(await p.title())+' '+width);
      const separators=await p.locator('body').evaluate(body=>body.innerText.match(/.{0,45}\s[·•⋅∙.]\s.{0,45}/g));
      assert.equal(separators,null,(await p.title())+' '+separators);
      assert(!/p\.\s?p\.\./.test(await text('body')),'Repeated period after a unit');
    };
    await p.keyboard.press('Tab');
    assert(await p.locator('#skip').evaluate(el=>el===document.activeElement));
    await p.keyboard.press('Enter');
    assert(await p.locator('#main').evaluate(el=>el===document.activeElement));
    await p.locator('.miniPeru a').first().focus();
    await p.keyboard.press('ArrowRight');
    assert(await p.locator('.miniPeru a').nth(1).evaluate(el=>document.activeElement===el));
    await p.locator('.miniPeru a[data-place="20"]').press('Enter');
    await p.waitForSelector('#atlas .profile');
    assert(p.url().endsWith('#perfil/20/informal/00'));
    await p.click('.brand');
    await p.click('a.factsLink');
    await p.waitForSelector('.factPlot svg');
    assert.equal(await p.locator('.factNav a').count(),11);
    assert(await p.locator('.factNav a span').evaluateAll(numbers=>numbers.every(n=>n.clientHeight<=parseFloat(getComputedStyle(n).lineHeight)+1)));
    assert((await text('.factNav a[href="#hechos/temporales"]')).includes('contrato temporal'));
    await p.click('[data-option="epen"]');
    await p.locator('.factCanvas').press('Home');
    await p.locator('.factStory summary').press('Space');
    assert(await p.locator('.factBody').isVisible());
    await p.locator('.factStory summary').press('Enter');
    assert(!(await p.locator('.factBody').isVisible()));
    assert.equal(await p.innerText('.factReading b'),'2023');
    assert(p.url().endsWith('#hechos/movilidad/epen'));
    await csv(3,'[data-fact-csv]');
    await png('[data-fact-png]');
    await p.click('.factNav a[href="#hechos/retorno"]');
    const followup=p.locator('.factArticle[data-id=retorno]');
    await followup.locator('.factCanvas polyline').waitFor();
    assert.equal(await followup.locator('polyline').count(),1);
    assert.deepEqual(await followup.locator('.factRate').allTextContents(),['0,0 %','36,8 %','40,1 %']);
    for(const [key,year,share,retained,count] of [
      ['Home',0,'0,0 %','100,0 %','8 742'],['ArrowRight',1,'36,8 %','55,4 %','4 839'],['End',2,'40,1 %','28,7 %','2 512']
    ]){
      await followup.locator('.factCanvas').press(key);
      assert.equal(await text('.factReading b'),'Año '+year);
      assert.equal(await text('.factReading .fs0 strong'),share);
      assert.equal(await text('.factRetention strong'),retained);
      assert.equal(await text('.factRetention small'),count+' de 8 742');
    }
    assert((await text('.factReading .fs0 small')).includes('n = 2 508'));
    const followCsv=await csv(3,'[data-fact-csv]');
    assert(followCsv.includes('"4839","8742"')&&followCsv.includes('"40.1130616"'));
    await png('[data-fact-png]');
    await p.click('[data-fact-view=table]');
    assert.equal(await followup.locator('tbody tr').count(),3);
    assert((await text('.factTable tbody tr:last-child')).includes('2 512 de 8 742'));
    await p.click('[data-fact-view=chart]');
    await p.click('.factNav a[href="#hechos/contratos"]');
    const contractsFact=p.locator('.factArticle[data-id="contratos"]');
    await contractsFact.locator('.factCanvas svg').waitFor();
    assert.equal(await text('.factReading .fs0 span'),'Nuevos contratos');
    assert.deepEqual(await contractsFact.locator('.factReading strong').allTextContents(),['83,8 %','64,3 %']);
    assert.deepEqual(await contractsFact.locator('.factReading small').allTextContents(),['260 597 de 310 878','2 958 776 de 4 601 595']);
    assert((await text('.factCI')).includes('43,0 %'));
    await contractsFact.locator('.factCanvas').press('Home');
    assert((await text('.factReading')).includes('42,4 %'));
    const monthlyContracts=await csv(71,'[data-fact-csv]');
    assert(monthlyContracts.includes('"Nuevos contratos temporales (%)"'));
    assert(monthlyContracts.includes('"260597","310878"')&&monthlyContracts.includes('"2958776","4601595","562"'));
    await contractsFact.locator('.factTools select').selectOption('2025');
    assert(p.url().endsWith('#hechos/contratos/2025'));
    assert(!(await text('.factCI')).includes('43,0 %'));
    await contractsFact.locator('[data-fact-view="table"]').click();
    assert.equal(await contractsFact.locator('tbody tr').count(),12);
    assert((await contractsFact.locator('tbody tr').first().innerText()).includes('374 446 de 465 187'));
    await contractsFact.locator('[data-fact-view="chart"]').click();
    await png('[data-fact-png]');
    for(const [id,n] of [['temporales',6],['tamano',6],['creacion',5]]){
      await p.click('.factNav a[href="#hechos/'+id+'"]');
      const f=p.locator('.factArticle[data-id="'+id+'"]');
      await f.locator('.categoryBars').waitFor();
      assert.equal(await f.locator('.categoryBar').count(),n);
      await fits();
      await csv(n,'[data-fact-csv]');
      await png('[data-fact-png]');
      if(id==='tamano'||id==='creacion'){
        const large=p.viewportSize();
        await p.setViewportSize({width:375,height:812});
        const bars=await f.locator('.categoryBar').evaluateAll(rows=>rows.map(r=>{
          const bar=r.querySelector('.barValue'),zero=r.querySelector('line');
          return {width:bar.getBoundingClientRect().width/r.querySelector('svg').getBoundingClientRect().width,
            track:getComputedStyle(r.querySelector('.barTrack')).display,origin:zero?.getAttribute('x1')};
        }));
        assert(bars.every(b=>b.track==='none'));
        assert(new Set(bars.map(b=>b.width.toFixed(3))).size>2);
        if(id==='tamano')assert(Math.abs(bars.at(-1).width-.153)<.001);
        else assert(bars.every(b=>b.origin===bars[0].origin&&+b.origin>0));
        await fits();
        await p.setViewportSize(large);
      }
      if(id==='temporales'){
        await f.locator('[data-field="1"]').selectOption('contract');
        assert((await text('.categoryBars')).includes('72,0 %'));
        await f.locator('[data-field="0"]').selectOption('2023-05');
        assert(p.url().endsWith('/2023-05/contract'));
      }else if(id==='tamano'){
        assert((await text('.categoryBars')).includes('546 691'));
        await f.locator('[data-field="3"]').selectOption('people');
        assert.equal(await f.locator('.categoryBar b').last().innerText(),'546 691');
        await f.locator('[data-field="0"]').selectOption('private');
        assert.equal(await f.locator('.categoryBar b').last().innerText(),'200 246');
        await f.locator('[data-fact-view="table"]').click();
        assert.equal(await f.locator('tbody tr').count(),5);
        await f.locator('[data-fact-view="chart"]').click();
      }else{
        assert((await text('.categoryBars')).includes('−14 890'));
        await f.locator('[data-field="1"]').selectOption('created');
        assert((await text('.categoryBars')).includes('855 829'));
      }
    }
    await p.click('.factNav a[href="#hechos/pensiones"]');
    await p.waitForSelector('.pensionGap');
    assert(p.url().endsWith('#hechos/pensiones/2025/total'));
    assert.deepEqual(await p.locator('.gapRule strong').allTextContents(),['39,6 %','60,4 %','5,6 %','94,4 %']);
    assert((await text('.gapTotal')).includes('11 796 761'));
    assert.equal(await p.locator('.factLinks a').count(),2);
    assert((await csv(2,'[data-fact-csv]')).includes('11796761'));
    await png('[data-fact-png]');
    const factsWidth=p.viewportSize();
    await p.setViewportSize({width:360,height:780});
    await fits();
    const pensionShares=await p.locator('.gapRule svg').evaluateAll(rows=>rows.map(r=>
      r.querySelector('rect').getBoundingClientRect().width/r.getBoundingClientRect().width));
    assert(Math.abs(pensionShares[0]-.396)<.001 && Math.abs(pensionShares[1]-.056)<.001);
    assert.equal(await p.locator('.factNav select').inputValue(),'pensiones');
    await p.selectOption('.factTools [data-field="0"]','2022');
    await p.selectOption('.factTools [data-field="1"]','rural');
    assert(p.url().endsWith('#hechos/pensiones/2022/rural'));
    await p.click('[data-fact-view="table"]');
    assert.equal(await p.locator('.factPlot tbody tr').count(),2);
    await fits();
    await p.click('[data-fact-view="chart"]');
    await p.setViewportSize(factsWidth);
    await click('nav','businesses');
    await p.waitForSelector('.businessSummary');
    assert.deepEqual(await p.locator('.businessSummary dd').allTextContents(),['S/ 2,689','S/ 1,149','S/ 1,090']);
    assert((await text('.businessSummary')).includes('14,121'));
    assert((await csv(12,'[data-study="csv"]')).includes('P530A'));
    await select('business-metric','medians');
    assert.deepEqual(await p.locator('.businessSummary dd').allTextContents(),['S/ 1,500','S/ 866','S/ 800']);
    await fits();
    await select('business-metric','percentiles');
    assert.equal(await p.locator('.studyChart .changeBar').count(),21);
    assert((await text('.lineLegend')).includes('866'));
    const profitCsv=await csv(7,'[data-study="csv"]');
    assert(profitCsv.includes('"P90","5456","2400","2293"'));
    assert(profitCsv.includes('"P50","1500","866","800"'));
    await p.click('[data-study="table"]');
    assert((await text('.plotPanel tbody tr:nth-child(4)')).includes('1,500'));
    await p.click('[data-study="table"]');
    await fits();
    await select('business-metric','work');
    assert.deepEqual(await p.locator('.businessSummary dd').allTextContents(),['0.25','0.12','19.4 %']);
    await select('business-area','urban');
    await select('business-group','unregistered');
    await select('business-year','2019');
    assert(p.url().endsWith('#businesses/urban/unregistered/work/2019'));
    await csv(12,'[data-study="csv"]');
    await p.click('[data-study="table"]');
    assert.equal(await p.locator('.plotPanel tbody tr').count(),12);
    await click('nav','pensions');
    await p.waitForSelector('.pensionPlot .changeBar');
    assert.equal(await p.locator('.pensionPlot .changeBar').count(),48);
    assert.equal(await p.getAttribute('#pension-baseline','aria-pressed'),'true');
    assert.deepEqual(await p.locator('.pensionPlot .studyLine b').allTextContents(),['20.33 %','31.22 %','0.85 %','47.60 %']);
    assert((await csv(540,'[data-study="csv"]')).includes('Todos los asalariados'));
    await p.click('#pension-fietz');
    assert(p.url().endsWith('#pensions/total/mix/all/2025/fietz'));
    assert.deepEqual(await p.locator('.pensionPlot .studyLine b').allTextContents(),['12.91 %','4.40 %','8.27 %','74.42 %']);
    await select('pension-year','2022');
    assert.deepEqual(await p.locator('.pensionPlot .studyLine b').allTextContents(),['12.37 %','3.42 %','7.56 %','76.65 %']);
    await select('pension-group','independent');
    assert(p.url().endsWith('#pensions/total/mix/independent/2022/fietz'));
    await p.click('#pension-baseline');
    assert(p.url().endsWith('#pensions/total/mix/independent/2022'));
    assert((await text('.pensionMatrix tbody tr:nth-child(4)')).includes('No aplica'));
    await select('pension-metric','compliance');
    await select('pension-year','2025');
    assert.deepEqual(await p.locator('.pensionPlot .studyLine b').allTextContents(),['86.51 %','4.74 %','No aplica','39.43 %']);
    await p.click('#pension-fietz');
    assert.deepEqual(await p.locator('.pensionPlot .studyLine b').allTextContents(),['89.13 %','15.95 %','—','74.57 %']);
    await p.locator('.pensionPlot .studyChart').press('Home');
    assert((await text('.studyTip')).includes('2013'));
    await fits();
    await select('pension-area','rural');
    assert((await csv(540,'[data-study="csv"]')).includes('Fietz et al.'));
    await p.click('[data-study="table"]');
    await p.click('#pension-baseline');
    assert(p.url().endsWith('#pensions/rural/compliance/independent/2025'));
    assert.equal(await p.locator('.pensionPlot tbody tr').count(),12);
    assert(!(await text('.pensionPlot tbody')).includes('2020'));
    await click('nav','hechos');
    await p.waitForSelector('.factPlot svg');
    await p.click('.factNav a[href="#hechos/pobreza"]');
    const povertyFact=p.locator('.factArticle[data-id="pobreza"]');
    await povertyFact.locator('.factPlot svg').waitFor();
    await povertyFact.locator('[data-fact-view="table"]').click();
    await povertyFact.locator('.factPlot table').waitFor();
    assert.equal(await povertyFact.locator('.factPlot table tbody tr').count(),13);
    await p.click('[data-fact-view="chart"]');
    for(const id of ['edad','subempleo','ingresos']){
      await p.click('.factNav a[href="#hechos/'+id+'"]');
      await p.waitForSelector('.factArticle[data-id="'+id+'"] .factCanvas svg');
    }
    assert.equal(await p.locator('.factCanvas .whisker').count(),6);
    await p.click('.brand');
    await p.waitForSelector('.opening');
    await p.click('.overviewLink');
    await p.waitForSelector('.national');
    assert.equal(await p.locator('.snapshot[data-metric]').count(),6);
    await click('nav','mapa');
    await p.waitForSelector('#atlas .district');
    assert.equal(await p.locator('g.district').count(),24);
    await p.locator('.brand img').evaluate(img=>img.decode());
    assert(await p.locator('.brand img').evaluate(img=>img.complete&&img.naturalWidth>0));
    const icon=await p.locator('[rel=icon]').getAttribute('href');
    assert(icon.startsWith('data:image/svg+xml;base64,'));
    assert.equal(Buffer.from(icon.split(',')[1],'base64').toString('utf8'),
      fs.readFileSync(path.join(publicDir,'favicon.svg'),'utf8').replace(/\r\n/g,'\n'));
    assert.equal(await p.locator('#metric option').count(),9);
    assert.equal(await p.inputValue('#metric'),'urbana');
    assert((await text('#preview')).includes('64.50'));
    assert.equal(await text('#context'),'EPEN (2025)');
    assert((await text('#preview')).includes('14,287,017'));
    await p.click('[data-tool=toggle]');
    assert((await text('#atlas table')).includes('Población estimada'));
    assert((await text('#atlas table')).includes('14,287,017'));
    await p.click('[data-tool=toggle]');
    assert.equal(await p.locator('#atlas footer strong').innerText(),'Nota:');
    const exportAtlas=n=>csv(n,'[data-tool=csv]');
    assert((await exportAtlas(25)).includes('15+07'));
    await p.focus('g.district[data-code="20"]');
    await p.keyboard.press('Enter');
    assert.equal(await p.inputValue('#territory'),'20');
    assert((await text('#preview')).includes('73.21'));
    await p.mouse.move(0,0);
    await p.locator('g.district[data-code="20"]').evaluate(g=>g.blur());
    await screenshot('overview');
    await p.click('.profileLink');
    assert.equal(await p.locator('.statistics tbody tr').count(),17);
    assert.equal(await p.locator('.statistics:visible tbody tr').count(),11);
    await p.focus('#regional-trend');
    await p.keyboard.press('Enter');
    assert(p.url().endsWith('/trend'));
    assert.equal(await p.locator('.statistics:visible tbody tr').count(),6);
    assert((await text('.statistics:visible thead')).includes('2024'));
    await p.click('#regional-compare');
    const printed=await p.pdf({printBackground:true,preferCSSPageSize:true});
    assert.equal((printed.toString('latin1').match(/\/Type\s*\/Page\b/g)||[]).length,1);
    await select('compare','04');
    await click('lang',1);
    assert.equal(await p.inputValue('#compare'),'04');
    assert.equal(await p.inputValue('#area'),'1');
    assert((await text('#atlas footer')).startsWith('Note:'));
    const profileCSV=await exportAtlas(35);
    assert(profileCSV.includes('Arequipa')&&profileCSV.includes('Adequate employment'));
    assert.equal(await p.locator('.regionalQuality .qualityRow').count(),2);
    assert((await p.getAttribute('.regionalQuality a','href')).endsWith('/urban/2024/rate'));
    await p.reload();
    await p.waitForSelector('#compare');
    assert.equal(await p.inputValue('#compare'),'04');
    assert.equal(await p.getAttribute('html','lang'),'en');
    await click('lang',0);
    await select('territory','09');
    assert(await p.isVisible('.precision'));
    await p.click('[data-tool=back]');
    await select('metric','cambio');
    assert.equal(await text('#context'),'EPEN (2024–2025)');
    await p.click('[data-tool=toggle]');
    assert.equal(await p.locator('#atlas tbody tr').count(),25);
    await p.click('[data-sort=value]');
    assert.equal(await p.locator('#atlas th[aria-sort=descending]').count(),1);
    assert((await exportAtlas(75)).includes('2024-2025'));
    await p.click('[data-tool=toggle]');
    for(const k of ['informal','urbana','peso','participacion','ocupacion','cuenta','pension','ingreso']){
      await select('metric',k);
      assert.equal(await p.locator('g.district').count(),24);
      assert((await text('#preview')).includes('Huancavelica'));
    }
    await click('nav','perfil');
    assert.equal(await p.inputValue('#territory'),'09');
    assert((await text('.statistics tbody tr.highlight')).includes('Ingreso'));
    await p.goBack();
    await p.waitForSelector('#metric');
    assert.equal(await p.inputValue('#metric'),'ingreso');
    await p.goto(base+'#mapa/07/urbana');
    await p.waitForSelector('#atlas .tools button');
    assert((await text('#atlas')).includes('Lima y Callao'));
    assert.equal(await p.locator('#atlas .district').count(),0);
    await p.click('#atlas .tools button');
    assert.equal(await p.inputValue('#territory'),'15');
    await click('nav','informality');
    await p.waitForSelector('#chart');
    assert((await text('#summary')).includes('72.19'));
    assert((await text('#summary')).includes('57.44'));
    assert.equal(await p.locator('#chart .band,#chart .callout').count(),0);
    assert((await csv(112)).includes('2020Q2'));
    await p.hover('#chart');
    assert(await p.isVisible('#tip'));
    await p.focus('#plot');
    await p.keyboard.press('End');
    assert((await text('#tip')).includes('72.19'));
    await p.keyboard.press('Home');
    assert((await text('#tip')).includes('2012 T1'));
    await select('group','urbano');
    await select('from','2024Q1');
    await click('mode','adjusted');
    await p.click('#method summary');
    await click('lang',1);
    assert.equal(await p.inputValue('#group'),'urbano');
    assert.equal(await p.inputValue('#from'),'2024Q1');
    assert((await text('#method')).includes('X-13'));
    assert((await text('#summary')).includes('66.35'));
    const urban=await csv(16);
    assert(urban.includes(String(data.informality.groups.urbano.adjusted.at(-1)[1])));
    assert(urban.includes('Seasonally adjusted') && urban.includes('Urban'));
    await click('view',1);
    assert.equal(await p.locator('tbody tr').count(),8);
    await select('group','rural');
    assert((await text('#note')).includes('Weak rural'));
    await select('to','2022Q4');
    assert.equal(await p.inputValue('#from'),'2022Q4');
    await click('view',0);
    await click('nav','employment');
    assert((await text('#visual')).includes('66.04'));
    await select('profile','2025');
    await select('group','urbano');
    assert((await text('#visual')).includes('63.50'));
    assert((await csv(3)).includes('Labor force aged 14+'));
    await select('profile','2023');
    assert(!await p.isVisible('#group'));
    await click('nav','structure');
    await p.click('.industryJump');
    await p.waitForSelector('#industry-code');
    assert.equal(await p.locator('.industryBar').count(),8);
    assert((await csv(40,'[data-market=csv]')).includes('32.374558'));
    await p.click('[data-market=view]');
    assert.equal(await p.locator('#studies table:first-of-type').first().locator('tbody tr').count(),8);
    await select('industry-group','2');
    await select('industry-year','2023');
    assert((await csv(8,'[data-market=csv]')).includes('2023'));
    await select('industry-code','07');
    await select('industry-area','rural');
    assert(await p.isVisible('.unavailable'));
    await p.click('[data-market=back]');
    await select('group','women');
    assert.equal(await p.locator('.bar').count(),4);
    assert((await csv(4)).includes('FAC_T300'));
    await click('nav','payroll');
    assert((await text('#summary')).includes('4,601,595'));
    await select('dimension','departamento');
    await select('group','Piura');
    await select('from','2025-01');
    await click('lang',0);
    assert.equal(await p.inputValue('#group'),'Piura');
    assert((await csv(12)).includes(String(data.payroll.groups.Piura.raw.at(-1)[0])));
    await select('dimension','sector_economico');
    await select('group','mining');
    assert((await csv(12)).includes('Minería'));
    await select('dimension','sexo');
    await select('group','men');
    assert((await text('#summary')).includes('2,672,315'));
    await click('nav','hours');
    await click('view',1);
    assert((await text('#visual')).includes('18,165'));
    assert((await text('#visual')).includes('89,976'));
    assert(!(await text('#visual')).includes('Muestra'));
    await click('view',0);
    await select('group','urbano');
    await select('category','unregistered');
    await click('mode','mean');
    assert.equal(await p.locator('#chart rect.c1').count(),8);
    assert((await csv(8)).includes(String(data.hours.groups.urbano.mean[0][1])));
    await click('nav','earnings');
    assert.equal(await p.inputValue('#to'),'2025');
    await p.focus('#plot');
    await p.keyboard.press('End');
    assert((await text('#tip')).includes('9,964'));
    assert((await csv(52)).includes(String(market.earnings.groups.nacional.national_median.at(-1)[0])));
    await select('payStat','mean');
    await select('category','selfEmployed');
    await select('deflator','lima');
    assert((await csv(19)).includes(String(market.earnings.groups.nacional.lima_mean.at(-1)[2])));
    await select('concept','legacyPay');
    assert.equal(await p.inputValue('#to'),'2025');
    await select('deflator','raw');
    assert((await csv(57)).includes('1055.784757553273'));
    await click('nav','minimum');
    assert((await csv(456)).includes('2011-08-15'));
    await select('deflator','national');
    assert.equal(await p.inputValue('#from'),'2012-01');
    assert((await csv(336)).includes('1130'));
    await select('calendar','december');
    await select('deflator','lima');
    await select('category','nominalRmv');
    assert((await csv(19)).includes('1130'));

    // Level comparisons use the full calendar, even after the visible range is shortened.
    await click('nav','payroll');
    await select('dimension','total');
    await select('transform','yoy');
    const jobs=data.payroll.groups.nacional.raw;
    assert((await csv(12)).includes(String(100*(jobs.at(-1)[0]/jobs.at(-13)[0]-1))));
    await select('transform','mom');
    assert((await csv(12)).includes(String(100*(jobs.at(-1)[0]/jobs.at(-2)[0]-1))));
    await select('transform','index');
    await select('from','2022-01');
    assert((await csv(48)).split('\n')[1].includes('"100"'));
    await click('nav','informality');
    await select('group','nacional');
    await click('mode','raw');
    await select('from','2022Q1');
    await select('to','2025Q4');
    await select('transform','index');
    assert((await csv(32)).split('\n')[1].includes('"100"'));
    await select('transform','yoy');
    const rates=data.informality.groups.nacional.raw;
    assert((await csv(32)).includes(String(rates.at(-1)[0]-rates.at(-5)[0])));
    await select('from','2012Q1');
    await select('to','2012Q1');
    assert(!(await text('#visual')).includes('NaN'));
    await select('to','2025Q4');
    await click('nav','earnings');
    await select('deflator','national');
    assert.equal(await p.inputValue('#from'),'2012');
    assert.equal((await p.locator('#from option').count()),14);
    assert(!(await csv(42)).includes('NaN'));
    await select('deflator','lima');
    await click('nav','minimum');
    assert((await text('#summary')).includes('1,130'));
    await p.click('.relatedSeries');
    await p.waitForSelector('#rmvEvent');
    assert.equal(await p.locator('.district').count(),25);
    assert.equal(await p.locator('.rmvReading,.rmvProfiles').count(),0);
    assert((await text('#studies .findingValue')).includes('8.20'));
    await p.locator('[data-rmv=focus]').press('Enter');
    assert.equal(await p.inputValue('#rmvRanking'),'bill');
    assert.equal(await p.locator('.district').count(),0);
    assert(p.url().endsWith('/perfiles'));
    for(const number of ['10.24','1.45','25.65','52.62'])assert((await text('.rmvReading')).includes(number));
    await p.click('#rmvMap');
    assert.equal(await p.getAttribute('#rmv-benchmark','aria-pressed'),'true');
    await p.click('#rmv-between');
    assert(p.url().endsWith('/mapa/between'));
    assert((await text('.rmvDelta')).includes('−3.06'));
    assert((await text('#studies .findingValue')).includes('5.15'));
    assert((await text('.rmvSensitivity')).includes('5.17'));
    await p.click('#rmvProfiles');
    for(const number of ['6.84','0.61','19.68','68.61'])assert((await text('.rmvReading')).includes(number));
    const sensitivityCsv=await csv(52,'[data-rmv=csv]');
    for(const token of ['Sensibilidad','8.203544','5.145105','-3.058439','2318795'])assert(sensitivityCsv.includes(token));
    assert((await csv(104,'[data-rmv=profiles]')).includes('Sensibilidad'));
    await p.click('#rmvSector');
    assert(p.url().endsWith('/sector/between'));
    assert.equal(await p.locator('.rmvSectors .sizeComparison tbody tr').count(),16);
    for(const n of ['Hoteles','9.78','4.28','6.06','1.57'])assert((await text('.sizeComparison tbody tr:first-child')).includes(n));
    assert((await text('.rmvWeights')).includes('0.15'));
    await p.click('.rmvSteps summary');
    assert((await text('.rmvSteps')).includes('4.75'));
    const industries=await csv(3788,'[data-rmv=csv]');
    for(const value of ['Hoteles y restaurantes','2022-04','1.566464','6.158204','Tacna'])assert(industries.includes(value));
    await p.locator('[data-sector-id=hotels]').press('Enter');
    assert(p.url().endsWith('/tamano/between/hotels'));
    assert((await text('#rmv-between')).includes('6.06'));
    assert((await text('.sizeComparison tbody tr:first-child')).includes('6.70'));
    assert.equal(await p.locator('.rmvProfiles').count(),0);
    await p.reload();
    await p.waitForSelector('#rmvIndustry');
    assert.equal(await p.inputValue('#rmvIndustry'),'hotels');
    await select('rmvIndustry','commerce');
    assert((await text('#rmv-between')).includes('5.70'));
    await select('rmvRegion','01');
    assert.equal(await p.locator('.sizeComparison tbody tr').count(),1);
    assert.equal(await p.locator('.rmvSteps').count(),0);
    await select('rmvRegion','00');
    await p.click('#rmvCross');
    assert(p.url().endsWith('/cruce/between'));
    assert.equal(await p.locator('.rmvMatrix tbody tr').count(),16);
    const hotelRow='.rmvMatrix tbody tr:has([data-sector-id=hotels])';
    assert((await text(hotelRow)).includes('6.70'));
    await select('rmvStat','pooled');
    assert((await text(hotelRow)).includes('5.22'));
    assert(p.url().endsWith('/cruce/between/pooled'));
    const cross=await csv(6580,'[data-rmv=csv]');
    for(const value of ['6.699131','6.663007','Hoteles y restaurantes','Callao','2022-04'])assert(cross.includes(value));
    await p.click('#rmvSplit');
    assert((await csv(9868,'[data-rmv=csv]')).includes('1.929751'));
    await select('rmvEvent','2022-05');
    await p.click('#rmvSplit');
    assert((await text(hotelRow)).includes('5.66'));
    assert.equal(await p.locator(hotelRow+' td[colspan="2"]').count(),1);
    await select('rmvStat','exposed');
    assert((await text(hotelRow)).includes('7.05'));
    await select('rmvMetric','below');
    assert((await text(hotelRow)).includes('82.33'));
    await p.click('#rmv-benchmark');
    assert((await text(hotelRow)).includes('85.55'));
    await select('rmvWindow','prior3');
    await select('rmvStat','mean');
    await select('rmvMetric','bill');
    assert((await text(hotelRow)).includes('13.12'));
    await select('rmvEvent','2025-01');
    await p.click('#rmv-between');
    await p.click('#rmvSize');
    assert(p.url().endsWith('/tamano/between'));
    assert.equal(await p.locator('.sizeComparison tbody tr').count(),5);
    for(const token of ['88.42','12.83','5.00','0.42'])assert((await text('.rmvWeights')).includes(token));
    for(const token of ['8.93','4.32','5.65','3.29'])assert((await text('.sizeComparison tbody tr:first-child')).includes(token));
    await p.click('.rmvSteps summary');
    for(const token of ['5.15','1.14','0.61','−4.01','−0.53'])assert((await text('.rmvSteps')).includes(token));
    const breakdown=await csv(1116,'[data-rmv=csv]');
    for(const token of ['2022-05','2025-01','2022-04','Sensibilidad','Referencia','331464','12.8338862','3.289453','Callao'])assert(breakdown.includes(token));
    await p.click('#rmvSplit');
    assert(p.url().endsWith('/detalle/between'));
    await p.reload();
    await p.waitForSelector('.sizeComparison');
    assert.equal(await p.locator('.sizeComparison tbody tr').count(),7);
    assert((await csv(1732,'[data-rmv=csv]')).includes('118509'));
    await p.click('.rmvCounts summary');
    assert((await text('.rmvCounts')).includes('118,509'));
    await p.click('#rmvSplit');
    await select('rmvMetric','below');
    assert((await text('.sizeComparison tfoot')).includes('19.68'));
    await select('rmvRegion','15');
    assert.equal(await p.getAttribute('#rmvSize','aria-pressed'),'true');
    await select('rmvRegion','00');
    await select('rmvMetric','bill');
    await select('rmvEvent','2022-05');
    assert((await text('.sizeComparison tfoot')).includes('4.94'));
    assert((await text('#rmv-between')).includes('4.94'));
    assert((await text('.rmvDelta')).includes('−5.58'));
    await select('rmvWindow','prior3');
    await p.click('#rmvView');
    await p.reload();
    await p.waitForSelector('.rmvSummary');
    assert.equal(await p.getAttribute('#rmv-between','aria-pressed'),'true');
    assert((await text('.rmvSummary tbody tr:first-child')).includes('4.90'));
    await select('rmvMetric','below');
    assert((await text('#rmv-between')).includes('61.14'));
    await select('rmvMetric','bill');
    await select('rmvEvent','2025-01');
    await p.click('#rmv-benchmark');
    await p.click('#rmvMap');
    assert(p.url().endsWith('/mapa'));
    await p.locator('.district[data-code="07"]').press('Enter');
    assert.equal(await p.inputValue('#rmvRegion'),'07');
    await select('rmvMetric','below');
    await select('rmvEvent','2022-05');
    assert.equal(await p.inputValue('#rmvWindow'),'calendar');
    await select('rmvWindow','prior3');
    await p.click('#rmvProfiles');
    await select('rmvRanking','below');
    assert((await csv(52,'[data-rmv=csv]')).includes('2022-04'));
    assert((await csv(104,'[data-rmv=profiles]')).includes('Callao'));
    await p.click('#rmvView');
    assert.equal(await p.locator('.rmvSummary tbody tr').count(),26);
    await p.click('[data-rmv-place="20"]');
    assert.equal(await p.inputValue('#rmvRegion'),'20');
    const exposureLink=p.url();
    assert(exposureLink.includes('#exposure/20/2022-05/prior3/below/below/mapa'));
    await p.reload();
    await p.waitForSelector('#rmvWindow');
    assert.equal(await p.inputValue('#rmvRegion'),'20');
    assert.equal(await p.inputValue('#rmvWindow'),'prior3');
    await click('nav','payroll');
    await select('dimension','departamento');
    await select('group','Lima');
    await p.click('.relatedSeries');
    assert.equal(await p.inputValue('#rmvRegion'),'15');
    const studyCsv='[data-study=csv]';
    await p.goto(base+'#perfil/20/urbana/00');
    await p.click('[data-tool=history]');
    await p.waitForSelector('#study-frequency');
    assert.equal(await p.inputValue('#study-area'),'urban');
    assert.equal(await p.inputValue('#study-code'),'20');
    assert.equal(await p.inputValue('#study-frequency'),'quarter');
    assert.equal(await p.locator('.annualFacts button').count(),6);
    await p.locator('.studyChart').press('Home');
    assert((await text('.studyTip')).includes('2022 T1'));
    await p.locator('.studyChart').press('End');
    assert((await text('.studyTip')).includes('2025 T4'));
    await select('study-basis','index');
    assert((await csv(32,studyCsv)).split('\n')[1].includes('"100"'));
    await select('study-basis','yoy');
    const q=require('./public/trends.json').quarter.data['20'].urban.informal;
    assert((await csv(32,studyCsv)).includes(String(q[4][0]-q[0][0])));
    await select('study-metric','ingreso');
    await select('study-scale','lima');
    const income=await csv(32,studyCsv);
    await select('study-scale','national');
    assert.notEqual(await csv(32,studyCsv),income);
    for(const k of ['ingreso_principal','ingreso_secundario','secundaria']){
      await select('study-metric',k);
      assert.equal(await p.isVisible('#study-scale'),k!=='secundaria');
      assert(!(await csv(32,studyCsv)).includes('undefined'));
    }
    await p.click('[data-select=informal_2a5]');
    assert.equal(await p.inputValue('#study-frequency'),'annual');
    await select('study-frequency','history');
    await select('study-code','07');
    await select('study-metric','secundaria');
    await select('study-year','2013');
    assert.equal(await p.inputValue('#study-area'),'urban');
    assert((await csv(26,studyCsv)).includes('Callao'));
    await p.click('#study-table');
    assert.equal(await p.locator('.plotPanel tbody tr').count(),13);
    await click('lang',1);
    assert.equal(await p.locator('.plotPanel tbody tr').count(),13);
    await click('lang',0);
    await select('study-frequency','quarter');
    assert.equal(await p.inputValue('#study-code'),'15');
    await p.click('#study-table');
    await p.goto(base+'#distribution/00/total/2025/rmv/density/level/all');
    await p.waitForSelector('#study-view');
    assert((await text('.detailBlock')).includes('47.3'));
    assert((await text('.detailBlock')).includes('3,888,955'));
    const curves=await csv(183,studyCsv);
    assert(curves.includes('"9.249687"'));
    await select('study-pay','net');
    await p.waitForSelector('.payDefinition');
    assert(p.url().endsWith('/all/net'));
    assert(['Ingresos laborales netos','Take-home'].includes(await p.locator('#study-pay option:checked').textContent()));
    const takeHome=await csv(183,studyCsv);
    assert(takeHome.includes('"19.746504"')&&takeHome.includes('"49.061892"'));
    assert(takeHome.includes('P524E1')&&takeHome.includes('P530A'));
    assert([curves,takeHome].every(data=>data.includes('"68.20004"')));
    await select('study-age','young');
    assert(p.url().endsWith('/young/net'));
    await select('study-age','all');
    await select('study-scale','nominal');
    const netSummary=await text('.detailBlock');
    assert(['1,740','1,130','659'].every(x=>netSummary.includes(x)));
    await p.locator('.studyChart').press('Home');
    for(let i=0;i<10;i++)await p.keyboard.press('ArrowRight');
    const shares=await text('.studyTip');
    assert(['S/ 1,000','10.29 %','39.27 %','64.22 %'].every(s=>shares.includes(s)));
    assert((await csv(183,studyCsv)).includes('"10.293948"'));
    await p.click('#study-table');
    assert((await text('.plotPanel tbody tr:nth-child(11)')).includes('39.27 %'));
    await p.click('#study-table');
    await select('study-pay','gross');
    const solesCsv=await csv(183,studyCsv);
    assert(['2.513431','38.750436','64.223914'].every(s=>solesCsv.includes(s)));
    await fits();
    await select('study-scale','rmv');
    await select('study-pay','gross');
    assert.equal(await csv(183,studyCsv),curves);
    await p.locator('.studyChart').press('Home');
    for(let i=0;i<10;i++)await p.keyboard.press('ArrowRight');
    assert((await text('.studyTip')).includes('9.25 %'));
    await p.click('#study-table');
    assert((await text('.plotPanel tbody tr:nth-child(11)')).includes('48.36 %'));
    await p.click('#study-table');
    await select('study-age','young');
    assert((await csv(183,studyCsv)).includes('14.780814'));
    await select('study-age','all');
    assert(!/Muestra|Sample/.test(curves));
    assert(!/NaN|undefined/.test(curves));
    await select('study-scale','national');
    const baseCurve=await csv(183,studyCsv);
    await select('study-scale','lima');
    assert.notEqual(await csv(183,studyCsv),baseCurve);
    await select('study-view','median');
    await select('study-basis','index');
    assert((await csv(39,studyCsv)).includes('"100"'));
    await select('study-view','mean');
    await select('study-group','independent');
    await select('study-code','20');
    await select('study-area','urban');
    assert((await csv(13,studyCsv)).includes('Piura'));
    await select('study-view','density');
    await select('study-group','all');
    await p.click('[data-study=jump]');
    await p.waitForSelector('#study-profile');
    assert.equal(await p.inputValue('#study-code'),'20');
    assert.equal(await p.inputValue('#study-area'),'urban');
    assert.equal(await p.locator('.workerMatrix tbody tr').count(),7);
    const weighted=earnings.data['20'].urban['2025'].formal.workers.toLocaleString('en-US',{maximumFractionDigits:0});
    assert((await text('.workerMatrix')).includes(weighted));
    await p.focus('#worker-trend');
    await p.keyboard.press('Space');
    assert.equal(await p.locator('.workerMatrix').count(),0);
    assert(p.url().endsWith('/trend'));
    await select('study-profile','married');
    await p.click('#study-table');
    assert.equal(await p.locator('.workerTrend tbody tr').count(),13);
    await p.click('#worker-snapshot');
    assert.equal(await p.inputValue('#study-profile'),'married');
    assert((await text('.workerMatrix .highlight')).includes('Casados'));
    assert((await csv(234,studyCsv)).includes('Casados'));
    await select('study-year','2014');
    assert((await text('.dataOrigin')).includes('2014'));
    await p.click('.workerNav [href^="#workers/transitions"]');
    await p.waitForSelector('#worker-flow');
    assert.equal(await p.inputValue('#worker-year'),'2013');
    assert.equal(await p.locator('#worker-year option').count(),18);
    await select('worker-year','2024');
    for(const flow of workerFlows){
      await select('worker-flow',flow);
      const a=flow.split(':')[0];
      const stay=workerProfiles.enaho[2024][a+':'+a];
      assert((await text('.workerPanel th:last-child')).includes(stay.n.toLocaleString('en-US')));
    }
    await select('worker-flow','informal:formal');
    await select('worker-field','married');
    assert((await csv(252,studyCsv)).includes('Casados'));
    await p.uncheck('#worker-compare');
    assert.equal(await p.locator('.workerPanel thead th').count(),2);
    assert(!(await csv(126,studyCsv)).includes('Permanecen'));
    await select('worker-survey','epen');
    assert.equal(await p.locator('#worker-year option').count(),3);
    assert.equal(await p.inputValue('#worker-field'),'age');
    assert(!(await text('.workerPanel')).includes('Casados'));
    await p.check('#worker-compare');
    await select('worker-year','2022');
    await p.click('.workerNav [href^="#workers/events"]');
    await p.waitForSelector('.eventDot');
    assert.equal(await p.locator('.eventDot').count(),2);
    assert.equal(await p.locator('.originPlot .originDot').count(),4);
    assert.equal(await p.getAttribute('.originPlot','aria-valuemax'),'0');
    await select('worker-survey','enaho');
    assert.equal(await p.locator('.eventDot').count(),6);
    await p.locator('.eventPlot').press('ArrowLeft');
    assert.equal(await p.getAttribute('.eventPlot','aria-valuenow'),'-1');
    assert((await csv(6,studyCsv)).includes('556.8540232'));
    await p.click('#study-table');
    assert.equal(await p.locator('.workerEvent tbody tr').count(),6);
    await p.click('#study-table');
    await p.goto(base+'#workers/events');
    await p.waitForSelector('.eventPlot');
    assert.equal(await p.inputValue('#worker-year'),'pooled');
    assert.equal(await p.locator('#worker-year option').count(),19);
    assert.equal(await p.locator('.eventCI').count(),5);
    assert.equal(await p.locator('.originPlot .originPath').count(),2);
    assert.equal(await p.locator('.originPlot .originCI').count(),8);
    assert.equal(await p.getAttribute('.originPlot','aria-valuenow'),'1');
    assert.equal(await text('.originReadout .movers strong'),'37.2%');
    assert.equal(await text('.originReadout .stayers strong'),'83.2%');
    await p.locator('.originPlot').press('ArrowLeft');
    assert.equal(await text('.originReadout .movers strong'),'0%');
    assert.equal(await text('.originReadout .stayers strong'),'100%');
    await p.locator('.originPlot').press('ArrowLeft');
    assert.equal(await text('.originReadout .movers strong'),'100%');
    await p.locator('.originPlot').press('End');
    assert.equal(await text('.originReadout .movers strong'),'40.1%');
    await p.click('#origin-table');
    assert.equal(await p.locator('.originPanel tbody tr').count(),6);
    assert.equal(await p.locator('.eventDot').count(),6);
    const originCsv=await csv(12,'[data-study=origin-csv]');
    assert(originCsv.includes('37.2180428')&&!/NaN|undefined|null/.test(originCsv));
    await p.click('#origin-table');
    assert(await p.locator('.eventPlot svg').evaluate(svg=>{
      const points=Array.from(svg.querySelectorAll('.eventDot'),el=>
        [el.parentNode.transform.baseVal[0].matrix.e,el.cy.baseVal.value]);
      const path=svg.querySelector('.eventPath'),ci=svg.querySelector('.eventCI');
      const segments=path.getAttribute('d').match(/[ML][^ML]+/g);
      const zero=svg.querySelector('.eventZero').getPointAtLength(0).y;
      return segments.length===points.length&&Math.abs(points[2][1]-zero)<.01&&
        segments.every((s,i)=>s[0]===(i?'L':'M')&&s.slice(1).split(' ').every((v,j)=>Math.abs(+v-points[i][j])<.01))&&
        getComputedStyle(path).stroke!==getComputedStyle(ci).stroke;
    }));
    await p.locator('.eventPlot').press('Home');
    assert.equal(await text('.eventReadout div:last-child b'),'16');
    const pooledCsv=await csv(6,studyCsv);
    assert(pooledCsv.includes('Pares de años')&&!/NaN|undefined|null/.test(pooledCsv));
    await p.click('#study-table');
    assert.equal(await text('.workerEvent tbody tr:first-child td:last-child'),'16');
    await p.click('#study-table');
    await p.click('[data-study=gap]');
    assert(p.url().includes('#workers/events/enaho/pooled/informal:formal/gap'));
    assert.equal(await p.locator('.eventCI').count(),4);
    assert.equal(await p.locator('.eventDot').count(),6);
    assert.equal(await text('.eventReadout strong'),'−46.0 pp');
    assert.equal(await text('.originReadout .movers strong'),'37.2%');
    await p.locator('.eventPlot').press('ArrowLeft');
    assert.equal(await text('.eventReadout strong'),'−100 pp');
    assert((await text('.eventReadout')).includes('Por definición'));
    await p.locator('.eventPlot').press('ArrowLeft');
    assert.equal(await text('.eventReadout strong'),'0 pp');
    await p.locator('.eventPlot').press('End');
    assert.equal(await text('.eventReadout strong'),'−40.8 pp');
    assert((await text('.eventReadout')).includes('[−43.5, −38.1]'));
    await p.click('#study-table');
    assert.equal(await p.locator('.workerEvent tbody tr').count(),6);
    assert((await text('.workerEvent tbody tr:last-child')).includes('−40.8'));
    const gapCsv=await csv(6,studyCsv);
    assert(gapCsv.includes('puntos porcentuales')&&gapCsv.includes('-40.7920521')&&gapCsv.includes('-43.5175099'));
    await p.click('#study-table');
    await select('worker-year','2022');
    assert.equal(await p.getAttribute('[data-study=gap]','aria-pressed'),'true');
    assert.equal(await p.locator('.eventCI').count(),4);
    await select('worker-year','pooled');
    await p.click('[data-study=earnings]');
    assert((await text('.eventReadout strong')).startsWith('S/'));
    assert.equal(await p.locator('.eventCI').count(),5);
    await select('worker-survey','epen');
    assert.equal(await p.inputValue('#worker-year'),'pooled');
    assert.equal(await p.locator('#worker-year option').count(),4);
    assert.equal(await p.locator('.eventCI').count(),1);
    assert.equal(await text('.eventReadout div:last-child b'),'3');
    await fits();
    await p.goto(base+'#workers/events/epen/pooled/formal:informal/gap');
    await p.waitForSelector('[data-study=gap][aria-pressed=true]');
    assert.equal(await p.locator('.eventCI').count(),0);
    assert.equal(await p.locator('.eventDot').count(),2);
    assert.equal(await text('.eventReadout strong'),'−100 pp');
    assert((await text('.workerEvent h2')).includes('Empleo formal'));
    assert((await text('.studyHint')).includes('seguimiento'));
    await p.click('[data-study=earnings]');
    await select('worker-survey','enaho');
    await select('worker-flow','wageFormal:wageInformal');
    await select('worker-year','2009');
    assert(await p.isVisible('#studies [role=status]'));
    assert.equal(await p.locator('.originPanel').count(),0);
    await select('worker-year','2024');
    await p.waitForSelector('.eventDot');
    await fits();
    await p.click('.workerNav [href^="#workers/20/urban"]');
    await p.waitForSelector('#study-profile');
    assert.equal(await p.inputValue('#study-year'),'2014');

    await p.goto(base+'#ageProfiles/00/total/2025/all/youth/population');
    await p.waitForSelector('#profileBands');
    await p.click('#study-table');
    const youthShare=()=>text('.plotPanel tbody tr:first-child td:first-of-type');
    const beforeFilter=await youthShare();
    await p.click('#show-family');
    assert.equal(await youthShare(),beforeFilter);
    assert.equal(await p.locator('.plotPanel tbody tr').count(),2);
    await select('profileBase','employment');
    assert.notEqual(await youthShare(),beforeFilter);
    assert.equal(await p.locator('#show-unemployed').count(),0);
    await select('profileRegion','20');
    await select('profileSex','women');
    await p.reload();
    await p.waitForSelector('#show-family');
    assert.equal(await p.getAttribute('#show-family','aria-pressed'),'false');
    assert.equal(await p.inputValue('#profileSex'),'women');
    assert((await csv(8,studyCsv)).includes('Piura'));
    await click('nav','workHours');
    await p.waitForSelector('#profileCut');
    assert.equal(await p.inputValue('#profileRegion'),'20');
    await select('profileRegion','00');
    assert((await text('.detailBlock')).includes('46.0'));
    await select('profileJobs','main');
    await select('profileCut','cross');
    assert.equal(await p.locator('.detailBlock tr').count(),5);
    assert((await csv(404,studyCsv)).includes('41.023901'));
    await p.goto(base+'#tendencias/00/total/ocupacion/history/level/nominal/2025/young');
    await p.waitForSelector('#study-age');
    assert.equal(await p.inputValue('#study-age'),'young');
    assert((await csv(26,studyCsv)).includes(String(historical.ages.young['00'].total.ocupacion[12][0])));
    await select('study-frequency','quarter');
    await select('study-metric','horas');
    assert.equal(await p.inputValue('#study-age'),'young');
    assert((await csv(32,studyCsv)).includes(String(trends.quarter.ages.young['00'].total.horas.at(-1)[0])));
    await select('study-frequency','annual');
    await select('study-age','adult');
    assert((await csv(8,studyCsv)).includes(String(trends.annual.ages.adult['00'].total.horas.at(-1)[0])));
    await select('study-age','young');
    await click('nav','workers');
    await p.waitForSelector('#study-profile');
    assert.equal(await p.inputValue('#study-age'),'young');
    await select('study-age','all');
    await p.goto(base+'#contributions/payroll/2025/all/floor');
    await p.waitForSelector('#contributionSource');
    assert((await text('.contributionTable')).includes('15.96'));
    assert((await text('#studies .findingValue')).includes('+8.10'));
    assert.equal(await p.locator('.contributionMeter.health line').count(),8);
    await select('contributionFloor','proportional');
    assert((await text('#studies .findingValue')).includes('−8.10'));
    assert((await text('.contributionTable')).includes('7.86'));
    await select('contributionSource','formal');
    assert((await text('.contributionTable')).includes('11.01'));
    assert((await csv(8,'#contributionCSV')).includes('Pensión declarada'));

    await p.goto(base+'#transitions/00/02/T/2024/all/rate');
    await p.waitForSelector('#transitionRegion');
    assert.equal(await p.locator('#transitionMonth option').count(),12);
    assert.equal(await p.locator('.contractMatrix tbody tr').count(),7);
    for(const m of Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0'))){
      await select('transitionMonth',m);
      const expect=transitions.data['00']['2024-'+m];
      assert((await text('.contractMatrix')).includes(expect.total.T.toLocaleString('en-US')));
      assert((await text('.contractMatrix')).includes(expect.P[1].toLocaleString('en-US')));
    }
    await select('transitionMonth','02');
    for(const x of ['55.18 %','1.82 %','80.34 %','2,281,937','944,240','41,530'])assert((await text('.contractMatrix')).includes(x),x);
    assert((await text('.contractMatrix .findings')).includes('41,530'));
    await p.click('[data-destination=P_mismo]');
    assert.equal(await p.inputValue('#transitionFocus'),'P_mismo');
    assert.equal(await p.locator('.contractPlot .studyLine').count(),1);
    await p.click('[data-destination=all]');
    await select('transitionMonth','03');
    await select('transitionRegion','20');
    await select('transitionYear','2023');
    await select('transitionOrigin','P');
    assert((await text('.contractMatrix')).includes('107,574'));
    await select('transitionUnit','count');
    assert((await text('.contractPlot .lineLegend')).includes('26,345'));
    assert((await text('.contractMatrix .findings')).includes('26,345'));
    assert((await csv(60,'#detailCSV')).includes('2023-03'));
    await p.reload();
    await p.waitForSelector('#transitionYear');
    assert.equal(await p.inputValue('#transitionMonth'),'03');
    await select('transitionRegion','09');
    await select('transitionMonth','07');
    assert((await text('.contractMatrix tbody tr:last-child')).includes('—'));
    await p.click('#detailTable');
    assert.equal(await p.locator('.contractPlot tbody tr').count(),5);
    await p.click('#detailTable');
    await p.goto(base+'#underemployment/00/total/2024/rate');
    await p.waitForSelector('#underRegion');
    for(const x of ['18,344,229','8,145,522','44.40 %','13.51 %','60.75 %'])assert((await text('.underMatrix')).includes(x),x);
    await select('underRegion','20');
    await select('underArea','urban');
    assert((await text('.underGrid')).includes('44.45 %'));
    await select('underYear','2022');
    await select('underUnit','people');
    await p.focus('#under-trend');
    await p.keyboard.press('Enter');
    assert(p.url().endsWith('#underemployment/20/urban/2022/people/trend'));
    assert.equal(await p.locator('.underMatrix').count(),0);
    await p.click('#detailTable');
    assert.equal(await p.locator('.plotPanel tbody tr').count(),3);
    await p.click('#under-compare');
    assert.equal(await p.inputValue('#underYear'),'2022');
    assert.equal(await p.inputValue('#underUnit'),'people');
    assert(await p.isVisible('.underMatrix'));
    assert((await csv(39,'#detailCSV')).includes('Piura'));
    await click('nav','poverty');
    assert.equal(await p.inputValue('#povertyRegion'),'20');
    assert.equal(await p.inputValue('#povertyArea'),'urban');
    await select('povertyRegion','00');
    await select('povertyArea','total');
    assert((await text('.povertyLead')).includes('18,153,270'));
    assert((await text('.povertyFormal')).includes('54.40 %'));
    assert((await text('.povertyRates')).includes('9.44 %'));
    assert((await text('.povertyRates')).includes('25.93 %'));
    await select('povertyMeasure','people');
    assert((await text('.povertyFormal')).includes('454,733'));
    assert((await text('.povertyFormal')).includes('3,458,095'));
    for(const mode of ['mix','rate','share'])await select('povertyMeasure',mode);
    await select('povertyYear','2013');
    assert((await csv(7,'[data-poverty=csv]')).includes('2013'));
    await p.goto(base+'#mapa/20/urbana');
    await p.waitForSelector('#metric');
    // National analysis should never reinterpret a department as a comparison.
    await click('nav','workers');
    await p.waitForSelector('#study-industry');
    await select('study-code','00');
    await select('study-area','total');
    await select('study-industry','4');
    await select('study-year','2025');
    assert((await csv(234,'[data-study=csv]')).includes('Comercio'));
    await select('study-code','07');
    await select('study-area','rural');
    assert(await p.isVisible('#studies [role=status]'));
    await select('study-area','total');
    await select('study-code','00');
    await click('nav','mobility');
    await p.waitForSelector('#mobilitySource');
    await p.click('#mobilityMatrix');
    assert.equal(await p.inputValue('#mobilityInterval'),'quarter');
    assert((await text('#mob-1-0')).includes('11.19'));
    await select('mobilityInterval','month');
    assert((await text('#mob-1-0')).includes('11.45'));
    await p.click('#mobilityMode');
    await select('mobilityInterval','waves');
    await select('mobilitySource','epen');
    assert((await text('#mob-1-0')).includes('9.24'));
    await select('mobilityArea','young');
    await p.click('#mobilityHistory');
    assert((await csv(null,'[data-mobility=csv]')).includes('2024'));
    await click('nav','surveyGaps');
    await p.waitForSelector('#gapContrast');
    assert(p.url().endsWith('#surveyGaps/formal/mean/standard/sector'));
    assert((await text('.dataOrigin')).includes('Nacional'));
    assert.equal(await p.locator('.gapMark svg').count()>0,true);
    assert((await text('#studies .findingValue')).includes('36.8'));
    assert((await text('.gapConversion')).includes('186.4'));
    await select('gapContrast','gender');
    assert((await text('.gapBreakdown .gapBlocks tbody tr:first-child')).includes('−0.055'));
    assert((await text('#studies .findingValue')).includes('−15.8'));
    await select('gapContrast','formal');
    await p.click('#gapHours summary');
    assert((await csv(15,'#gapControlsCSV')).includes('EPEN'));
    await p.click('#gapShowTenure');
    assert((await csv(34,'#gapControlsCSV')).includes('ENAHO'));
    await select('gapContrast','formal');
    await p.focus('#gapTable');
    await p.keyboard.press('Enter');
    assert(await p.isVisible('.gapBlocks small'));
    await click('lang',1);
    assert((await text('#gapTable')).includes('chart'));
    await p.click('#gapTable');
    await select('gapContrast','gender');
    await p.click('#gapRobustness summary');
    await select('gapMethod','reweighted');
    await select('gapModel','base');
    await select('gapStat','gini');
    await p.reload();
    await p.waitForSelector('#gapCSV');
    assert(p.url().endsWith('#surveyGaps/gender/gini/reweighted/base'));
    assert((await text('.gapReading')).includes('Gini points'));
    await p.click('#studies summary');
    assert((await text('.gapSupport')).includes('Zero earnings'));
    const genderGini=gaps.contrasts.gender.models.base.stats.gini;
    const file=await csv(5+2*genderGini.methods.reweighted.blocks.length,'#gapCSV');
    assert(file.includes(String(100*genderGini.gap.value)) && file.includes('Women'));
    assert(file.includes('Standard error') && file.includes(String(100*genderGini.gap.se)));
    assert((await text('#studies')).includes('Kish'));
    assert(!/undefined|NaN/.test(file));
    let checkedWithheld=false;
    for(const c of contrasts)for(const method of ['standard','reweighted'])for(const stat of gapStats){
      await select('gapContrast',c);
      await select('gapMethod',method);
      await select('gapStat',stat);
      const fit=gaps.contrasts[c].models.base.stats[stat].methods[method];
      assert.equal(await p.isVisible('.gapWarning'),fit.status!=='ok');
      assert.equal(await p.isVisible('.gapBlocks'),fit.status!=='withheld');
      assert.equal(await p.locator('.gapSummary strong').count(),3);
      assert(!/undefined|NaN/.test(await text('#studies')));
      if(fit.status==='withheld' && !checkedWithheld){
        const data=await csv(5,'#gapCSV');
        assert(data.includes(String(gaps.contrasts[c].models.base.stats[stat].gap.value)));
        assert(data.includes('0.10 log points'));
        for(const row of data.split('\r\n').slice(-2))assert(row.includes('"Total","","","","Unstable breakdown withheld"'));
        checkedWithheld=true;
      }
    }
    assert(checkedWithheld);
    await click('lang',0);
    await p.goto(base+'#surveyGaps/20/invalid/invalid/invalid');
    await p.waitForURL('**/#surveyGaps/formal/mean/standard/sector');
    await p.goto(base+'#mapa/20/urbana');
    await p.waitForSelector('#metric');
    await click('nav','surveyGaps');
    await p.waitForSelector('#gapCSV');
    await click('nav','mapa');
    await p.waitForSelector('#territory');
    assert.equal(await p.inputValue('#territory'),'20');
    async function checkVarianceView(){
      await click('nav','variance');
      await p.waitForSelector('#varianceCSV');
      assert(p.url().endsWith('#variance/pairs/kss/level'));
      assert((await text('.dataOrigin')).includes('Nacional'));
      assert.equal(await p.locator('.varianceLines polyline').count(),4);
      assert.equal(await p.locator('.varianceLines circle').count(),20);
      const last=variance.windows.at(-1);
      assert.equal(await p.locator('.varianceCoverage tbody tr').count(),8);
      assert.equal(await p.locator('.varianceCompare tbody tr').count(),5);
      assert.equal(await p.locator('.varianceCompare [data-fit]').count(),last.fits.ho?4:3);
      await p.click('#varianceDetail-coverage');
      assert(await p.isVisible('.varianceCoverage'));
      await p.click('#varianceDetail-comparison');
      assert((await text('.varianceCompare')).includes('Covarianza simple'));
      assert((await text('.varianceAnova')).includes('Doble covarianza'));
      assert((await text('.varianceAnova')).includes('Varianza explicada'));
      assert.equal(await text('.varianceLine.firm span'),'7.17 %');
      assert.equal(await text('.varianceLine.total span'),'93.89 %');
      assert((await text('.varianceAnova .varianceNote')).includes('6.11 %'));
      assert.equal(await text('.varianceCompare tbody tr:nth-child(3) td.chosen'),last.fits.kss.covariance.toFixed(5));
      assert.equal(await text('.varianceLine.sorting strong'),last.fits.kss.sorting.toFixed(5));
      assert.equal(await text('.varianceLine.firm strong'),variance.windows.at(-1).fits.kss.firm.toFixed(5));
      if(last.fits.ho){
        await p.click('#akm-ho');
        assert.equal(await p.inputValue('#varianceFit'),'ho');
        assert.equal(await text('.varianceCompare tbody tr:nth-child(4) td.chosen'),last.fits.ho.correlation.toFixed(5));
        if(variance.windows.every(w=>w.fits.ho))assert.equal(await p.locator('.varianceLines polyline').count(),4);
      }
      await p.click('#akm-largest');
      await select('varianceWindow','2020');
      const firstSorting=variance.windows[0].fits.largest.sorting;
      assert(firstSorting<0);
      assert.equal(await text('.varianceLine.sorting strong'),firstSorting.toFixed(5).replace('-','−'));
      assert.equal(await text('.varianceLine.sorting span'),'−1.02 %');
      assert((await text('.varianceCompare')).includes('−'));
      await p.click('.varianceLine.worker [data-window="2022"]');
      assert.equal(await p.inputValue('#varianceWindow'),'2022');
      await select('varianceFit','plugin');
      await select('varianceUnit','change');
      const delta=variance.windows[2].fits.plugin.worker-variance.windows[0].fits.plugin.worker;
      near(+((await text('.varianceLine.worker strong')).replace('−','-')),delta);
      assert((await text('.varianceLine.total span')).includes((100*variance.windows[2].fits.plugin.r2).toFixed(2)+' %'));
      await p.reload();
      await p.waitForSelector('#varianceTable');
      assert(p.url().endsWith('#variance/pairs/plugin/change/2022'));
      await p.focus('#varianceTable');
      await p.keyboard.press('Enter');
      assert.equal(await p.locator('.varianceTrend tbody tr').count(),5);
      await p.click('#pair2021');
      assert.equal(await p.inputValue('#varianceWindow'),'2021');
      await click('lang',1);
      await p.waitForSelector('#varianceTable');
      assert((await text('#varianceTable')).includes('charts'));
      await p.click('#varianceTable');
      await select('varianceUnit','share');
      await select('varianceFit','largest');
      const w=variance.windows[1];
      assert.equal(await text('.varianceLine.firm strong'),(100*w.fits.largest.firm/w.fits.largest.adjusted).toFixed(2)+' %');
      const totals=variance.windows.map(d=>(100*d.fits.largest.r2).toFixed(2)+' %');
      const chart=await p.locator('.varianceLine.total svg').getAttribute('aria-label');
      for(const total of totals)assert(chart.includes(total));
      await p.click('#varianceTable');
      assert.deepEqual(await p.locator('.varianceTrend tbody td:last-child').allInnerTexts(),totals);
      await p.click('#varianceTable');
      await select('varianceFit','kss');
      await select('varianceWindow','pooled');
      assert(p.url().endsWith('#variance/pooled/kss/share'));
      assert.equal(await p.locator('.varianceLines svg,#varianceTable,#varianceUnit option[value="change"]').count(),0);
      assert.equal(await p.locator('.varianceCoverage tbody tr').count(),8);
      assert((await text('.varianceCoverage')).includes('13,377,802'));
      assert((await text('.varianceCoverage')).includes('181,378'));
      assert((await text('.varianceCompare')).includes('Correlation'));
      assert(!/Monte Carlo|residual|error variance/i.test(await text('.varianceTables')));
      assert.equal(await text('.varianceCompare tbody tr:last-child td.chosen'),variance.pooled.fits.kss.r2.toFixed(5));
      assert.equal(await text('.varianceLine.firm strong'),'12.99 %');
      assert.equal(await text('.varianceLine.worker strong'),'57.61 %');
      assert.equal(await text('.varianceLine.sorting strong'),'18.11 %');
      assert.equal(await text('.varianceLine.total strong'),'88.71 %');
      assert((await text('.varianceAnova')).includes('Explained variance'));
      assert((await text('.varianceAnova .varianceNote')).includes('11.29 %'));
      assert((await text('#studies .findings')).includes('12.99 %'));
      await p.click('#studies summary');
      assert((await text('.varianceMC')).includes('Monte Carlo'));
      assert((await text('#studies .studyMethod')).includes('millionths of a sol'));
      if(variance.pooled.fits.ho)assert((await text('#studies details')).includes('trace'));
      const rowCount=[...variance.windows,variance.pooled].reduce((n,d)=>n+(d.fits.ho?6:5),0);
      const exported=await csv(rowCount,'#varianceCSV');
      assert(!/undefined|NaN/.test(exported));
      assert(exported.includes('Covariance')&&exported.includes(String(variance.pooled.fits.kss.sorting)));
      assert(exported.includes(String(variance.pooled.mcse.sorting)));
      assert(exported.includes('R²') && exported.includes(String(variance.pooled.fits.kss.r2)));
      const [header,...rows]=exported.trim().split(/\r?\n/).map(row=>row.slice(1,-1).split('","'));
      const firms=header.indexOf('Firm (% of year-adjusted variance)');
      assert(firms>0);
      for(const row of rows){
        const adjusted=Number(row[header.indexOf('Year-adjusted variance')]);
        if(!adjusted){
          assert.deepEqual(row.slice(firms,firms+4),['','','','']);
          continue;
        }
        const [firm,worker,sorting,explained]=row.slice(firms,firms+4).map(Number);
        near(firm,100*row[header.indexOf('Firm variance')]/adjusted);
        near(worker,100*row[header.indexOf('Worker variance')]/adjusted);
        near(sorting,200*row[header.indexOf('Covariance')]/adjusted);
        near(firm+worker+sorting,explained);
        near(explained,100*row[header.indexOf('R²')]);
      }
      assert(!/residual|error variance/i.test(exported));
      if(variance.pooled.fits.ho)assert(exported.includes(String(variance.pooled.fits.ho.traceMCSE)));
      if(variance.pooled.samples.leaveout.maxLeverage!=null)assert(exported.includes(String(variance.pooled.samples.leaveout.maxLeverage)));
      assert(exported.includes('Payments at cap') && exported.includes(String(variance.pooled.samples.leaveout.atCap)));
      await click('lang',0);
      await p.waitForSelector('#varianceCSV');
      const spanish=await csv(rowCount,'#varianceCSV');
      assert(spanish.includes('Covarianza simple')&&spanish.includes('Empresa (% de la varianza ajustada por año)'));
      await p.goto(base+'#variance/pooled/kss/change');
      await p.waitForURL('**/#variance/pooled/kss/level');
      await p.goto(base+'#variance/20/invalid/invalid/invalid');
      await p.waitForURL('**/#variance/pairs/kss/level');
      await p.goto(base+'#mapa/20/urbana');
      await p.waitForSelector('#metric');
      await click('nav','variance');
      await p.waitForSelector('#varianceCSV');
      await click('nav','mapa');
      await p.waitForSelector('#territory');
      assert.equal(await p.inputValue('#territory'),'20');
    }
    await checkVarianceView();
    await click('nav','gender');
    await p.waitForSelector('#genderCSV');
    assert.equal(await p.locator('.genderScatter circle').count(),10);
    await p.locator('#studies .readGuide summary').first().press('Enter');
    assert(await p.isVisible('.genderSupport'));
    assert((await text('.genderSupport')).includes('19,384'));
    assert((await text('#studies .studyMethod')).includes('millonésimas de sol'));
    assert((await text('.genderSummary')).includes('0.064'));
    assert.equal(await p.getAttribute('.studyMethod a','href'),'https://doi.org/10.1093/qje/qjv038');
    await p.click('#genderSensitivity');
    assert(await p.isVisible('#genderChecks table'));
    await p.click('#genderTable');
    assert.equal(await p.locator('.genderPlot tbody tr').count(),10);
    await click('lang',1);
    await p.waitForSelector('#genderCSV');
    assert((await text('.genderSummary')).includes('0.185'));
    assert((await csv(70,'#genderCSV')).includes(String(main.sorting)));
    await click('nav','mapa');
    await p.waitForSelector('#territory');

    await p.setViewportSize({width:390,height:844});
    await p.evaluate(()=>document.fonts.ready);
    const panels=['tendencias','workers','distribution','mobility','exposure','poverty','underemployment','transitions','surveyGaps','variance','gender','ageProfiles','workHours','contributions'];
    for(const width of [320,390,800,1024,1366]){
      await p.setViewportSize({width,height:820});
      for(const lang of [0,1]){
        await click('lang',lang);
        assert(await p.getByRole('link',{name:lang?'Yarpuy repository on GitHub':'Repositorio de Yarpuy en GitHub'}).isVisible());
        const box=await github.boundingBox();
        assert(box.width>=44 && box.height>=44 && box.x+box.width<=width);
        const subtitle=p.locator(width<976?'.compactBrand small':'.brand small');
        assert.equal(await subtitle.innerText(),lang?'Peruvian Labor Market Observatory':'Observatorio del Mercado Laboral Peruano');
        assert(await subtitle.isVisible());
        assert(await subtitle.evaluate(el=>{
          const rect=el.getBoundingClientRect();
          return getComputedStyle(el).clipPath==='none' && rect.width>100 && rect.height>10 &&
            rect.left>=0 && rect.right<=innerWidth && rect.top>=0 && rect.bottom<=innerHeight;
        }),'Clipped brand subtitle at '+width+'px');
        for(const id of ['mapa','perfil',...Object.keys(data),...panels]){
          if(width<976)await p.click('[data-action="menu"]');
          await click('nav',id);
          if(panels.includes(id))await p.waitForSelector('#studies footer');
          await fits();
          const view=panels.includes(id)?'#studies':['mapa','perfil'].includes(id)?'#atlas':'#series';
          assert(!/undefined|NaN|\d+,\d{1,2} %/.test(await text(view)), id);
          assert((await p.locator(view+' footer').first().innerText()).startsWith(lang?'Note:':'Nota:'),id);
          if(id==='exposure'){
            await p.click('#rmv-between');
            await fits();
            await p.click('#rmvSize');
            await p.click('#rmvSplit');
            await p.click('.rmvCounts summary');
            await p.click('.rmvSteps summary');
            await fits();
            assert(await p.locator('.sizeComparison').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
            await p.click('#rmvSector');
            await fits();
            await p.click('#rmvCross');
            await p.click('#rmvSplit');
            await fits();
            assert(!/undefined|NaN/.test(await text('.rmvMatrix')));
            await p.click('[data-sector-id=commerce]');
            await fits();
            await p.click('#rmvMap');
            await p.click('#rmv-benchmark');
          }
          if(id==='payroll'){
            await select('dimension','sector_economico');
            await select('group','other');
            await fits();
          }

        }
      }
    }
    // Reopen default states to test both series concepts and all additional routes.
    for(const width of [320,390,800,1024,1366]){
      await p.setViewportSize({width,height:960});
      for(const lang of [0,1]){
        await click('lang',lang);
        await p.goto(base+'#earnings');
        await p.reload();
        await p.waitForSelector('#concept');
        assert.equal(await p.inputValue('#to'),'2025');
        await fits();
        if(width<736)assert(await p.isVisible('.view button span'));
        await click('view',1);
        assert.equal(await p.locator('#visual thead th').count(),await p.locator('#visual tbody tr:first-child > *').count());
        assert((await text('#visual')).includes('46,090'));
        await click('view',0);
        if(width===1366&&!lang)await screenshot('earnings');
        if(width===390&&!lang)await screenshot('mobile-earnings');
        await p.goto(base+'#minimum');
        await p.waitForSelector('#calendar');
        await fits();
        await p.focus('#plot');
        await p.keyboard.press('Home');
        assert((await text('#tip')).includes('2007'));
        await select('category','realRmv');
        await select('deflator','national');
        assert.equal(await p.inputValue('#from'),'2012-01');
        await p.goto(base+'#industry');
        await p.waitForSelector('.industryBar');
        await fits();
        assert((await text('.industryBars')).includes('32.37'));
        if(width===1366&&!lang)await screenshot('industry');
        await p.click('[data-industry="4"]');
        await p.waitForSelector('#study-industry');
        assert.equal(await p.inputValue('#study-industry'),'4');
        await fits();
        await p.goto(base+'#mobility');
        await p.waitForSelector('#mobilitySource');
        if(width===1366&&!lang)await screenshot('mobility');
        await p.goto(base+'#gender');
        await p.waitForSelector('.genderScatter circle');
        if(width===1366&&lang)await screenshot('gender');
        if(width===390&&lang)await screenshot('mobile');
        if(width<661){
          await p.goto(base+'#mapa/00/urbana');
          await p.click('.mapZoom');
          assert(await p.isVisible('.mapWindow.enlarged'));
          await fits();
          await p.click('.mapZoom');
        }
        if(width<976)await p.click('[data-action="menu"]');
        await click('nav','about');
        await p.waitForSelector('.about');
        assert.equal(await p.locator('.about a:not([data-copy] a)').count(),5);
        assert.equal(await p.locator('.about a[rel~="license"]').getAttribute('href'),ccBy);
        assert((await text('.about')).includes(lang?'Reuse and attribution':'Cómo reutilizar y citar'));
        assert.equal(await p.locator('.about [data-copy="about.intro"]').getAttribute('data-language'),lang?'en':'es');
        assert((await p.locator('.brand small').textContent()).includes(lang?'Peruvian':'Peruano'));
        await fits();
      }
    }
    // Check the links in a test clipboard, leaving the user's clipboard untouched.
    const link=async()=>{
      await p.evaluate(()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>window.testLink=value}})});
      await p.click('#share');
      return p.evaluate(()=>window.testLink);
    };
    async function png(selector){
      const [item]=await Promise.all([
        p.waitForEvent('download',{timeout:20000}),
        p.locator(selector).first().click()
      ]);
      const content=fs.readFileSync(await item.path());
      assert(item.suggestedFilename().endsWith('.png'));
      assert.equal(content.toString('ascii',1,4),'PNG');
      assert(content.readUInt32BE(16)>=2100);
      assert(content.length>12000);
    };
    await p.setViewportSize({width:1366,height:900});
    await click('lang',0);
    await p.goto(base+'#inicio');
    assert((await link()).endsWith('#inicio?lang=es'));
    await p.click('.interests [href="#surveyGaps"]');
    await p.click('.relatedStudy a[href="#gender"]');
    await p.waitForSelector('#genderCSV');
    assert.equal(await p.locator('#sidebar details[open]').getAttribute('data-topic'),'formalJobs');
    await p.click('.relatedStudy a[href^="#surveyGaps/gender"]');
    await p.waitForSelector('#gapContrast');
    assert.equal(await p.inputValue('#gapContrast'),'gender');
    assert.equal(await p.locator('#sidebar details[open]').getAttribute('data-topic'),'laborIncome');
    await p.goto(base+'#home');
    await p.waitForSelector('#homeCSV');
    await png('.homeGraphic .png');
    for(const id of ['empleados','ocupacion','informal','cuenta','earnings','payroll']){
      await p.click('#pick-'+id);
      assert.equal(await p.getAttribute('#pick-'+id,'aria-pressed'),'true');
      const file=await csv(null,'#homeCSV');
      assert(!/undefined|NaN/.test(file));
      await p.click('#homeTable');
      assert.equal(await p.locator('.homeGraphic tbody tr').count(),file.split('\n').length-1);
      await p.click('#homeTable');
    }
    await p.click('.homeOptions a');
    await p.waitForSelector('#dimension');
    assert.equal(await p.inputValue('#dimension'),'total');
    await select('dimension','departamento');
    await select('group','Piura');
    await select('from','2023-01');
    await click('view',1);
    const payrollUrl=await link();
    await p.goto(base+'#home/earnings');
    await p.click('.homeOptions a');
    assert.equal(await p.inputValue('#category'),'allPaid');
    assert.equal(await p.inputValue('#deflator'),'national');
    await p.goto(payrollUrl);
    assert.equal(await p.inputValue('#group'),'Piura');
    assert.equal(await p.inputValue('#from'),'2023-01');
    assert(await p.isVisible('#visual table'));
    await p.goto(base+'#employment');
    await select('profile','2026Q2');
    await select('group','rural');
    assert((await text('#note')).includes('referencial'));
    // Editing a page should leave the figure, focus, selection and URL alone.
    const editedPath='**/textos/es.md',original=mitText(path.join(publicDir,'textos/es.md'));
    const originalUrl=p.url(),figure=await p.locator('#visual').elementHandle();
    await p.focus('#group');
    let edited=original.replace('<!-- employment.intro -->','<!-- employment.intro -->\n**Vista previa**\n\n');
    await p.route(editedPath,r=>r.fulfill({body:edited,contentType:'text/markdown'}));
    const preview='#seriesIntro strong:text-is("Vista previa")';
    await p.waitForSelector(preview);
    edited+='\n<!-- employment.intro -->';
    await p.waitForSelector('#copyWarning');
    assert(await p.isVisible(preview));
    await p.unroute(editedPath);
    await p.waitForSelector('#copyWarning',{state:'hidden'});
    assert(!await p.isVisible(preview));
    assert.equal(await p.inputValue('#group'),'rural');
    assert.equal(await p.inputValue('#profile'),'2026Q2');
    assert(await p.locator('#group').evaluate(el=>document.activeElement===el));
    assert(await figure.evaluate(el=>el.isConnected));
    assert.equal(p.url(),originalUrl);
    await p.goto(base+'#earnings');
    await select('growthBase','2020');
    await png('#growth .png');
    const growthFile=await csv(24,'#growthCSV');
    assert(growthFile.includes('P10')&&growthFile.includes('RMV'));
    await p.click('#growthMode');
    await click('lang',1);
    assert.equal(await p.inputValue('#growthBase'),'2020');
    assert.equal(await p.locator('#growth tbody tr').count(),6);
    await p.goto(base+'#distribution/00/total/2025/nominal/density/level/all');
    await p.click('#toPerspective');
    await p.waitForSelector('#perspectiveAmount');
    await select('perspectiveGroup','informal');
    await p.fill('#perspectiveAmount','1300');
    assert((await text('#perspectiveResult')).includes('60'));
    assert(!(await link()).includes('1300'));
    await click('lang',0);
    await p.waitForSelector('#perspectiveGroup');
    assert.equal(await p.inputValue('#perspectiveGroup'),'informal');
    assert.equal(await p.inputValue('#perspectiveAmount'),'');
    await p.goto(base+'#underemployment/20/urban/2024/rate');
    assert.deepEqual(await p.locator('#underYear option').allTextContents(),['2022','2023','2024']);
    await p.click('.relatedStudy [href^="#perspective/epen2025"]');
    await p.waitForSelector('#imrZone');
    assert.equal(await p.inputValue('#perspectiveDataset'),'epen2025');
    assert.equal(await p.inputValue('#perspectiveRegion'),'20');
    assert.equal(await p.inputValue('#perspectiveArea'),'urban');
    assert.equal(await p.inputValue('#perspectiveConcept'),'both');
    assert.match(await text('#imrOrigin'),/Estimación propia/);
    assert.match(await text('#imrValue'),/904.20.*1,013.62/);
    await select('imrZone','d');
    await select('weeklyHours','full');
    await p.fill('#perspectiveAmount','1013.61');
    assert.match(await text('#jobResult'),/subempleo por ingresos/);
    await p.fill('#perspectiveAmount','1013.62');
    assert.match(await text('#jobResult'),/empleo adecuado/);
    await p.click('#imrSchedule summary');
    assert.equal(await text('#imrSchedule .imrSelected'),'1,013.62');
    const imrExport=await csv(28,'#imrCSV');
    assert(imrExport.includes('1013.617801714')&&imrExport.includes('Yarpuy')&&!imrExport.includes('1013.62'));
    await p.goto(base+'#underemployment/20/urban/2024/rate');
    await p.click('.relatedStudy [href^="#perspective/epen2024"]');
    await p.waitForSelector('#imrZone');
    assert.equal(await p.inputValue('#perspectiveRegion'),'20');
    assert.equal(await p.inputValue('#perspectiveArea'),'urban');
    await select('imrZone','d');
    await select('perspectiveGroup','informal');
    await p.fill('#perspectiveAmount','1500.08');
    await select('weeklyHours','full');
    assert((await text('#jobResult')).includes('empleo adecuado'));
    const compareUrl=await link();
    assert(compareUrl.includes('epen2024/20/urban/informal/4/d/density/both'));
    assert(!compareUrl.includes('1500')&&!compareUrl.includes('full'));
    await click('lang',1);
    assert.equal(await p.inputValue('#perspectiveAmount'),'');
    assert.equal(await p.inputValue('#weeklyHours'),'');
    assert.equal(await p.inputValue('#imrZone'),'d');
    await p.goto(base+'#inicio');
    await p.click('.incomeLink');
    await p.waitForSelector('#incomeFigure svg');
    assert.equal(await p.inputValue('#perspectiveDataset'),'epen2025');
    assert.equal(await p.inputValue('#incomeView'),'density');
    assert.equal(await p.inputValue('#perspectiveConcept'),'main');
    assert.equal(await p.locator('.earningsDensity').count(),1);
    await p.locator('#incomeFigure svg').press('Home');
    for(let i=0;i<10;i++)await p.keyboard.press('ArrowRight');
    assert((await text('#incomeFigure .axisLabel')).includes('S/ 1,000'));
    assert(!await p.isVisible('#employmentTest'));
    await select('incomeView','hist');
    assert.equal(await p.locator('#incomeFigure rect').count(),21);
    await p.goto(compareUrl);
    await p.waitForSelector('#imrZone');
    assert.equal(await p.inputValue('#imrZone'),'d');
    assert.equal(await p.inputValue('#perspectiveAmount'),'');
    await p.goto(base+'#mobility');
    await p.waitForSelector('.destinations');
    assert.equal(await p.locator('.destinations button').count(),6);
    await p.click('#to-2');
    assert.equal(await p.inputValue('#mobilityDestination'),'2');
    await select('mobilityOrigin','0');
    assert((await text('.destinations')).includes('1,938'));
    await png('.destinations + .png');
    await p.click('.piura summary');
    assert.equal(await p.locator('.piura .destination').count(),7);
    assert((await text('.piura')).includes('49.83'));
    assert((await csv(7,'#piuraCSV')).includes('799'));
    await select('piuraPair','pooled');
    await csv(8,'#piuraCSV');
    await p.click('#mobilityProfiles');
    for(const flow of ['if','fi','wageIF','wageFI']){
      await select('mobilityFlow',flow);
      assert((await csv(null,'[data-mobility=csv]')).includes('2024'));
      await fits();
    }
    await p.click('#mobilityBars');
    await select('mobilityYear','2007');
    await select('mobilitySource','epen');
    assert(await p.isVisible('.routeNotice'));
    await p.goto(base+'#surveyGaps');
    await p.waitForSelector('.gapMark');
    await png('.gapBreakdown + .png');
    for(const width of [320,390,800,1024,1366]){
      await p.setViewportSize({width,height:width===390?844:920});
      for(const lang of [0,1]){
        await click('lang',lang);
        for(const [page,selector] of Object.entries({inicio:'.opening',perfil:'.regionalQuality',perspective:'#perspectiveAmount',home:'.snapshot',gender:'.genderScatter circle',mobility:'.destinations',surveyGaps:'.gapMark',methods:'.methods'})){
          await p.goto(base+'#'+page);
          await p.waitForSelector(selector);
          if(page==='inicio'){
            const links=p.locator('[data-copy="inicio.intro"] a');
            const here=lang?'here':'aquí';
            assert.deepEqual(await links.allTextContents(),[here,here]);
            assert.deepEqual(await links.evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href'))),['#about','#methods']);
            assert.notEqual(await links.first().getAttribute('aria-label'),await links.last().getAttribute('aria-label'));
          }
          if(['home','methods'].includes(page)){
            const link=p.locator('#studies .payrollSource');
            assert.equal(await link.getAttribute('href'),payrollSourceUrl);
            assert.equal(await link.getAttribute('target'),'_blank');
            assert.match(await link.innerText(),/datos abiertos|open data/);
          }
          if(page==='methods'){
            const repos=p.getByRole('navigation',{name:lang?'GitHub repositories':'Repositorios en GitHub'}).getByRole('link');
            assert.equal(await repos.count(),sourceRepos.length);
            for(const [i,url] of sourceRepos.entries()){
              const link=repos.nth(i);
              assert(await link.isVisible());
              assert.equal(await link.getAttribute('href'),url+(lang?'#english':'#español'));
              assert.equal(await link.getAttribute('target'),'_blank');
              assert.equal(await link.getAttribute('rel'),'noopener noreferrer');
            }
          }
          if(page==='perspective'){
            await select('perspectiveRegion','20');
            await select('perspectiveArea','urban');
            await select('perspectiveGroup','informal');
            await select('imrZone','d');
            await p.fill('#perspectiveAmount','1500');
            assert.equal(await p.inputValue('#perspectiveConcept'),'main');
            await p.locator('#perspectiveAmount').blur();
            await p.evaluate(()=>window.scrollTo(0,0));
            assert.equal(await p.locator('.imrRule,.ownRule').count(),2);
            assert.equal(await p.locator('.decileScale .selected').textContent(),'8');
            await p.click('#imrSchedule summary');
            await fits();
            assert(await p.locator('#imrSchedule .atlasScroll').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
            await p.click('#imrSchedule summary');
            await p.evaluate(()=>window.scrollTo(0,0));
          }
          await p.evaluate(()=>document.fonts.ready);
          await fits();
          if(process.env.PREVIEW_DIR&&[390,1366].includes(width)&&page!=='methods'){
            await p.mouse.move(0,0);
            await screenshot('revision/'+page+'-'+(lang?'en':'es')+'-'+width);
            if(page==='mobility'){
              await p.click('#mobilityProfiles');
              await p.waitForSelector('#mobilityFlow');
              await fits();
              await screenshot('revision/profiles-'+(lang?'en':'es')+'-'+width);
            }
            if(page==='surveyGaps'){
              await p.click('#gapHours summary');
              await p.click('#gapShowTenure');
              await fits();
              await screenshot('revision/robustness-'+(lang?'en':'es')+'-'+width);
            }
            if(page==='perspective'){
              await select('perspectiveGroup','all');
              await select('perspectiveConcept','secondary');
              assert.equal(await p.inputValue('#perspectiveAmount'),'');
              await p.fill('#perspectiveAmount','650');
              await p.locator('#perspectiveAmount').blur();
              await p.evaluate(()=>window.scrollTo(0,0));
              await fits();
              await screenshot('revision/secondary-'+(lang?'en':'es')+'-'+width);
              await p.click('#incomeLinks a[href*="/secundaria/"]');
              await p.waitForSelector('#study-metric');
              assert.equal(await p.inputValue('#study-metric'),'secundaria');
              assert.equal(await p.inputValue('#study-code'),'20');
              assert.equal(await p.inputValue('#study-frequency'),'annual');
              await select('study-frequency','history');
              await select('study-code','00');
              await select('study-area','total');
              await select('study-year','2025');
              await p.locator('#study-year').blur();
              await p.evaluate(()=>window.scrollTo(0,0));
              await fits();
              await screenshot('revision/second-job-'+(lang?'en':'es')+'-'+width);
            }
            if(page==='gender'&&width===390){
              await p.click('[data-action="menu"]');
              assert(await p.isVisible('#sidebar [data-topic="formalJobs"][open] [data-id="gender"]'));
              await screenshot('revision/menu-'+(lang?'en':'es')+'-390');
              await p.keyboard.press('Escape');
            }
          }
        }
      }
    }
    // Year-over-year comparisons always use the same calendar period and scope.
    const payRoute='#payroll?group=nacional&mode=raw&category=all&transform=level&from=2020-01&to=2025-12';
    const trendRoute='#tendencias/00/total/informal/annual/level/nominal/2025';
    await p.goto(base+trendRoute);
    await p.waitForSelector('#study-basis');
    await click('lang',0);
    assert.equal(await p.locator('.annualPreview button').count(),2);
    await p.click('[data-growth=yoyPct]');
    assert.equal(await p.inputValue('#study-basis'),'yoyPct');
    assert((await text('.lineLegend')).includes('-1.11 %'));
    assert((await text('#studies .findings')).includes('-0.79 p.p.'));
    await p.locator('.studyChart').press('End');
    assert((await text('.studyTip')).includes('2025 vs. 2024'));
    await p.click('#study-table');
    assert((await text('.plotPanel tbody')).includes('70.95 % → 70.16 %'));
    const relativeExport=await csv(8,studyCsv);
    assert(relativeExport.includes('Nivel de referencia')&&relativeExport.includes('2024'));
    await p.click('#study-table');
    await select('study-metric','n_asal_formal');
    assert((await text('.lineLegend')).includes('6.33 %'));
    await select('study-frequency','history');
    assert((await text('.lineLegend')).includes('6.14 %'));
    await select('study-metric','n_secundaria');
    assert((await text('.lineLegend')).includes('-7.04 %'));
    await select('study-metric','secundaria');
    assert.equal(await p.inputValue('#study-basis'),'yoyPct');
    await click('lang',1);
    assert.equal(await p.inputValue('#study-basis'),'yoyPct');
    assert((await text('.lineLegend')).includes('-8.19 %'));
    await p.goto(base+'#informality?group=nacional&mode=raw&category=all&transform=yoyPct&from=2025Q4&to=2025Q4');
    await p.waitForSelector('#transform');
    const iRates=data.informality.groups.nacional.raw;
    assert((await csv(2)).includes(String(100*(iRates.at(-1)[0]/iRates.at(-5)[0]-1))));
    await p.goto(base+payRoute);
    await p.waitForSelector('#payMetric');
    await p.click('[data-growth=yoy]');
    assert((await text('#seriesFinding')).includes('4,391,815'));
    assert((await text('#seriesFinding')).includes('4.78 %'));
    await select('payFrequency','quarter');
    assert((await text('#summary')).includes('4.61 %'));
    await select('payFrequency','annual');
    assert((await text('#summary')).includes('6.16 %'));
    await select('from','2025');
    const exportJobs=await csv(1);
    assert(exportJobs.includes('2024')&&exportJobs.includes('2025'));
    const annualUrl=await link();
    await select('payMetric','meanReal');
    assert((await text('#summary')).includes('3.09 %'));
    const payExport=await csv(12);
    assert(payExport.includes('4099340')&&!payExport.includes('undefined'));
    await select('payMetric','medianReal');
    assert((await text('#summary')).includes('4.76 %'));
    await select('payMetric','mean');
    assert((await text('#summary')).includes('4.43 %'));
    await select('payMetric','median');
    assert((await text('#summary')).includes('6.12 %'));
    await select('dimension','size');
    await select('group','size5');
    await select('payMetric','posts');
    assert((await text('#summary')).includes('5.29 %'));
    await click('lang',0);
    assert.equal(await p.inputValue('#group'),'size5');
    await p.goto(annualUrl);
    assert.equal(await p.inputValue('#payFrequency'),'annual');
    assert.equal(await p.inputValue('#from'),'2025');
    assert.equal(await p.inputValue('#transform'),'yoy');
    await click('view',1);
    assert((await text('#visual table')).includes('4,129,138'));
    await click('view',0);
    // A fixed 2022 reference is independent of the first visible observation.
    const columns=async (selector,count)=>{
      const geometry=await p.locator(selector).evaluate(el=>{
        const zero=el.querySelector('.zeroAxis')?.getPointAtLength(0).y;
        const bars=[...el.querySelectorAll('.changeBar')].map(b=>b.getBBox());
        return [bars.length,Number.isFinite(zero)&&bars.every(b=>b.width>0&&b.height>=0&&
          Math.min(Math.abs(b.y-zero),Math.abs(b.y+b.height-zero))<.001),
          el.querySelectorAll('polyline,circle,path[stroke-linejoin="round"]').length];
      });
      assert.deepEqual(geometry,[count,true,0]);
    };
    await p.setViewportSize({width:1366,height:920});
    await p.goto(base+trendRoute);
    await p.waitForSelector('#study-basis');
    await click('lang',0);
    await p.click('#studies [data-growth=index]');
    assert.equal(await p.inputValue('#study-basis'),'index');
    assert.equal(await p.locator('.studyChart .indexGuide').count(),1);
    await p.click('[data-select=ocupacion]');
    assert.equal(await p.inputValue('#study-basis'),'index');
    await select('study-frequency','quarter');
    await select('study-metric','ingreso_principal');
    const qIndex=await csv(32,studyCsv);
    assert(qIndex.split('\n')[1].includes('"100","index"')&&qIndex.includes('2022 T1 = 100'));
    await select('study-metric','informal');
    await select('study-frequency','history');
    const historyIndex=await csv(26,studyCsv);
    const informalSeries=require('./public/history.json').annual.data['00'].total.informal;
    const baseValue=informalSeries[9][0];
    assert(historyIndex.split('\n')[1].includes(String(100*(informalSeries[0][0]/baseValue))));
    assert(historyIndex.split('\n')[10].includes('"100","index"'));
    assert((await text('#studies .findings')).includes('2022'));
    await p.locator('.studyChart').press('Home');
    assert((await text('.studyTip')).includes('2013 vs. 2022'));
    assert((await text('.studyTip')).includes('97.42'));
    await p.locator('.studyChart').press('Escape');
    await png('#studies .plotPanel + .png');
    await p.click('#study-table');
    assert((await text('.plotPanel table')).includes('75.70 % → 73.74 %'));
    await p.click('#study-table');
    await select('study-code','10');
    await select('study-metric','desempleo');
    const suppressed=(await csv(26,studyCsv)).split('\n').slice(1,14);
    assert(suppressed.every(r=>r.includes('"","index"')&&r.includes('"2022","1"')));
    await select('study-code','00');
    await select('study-metric','informal');
    await select('study-basis','yoy');
    await columns('.studyChart',24);
    await select('study-basis','yoyPct');
    await select('study-frequency','annual');
    await columns('.studyChart',6);
    await select('study-frequency','quarter');
    await columns('.studyChart',24);
    await p.locator('.studyChart').press('Home');
    assert((await text('.studyTip')).includes('2023 T1 vs. 2022 T1'));
    await p.goto(base+'#distribution/00/total/2025/national/median/yoy/all');
    await p.waitForSelector('.studyChart .zeroAxis',{state:'attached'});
    await columns('.studyChart',36);
    await p.goto(base+payRoute);
    await p.waitForSelector('#payMetric');
    await p.click('#series [data-growth=index]');
    assert.equal(await p.inputValue('#from'),'2020-01');
    const monthlyIndex=(await csv(72)).split('\n');
    assert(monthlyIndex[1].includes(String(100*(jobs[0][0]/jobs[24][0]))));
    assert(monthlyIndex[25].includes('"100","Índice"'));
    await p.locator('#plot').press('Home');
    assert((await text('#tip')).includes('98.48'));
    await select('payFrequency','quarter');
    assert((await csv(24)).split('\n')[9].includes('"100","Índice"'));
    assert((await text('#summary')).includes('2022 T1 = 100'));
    await select('payFrequency','annual');
    assert((await text('#summary')).includes('112.75'));
    await select('to','2020');
    assert((await text('#summary')).includes('85.47'));
    assert.equal(await p.locator('#chart .indexGuide').count(),1);
    await select('to','2025');
    await select('from','2024');
    assert.equal(await p.locator('#chart .indexGuide').count(),1);
    assert((await csv(2)).includes('3887643.75'));
    await click('view',1);
    assert((await text('#visual table')).includes('2022'));
    await click('view',0);
    await select('from','2020');
    await select('transform','yoy');
    await columns('#chart',5);
    await select('payFrequency','quarter');
    await columns('#chart',20);
    await png('#panel + .png');
    await select('payFrequency','month');
    await columns('#chart',60);
    await p.locator('#plot').press('Home');
    assert((await text('#tip')).includes('ene 2021 vs. ene 2020'));
    await p.locator('#plot').press('End');
    assert((await text('#tip')).includes('dic 2025 vs. dic 2024'));
    await p.goto(base+'#informality?group=nacional&mode=raw&category=all&transform=index&from=2012Q1&to=2025Q4');
    await p.waitForSelector('#chart .indexGuide',{state:'attached'});
    assert((await csv(112)).split('\n')[1].includes(String(100*(iRates[0][0]/iRates[40][0]))));
    await select('transform','yoyPct');
    await columns('#chart',104);
    await p.setViewportSize({width:390,height:844});
    await p.goto(base+'#minimum?group=nacional&mode=lima&category=all&transform=yoy&from=2007-01&to=2025-12&calendar=minimum');
    await p.waitForSelector('#plot.wideHistory');
    await columns('#chart',432);
    await p.locator('#plot').press('End');
    assert((await text('#tip')).includes('dic 2025'));
    await fits();
    await png('#panel + .png');
    await p.locator('#plot').press('Home');
    assert((await text('#tip')).includes('ene 2008'));
    // Compare the same three job categories in one territory. Quarterly EPEN has shares only.
    const byGroup='#tendencias/00/total/n_categorias/history/index/nominal/2025';
    const incomeRoute='#earnings?group=nacional&mode=national&category=all&concept=mainPay&stat=median&transform=level&from=2013&to=2025';
    const regionWages='#distribution/20/total/2025/national/median/indexRmv/all';
    await p.setViewportSize({width:1366,height:920});
    await p.goto(base+trendRoute);
    await p.click('#studies [data-study=categories]');
    assert.equal(await p.inputValue('#study-metric'),'n_categorias');
    assert.equal(await p.inputValue('#study-basis'),'index');
    assert.equal(await p.locator('#studies .lineLegend .studyLine').count(),3);
    assert((await text('.lineLegend')).includes('120.17'));
    await select('study-frequency','history');
    const groupLink=await link();
    assert(groupLink.includes(byGroup));
    const nationalFile=await csv(39,studyCsv);
    for(const name of ['Asalariados formales','Asalariados informales','Independientes'])assert(nationalFile.includes(name));
    await p.locator('.studyChart').press('End');
    for(const amount of ['116.10','102.70','99.48'])assert((await text('.studyTip')).includes(amount));
    await select('study-basis','yoy');
    await columns('.studyChart',36);
    await select('study-frequency','annual');
    await columns('.studyChart',9);
    await select('study-frequency','quarter');
    assert.equal(await p.inputValue('#study-metric'),'s_categorias');
    assert.equal(await p.inputValue('#study-basis'),'yoyPct');
    assert((await text('#studies .routeNotice')).includes('participación'));
    await columns('.studyChart',36);
    await select('study-basis','index');
    const sharesFile=await csv(48,studyCsv);
    assert(sharesFile.includes('2022 T1 = 100')&&sharesFile.includes('formales (%)'));
    assert((await text('.lineLegend')).includes('124.73'));
    await select('study-code','20');
    await select('study-area','urban');
    await select('study-metric','n_categorias');
    assert.equal(await p.inputValue('#study-frequency'),'annual');
    assert.equal(await p.inputValue('#study-code'),'20');
    await click('lang',1);
    assert.equal(await p.inputValue('#study-area'),'urban');
    assert((await text('.lineLegend')).includes('Self-employed'));
    await click('lang',0);
    await p.goto(groupLink);
    await p.waitForSelector('#study-basis');
    assert.equal(await p.inputValue('#study-frequency'),'history');
    await png('#studies .plotPanel + .png');

    // The statutory reference has no survey sample. Compare with the right CPI and time window.
    await p.goto(base+incomeRoute);
    await p.click('#series [data-growth=indexRmv]');
    assert.equal(await p.locator('#chart polyline.series').count(),5);
    const summarySelector='#series .wageComparison';
    for(const amount of ['+7.99 %','+2.65 %','5.35 p.p. más'])assert((await text(summarySelector)).includes(amount));
    await p.locator('#plot').press('Home');
    assert((await text('#tip')).includes('RMV real'));
    assert(!/undefined|NaN/.test(await text('#tip')));
    await click('view',1);
    assert(!/undefined|NaN/.test(await text('#visual table')));
    assert.equal(await p.locator('#visual tbody tr').count(),13);
    await click('view',0);
    const wagesFile=await csv(52);
    assert(wagesFile.includes('1097.570187')&&wagesFile.includes('102.64519')&&wagesFile.includes('5.348'));
    await select('category','groups');
    assert.equal(await p.locator('#chart polyline.series').count(),4);
    await select('payStat','mean');
    await select('category','regular');
    assert.equal(await p.locator('#chart polyline.series').count(),2);
    assert((await text(summarySelector)).includes('1.96 p.p. menos'));
    await select('from','2024');
    await select('deflator','lima');
    assert((await csv(2)).includes('102.54014'));
    await click('lang',1);
    const wageLink=await link();
    assert(wageLink.includes('indexRmv')&&wageLink.includes('category=regular'));
    assert((await text(summarySelector)).includes('Real minimum wage'));
    await select('concept','legacyPay');
    assert.equal(await p.inputValue('#transform'),'indexRmv');
    await select('deflator','national');
    assert((await csv(42)).includes('103.1777'));
    await p.goto(wageLink);
    assert.equal(await p.inputValue('#payStat'),'mean');
    assert.equal(await p.inputValue('#from'),'2024');
    await png('#panel + .png');
    await click('lang',0);
    await p.goto(base+regionWages);
    await p.waitForSelector('#studies .wageComparison');
    assert((await csv(39,studyCsv)).includes('102.64519'));
    await select('study-scale','nominal');
    assert.equal(await p.inputValue('#study-basis'),'index');
    assert.equal(await p.locator('#studies .wageComparison').count(),0);
    await p.goto(base+'#tendencias/00/total/ingreso_principal/quarter/level/nominal/2025');
    await p.click('#studies [data-study=wages]');
    assert.equal(await p.inputValue('#study-scale'),'national');
    assert((await text('.lineLegend')).includes('105.29'));
    assert((await csv(32,studyCsv)).includes('105.29269'));
    await select('study-frequency','annual');
    assert((await text('.lineLegend')).includes('102.65'));
    await png('#studies .plotPanel + .png');
    // Compare one category at a time, annual common domains only.
    const bothRoute='#methods/00/total/n_asal_informal/compare/index/nominal/2025';
    await p.goto(base+byGroup);
    await p.waitForSelector('#study-frequency');
    assert.equal(await p.locator('#study-frequency option[value=compare],#study-frequency option[value=benchmark],[data-study=surveys]').count(),0);
    await click('nav','methods');
    await p.click('.methods [data-source=compare]');
    await p.waitForSelector('.surveyCompare .studyChart');
    assert.equal(await p.inputValue('#study-metric'),'n_asal_informal');
    assert.equal(await p.locator('.surveyCompare > .pairedReading table').count(),3);
    for(const v of ['102.70','95.36'])assert((await text('.lineLegend')).includes(v));
    for(const v of ['277,464','34,448'])assert((await text('.sectorCheck')).includes(v));
    assert((await link()).includes(bothRoute));
    await p.click('.surveyCompare details summary');
    for(const value of ['+1.44 %','-3.40 %','-1.21 %','-6.04 %'])assert((await text('.studyMethod')).includes(value),value);
    await p.click('.surveyCompare details summary');
    // Industry and employer are different dimensions. Detail controls preserve the main plot.
    const svc='.serviceLens',svcCsv='[data-study=sectors]';
    const mainLegend=await text('.lineLegend');
    for(const v of ['+221.6','+69.9','-48.4','+65.9','+54.2','+50.8','+49.9','+153.4','-89.6','+243.0']){
      assert((await text(svc)).includes(v),v);
    }
    assert.equal(await p.locator('.gapScale rect').count(),9);
    const industryFile=await csv(16,svcCsv);
    for(const v of ['221582','243016','P — Educación'])assert(industryFile.includes(v),v);
    await select('study-employer','privado');
    for(const v of ['+49.6','+47.7','+44.7'])assert((await text(svc)).includes(v),v);
    assert.equal(await p.locator('.gapScale rect').count(),7);
    await select('study-interval','2023-2024');
    const serviceLink=await link();
    assert(serviceLink.includes(bothRoute+'/2023-2024/privado'));
    await click('lang',1);
    assert.equal(await p.inputValue('#study-employer'),'privado');
    assert.equal(await p.inputValue('#study-interval'),'2023-2024');
    assert((await csv(14,svcCsv)).includes('Private'));
    await select('study-employer','publico');
    assert.equal(await p.locator('.gapScale rect').count(),2);
    assert((await text(svc)).includes('Education, health and social work'));
    await select('study-interval','2025');
    assert((await text(svc)).includes('2,442.0'));
    await select('study-metric','n_asal_formal');
    assert.equal(await p.locator('.gapScale rect').count(),3);
    assert((await text(svc)).includes('—'));
    assert(!(await csv(10,svcCsv)).match(/undefined|NaN/));
    await p.goto(serviceLink);
    await p.waitForSelector('#study-employer option[value="privado"]:checked',{state:'attached'});
    assert.equal(await p.inputValue('#study-interval'),'2023-2024');
    await click('lang',0);
    await select('study-employer','total');
    await select('study-interval','2022-2025');
    assert.equal(await text('.lineLegend'),mainLegend);
    const jointCsv=await csv(8,studyCsv);
    for(const v of ['ENAHO','EPEN','5340199','4637419','Servicios'])assert(jointCsv.includes(v),v);
    assert(!jointCsv.includes('undefined'));
    await png('#studies .plotPanel + .png');
    await select('study-basis','yoy');
    await columns('.studyChart',6);
    await select('study-basis','level');
    await p.click('#study-table');
    assert.equal(await p.locator('.surveyCompare .plotPanel tbody tr').count(),4);
    assert((await text('.plotPanel')).includes('IC 95 %'));
    await p.click('#study-table');
    await select('study-code','20');
    await select('study-area','urban');
    assert.equal(await p.locator('.sectorCheck,.serviceLens').count(),0);
    await select('study-metric','n_independiente');
    await select('study-unit','s');
    await select('study-basis','yoy');
    assert.equal(await p.inputValue('#study-metric'),'s_independiente');
    const jointUrl=await link();
    await click('lang',1);
    assert.equal(await p.inputValue('#study-area'),'urban');
    assert.equal(await p.inputValue('#study-code'),'20');
    assert((await text('.lineLegend')).includes('pp'));
    assert((await csv(8,studyCsv)).includes('Piura'));
    await select('study-code','15');
    assert.equal(await p.locator('#study-code option[value="07"]').count(),0);
    assert((await csv(8,studyCsv)).includes('Lima and Callao'));
    await p.goto(jointUrl);
    await p.waitForSelector('#study-code option[value="20"]:checked',{state:'attached'});
    assert.equal(await p.inputValue('#study-area'),'urban');
    await click('lang',0);
    await select('study-unit','n');
    await select('study-metric','n_asal_formal');
    await select('study-area','total');
    await select('study-code','03');
    await select('study-basis','index');
    assert((await text('.lineLegend')).includes('—'));
    assert.equal(await p.locator('#study-frequency').count(),0);
    await p.goto(base+'#tendencias/03/total/n_asal_formal/history/index/nominal/2025');
    await p.waitForSelector('#study-frequency');
    assert.equal(await p.inputValue('#study-metric'),'n_asal_formal');
    // Compare annual private formal employees with establishment-based payroll.
    const bmRoute='#methods/15/total/n_asal_formal/benchmark/2023-2024/puestos/grouped';
    await p.goto(base+payRoute);
    await p.waitForSelector('#note');
    assert(!(await text('#note')).includes('ENAHO'));
    await click('nav','methods');
    await p.click('.methods [data-source=benchmark]');
    await p.waitForSelector('.bmPlot');
    assert(p.url().includes(bmRoute));
    for(const t of ['+2.82 %','-3.55 %','+8.09 %'])assert((await text('.bmTotal')).includes(t),t);
    for(const t of ['5.92','8.61'])assert((await text('.benchmarkView .pairedReading')).includes(t),t);
    assert.equal(await p.locator('.bmMarks').count(),8);
    assert((await csv(24,studyCsv)).includes('2422841.75'));
    await png('#studies .plotPanel + .png');
    await select('study-cut','detail');
    assert.equal(await p.locator('.bmMarks').count(),7);
    assert((await text('.bmPlot')).includes('-1.56 %'));
    await select('study-ref','personas');
    assert((await text('.bmTotal')).includes('+2.85 %'));
    await select('study-ref','stable');
    assert((await text('.bmPlot')).includes('+0.70 %'));
    await p.click('#study-table');
    assert.equal(await p.locator('.bmLevels tbody tr').count(),21);
    await click('lang',1);
    assert.equal(await p.inputValue('#study-cut'),'detail');
    assert((await csv(21,studyCsv)).includes('Stable employer industry'));
    const bmShared=await link();
    assert(bmShared.includes('/2023-2024/stable/detail?lang=en&view=table'));
    await select('study-pair','2024-2025');
    assert.equal(await p.inputValue('#study-ref'),'puestos');
    assert(await p.isVisible('.benchmarkView [role=status]'));
    await select('study-code','00');
    await select('study-ref','proporcional');
    assert.equal(await p.locator('#study-ref option[value=stable]').count(),0);
    await p.goto(bmShared);
    await p.waitForSelector('.bmLevels');
    assert.equal(await p.inputValue('#study-code'),'15');
    assert.equal(await p.inputValue('#study-ref'),'stable');
    await p.click('#study-table');
    await p.click('[data-source=compare]');
    await p.waitForSelector('.surveyCompare .studyChart');
    await p.click('[data-source=benchmark]');
    await p.waitForSelector('.bmPlot');
    assert.equal(await p.inputValue('#study-ref'),'puestos');
    await select('study-code','00');
    assert((await text('.bmTotal')).includes('+3.05 %'));
    await p.goto(base+bothRoute.replace('#methods','#tendencias')+'?lang=en');
    await p.waitForSelector('.surveyCompare .studyChart');
    assert(p.url().includes(bothRoute));
    await p.goto(base+bmRoute.replace('#methods','#tendencias'));
    await p.waitForSelector('.bmPlot');
    assert(p.url().includes(bmRoute));
    await p.click('[data-source=levels]');
    await p.waitForSelector('.levelStudy');
    assert((await text('.levelStudy')).includes('2,491,273'));
    await select('study-year','2023');
    assert((await text('.levelStudy')).includes('2,422,842'));
    const levelsShared=await link();
    assert(levelsShared.includes('#methods/levels/2023?lang=en'));
    await click('lang',0);
    assert.equal(await p.inputValue('#study-year'),'2023');
    await select('study-year','2024');
    const levelFile=await csv(26,studyCsv);
    for(const v of ['1004289','912783','ENAHO','EPEN','1476701','764635','673128'])assert(levelFile.includes(v),v);
    await p.click('.levelStudy details:first-of-type summary');
    assert((await text('.levelStudy')).includes('326,820'));
    await p.click('.levelStudy details:nth-of-type(2) summary');
    assert((await text('.levelStudy')).includes('111,086'));
    await p.goto(levelsShared);
    await p.waitForSelector('#study-year option[value="2023"]:checked',{state:'attached'});
    await click('lang',0);
    for(const width of [1366,800,390,320])for(const lang of [0,1]){
      await p.setViewportSize({width,height:width<=390?844:920});
      await click('lang',lang);
      const capture=async name=>{
        await p.evaluate(()=>{document.activeElement.blur();window.scrollTo(0,0)});
        await fits();
        if([390,1366].includes(width))await screenshot('revision/'+name+'-'+(lang?'en':'es')+'-'+width);
      };
      await p.goto(base+trendRoute);
      await p.waitForSelector('.annualPreview');
      await p.click('[data-growth=yoyPct]');
      await capture('survey-yoy');
      await select('study-metric','n_asal_formal');
      await select('study-frequency','history');
      await capture('enaho-yoy');
      await select('study-basis','index');
      await capture('enaho-index');
      await select('study-metric','informal');
      await select('study-frequency','quarter');
      await capture('epen-index');
      await p.goto(base+payRoute);
      await p.waitForSelector('#payMetric');
      await p.click('[data-growth=yoy]');
      await select('payFrequency','quarter');
      await capture('payroll-yoy');
      await select('payFrequency','month');
      await select('transform','index');
      await capture('payroll-index');
      await select('transform','yoy');
      await select('payMetric','meanReal');
      await select('dimension','size');
      await select('group','size5');
      await capture('pay-yoy');
      await p.goto(base+byGroup);
      await p.waitForSelector('#studies .studyChart');
      await capture('categories-index');
      await select('study-basis','yoy');
      await capture('categories-yoy');
      await select('study-frequency','quarter');
      await capture('shares-epen');
      await p.goto(base+incomeRoute);
      await p.click('#series [data-growth=indexRmv]');
      await capture('earnings-minimum');
      await p.goto(base+regionWages);
      await p.waitForSelector('#studies .wageComparison');
      await capture('region-minimum');
      await p.goto(base+bothRoute);
      await p.waitForSelector('.surveyCompare .studyChart');
      await capture('compare-surveys');
      await select('study-basis','yoy');
      await capture('compare-surveys-yoy');
      await select('study-interval','2025');
      await fits();
      assert(await p.locator('.serviceLens .atlasScroll').evaluateAll(list=>list.every(el=>el.scrollWidth<=el.clientWidth+1)),'service width '+width);
      await select('study-interval','2022-2025');
      if(process.env.PREVIEW_DIR&&[1366,390].includes(width)){
        await p.setViewportSize({width,height:2400});
        await p.evaluate(()=>{document.activeElement.blur();window.scrollTo(0,0)});
        await p.locator('.serviceLens').screenshot({path:path.join(process.env.PREVIEW_DIR,'revision/services-'+(lang?'en':'es')+'-'+width+'.png')});
        await p.setViewportSize({width,height:width===390?844:920});
      }
      await p.goto(base+'#methods/levels');
      await p.waitForSelector('.levelStudy');
      await capture('levels');
      await p.locator('.levelStudy details summary').first().click();
      await fits();
      assert(await p.locator('.levelStudy .atlasScroll').evaluateAll(list=>list.every(el=>el.scrollWidth<=el.clientWidth+1)));
      await p.goto(base+bmRoute);
      await p.waitForSelector('.bmPlot');
      await capture('benchmark');
      await select('study-cut','detail');
      await select('study-ref','stable');
      await capture('benchmark-detail');
      await p.click('#study-table');
      await fits();
      await p.click('#study-table');
    }
    assert.deepEqual(errors,[]);
    console.log('OK: Yarpuy, ES/EN, CSV, tooltips, keyboard, filters, 5 widths',offline?'(offline)':'(local server)');
  } finally {
    if(browser)await browser.close();
    if(server&&server.exitCode===null) await new Promise(resolve=>{server.once('exit',resolve);server.kill()});
    if(server)assert.equal(listeners().length,0,'server did not stop');
  }
}
test().catch(e=>{console.error(e);process.exitCode=1});
