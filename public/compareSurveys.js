import {serviceComparison} from './serviceComparison.js';
// One category, two annual samples. Align calendar keys before any transformation.
import {change,previousYear,isAnnualChange,indexPeriod,annualCaption,fixedIndex} from './changes.js';

const reliable=r=>r&&Number.isFinite(r[0])&&!r[4];

function components(get,group,first,last){
  const own=get('n_'+group);
  const independent=group==='independiente';
  const total=independent?get('empleados'):get('n_asal_formal');
  const other=independent?null:get('n_asal_informal');
  const share=get(independent?'s_independiente':'informal_asalariado');
  const level=i=>{
    if(![own[i],total[i],share[i],...(other?[other[i]]:[])].every(reliable))return null;
    const size=total[i][0]+(other?other[i][0]:0);
    return size>0?{size,rate:own[i][0]/size}:null;
  };
  const a=level(first),b=level(last);
  if(!a||!b)return null;
  return {a,b,scale:(b.size-a.size)*(a.rate+b.rate)/2,
    composition:(b.rate-a.rate)*(a.size+b.size)/2,net:own[last][0]-own[first][0]};
}

export function compareSurveys(deps,ui){
  const {root,payload,s,l,fmt,controls,session,heading,regionName,notes,table,chartBlock,drawPlot,download}=deps;
  const {territories,buttons,labels,groups,changeNames,points,unitValue,criterion}=ui;
  const rate=s.metric.startsWith('s_'),group=s.metric.slice(2),independent=group==='independiente';
  const options=Object.fromEntries(groups[rate?'s_categorias':'n_categorias'].map((k,i)=>[k,labels[i]]));
  const metric=options[s.metric];
  const byArea=s.area==='urban'?l('Urbana','Urban'):l('Total','Total');
  const location=regionName(s.code);
  const scope=location+(s.area==='urban'?l(' (urbana)',' (urban)'):'');
  const periods=payload.annual.periods.filter(p=>payload.history.periods.includes(p));
  const base=indexPeriod('annual'),baseIndex=periods.indexOf(base),last=periods.length-1;
  const end=periods[last],previous=periods.map(p=>periods.indexOf(previousYear(p)));
  const indexed=s.basis==='index',yoy=isAnnualChange(s.basis),pp=rate&&s.basis==='yoy';
  const names=changeNames(l,base,rate),units={n:l('Personas','People'),s:l('% de los ocupados','% of employment')};
  const levelUnit=rate?'%':'count',unit=indexed?'index':yoy?(pp?l('p.p.','pp'):'%'):levelUnit;
  const level=v=>unitValue(fmt,levelUnit)(v,rate?2:0);
  const format=v=>unitValue(fmt,unit)(v,unit==='count'?0:2);
  const reference=i=>indexed?baseIndex:yoy?previous[i]:-1;
  const stamps=periods.map((p,i)=>reference(i)<0||reference(i)===i?p:p+' vs. '+periods[reference(i)]);
  const signed=(v,d=0)=>v==null?'—':(v>0?'+':'')+fmt(v,d);
  const lines=['ENAHO','EPEN'].map((name,k)=>{
    const joint=k===0&&s.code==='15';
    const source=joint?payload.lima:k?payload.annual:payload.history;
    const data=joint?source[s.area]:source.data[s.code][s.area];
    const get=field=>periods.map(p=>data[field][source.periods.indexOf(p)]);
    const raw=get(s.metric),values=points(raw,periods,s.basis,base,rate);
    const detail=raw.map(([v,lo,hi],i)=>{
      if(v==null)return '';
      if(!indexed&&!yoy)return l('IC 95 %','95% CI')+' '+level(lo)+' – '+level(hi);
      if(values[i]==null)return '';
      return (reference(i)===i?'':level(raw[reference(i)][0])+' → ')+level(v);
    });
    return {name,raw,values,detail,color:k?2:0,dash:k&&!yoy?'8 5':null,
      flags:raw.map(r=>r[4]&&!indexed&&!yoy),parts:components(get,group,baseIndex,last)};
  });
  const selectUnit=controls('study-unit',l('Indicador','Indicator'),units,rate?'s':'n');
  const tools=territories+controls('study-metric',l('Categoría','Category'),options,s.metric)+
    selectUnit+controls('study-basis',l('Medida','Measure'),names,s.basis)+buttons;
  const title=metric+(rate?' ('+units.s+')':'')+' — '+
    (s.basis==='level'?(rate?names.level:units.n):names[s.basis]);
  const plot={title,periods,labels:periods,series:lines,unit,format,tipLabels:stamps,
    stamp:stamps[last],comparison:yoy,paired:true,reference:indexed?100:yoy?0:null};
  const pct=(line,i)=>{
    const {raw}=line;
    return reliable(raw[i])&&reliable(raw[last])?change(raw[last][0],raw[i][0]):null;
  };
  const growth=(line,i)=>{
    const v=pct(line,i);
    return v==null?'—':signed(v,2)+' %';
  };
  const namesRow=lines.map(line=>line.name);
  const windows=periods.slice(0,-1).map((year,i)=>[year+'–'+end,...lines.map(line=>growth(line,i))]);
  const changes=lines.map(line=>pct(line,baseIndex));
  const later=lines.map(line=>pct(line,baseIndex+1));
  let reading='';
  if(changes.every(Number.isFinite)){
    const start=changes[0]*changes[1]<0;
    const bothUp=later.every(v=>v!=null&&v>0);
    const bothDown=later.every(v=>v!=null&&v<0);
    if(start&&(bothUp||bothDown)){
      const [up,down]=changes[0]>0?lines:[lines[1],lines[0]];
      reading=l(`Entre ${base} y ${end}, la ${up.name} registra un aumento y la ${down.name} una caída. Al partir de ${periods[baseIndex+1]}, ambas muestran una ${bothUp?'subida':'caída'}.`,
        `From ${base} to ${end}, ${up.name} shows an increase and ${down.name} a decline. From ${periods[baseIndex+1]} to ${end}, both surveys show ${bothUp?'an increase':'a decline'}.`);
    }else{
      const gap=fmt(Math.abs(changes[0]-changes[1]),2);
      reading=l(`Entre ${base} y ${end}, los cambios relativos difieren en ${gap} puntos porcentuales.`,
        `From ${base} to ${end}, relative changes differ by ${gap} percentage points.`);
    }
  }else reading=l('Se omiten los cambios con datos referenciales o sin base válida.','Changes with flagged estimates or no valid base are omitted.');
  const sizeLabel=independent?l('Total de ocupados','Total employment'):l('Total de asalariados','All employees');
  const shareLabel=independent?l('Independientes entre ocupados','Self-employed share of employment'):
    group==='asal_informal'?l('Informalidad entre asalariados','Informal share of employees'):
    l('Formalidad entre asalariados','Formal share of employees');
  const sizeName=independent?l('Por el cambio del empleo total','From total employment'):l('Por el cambio del empleo asalariado','From total wage employment');
  const mixName=l('Por el cambio de la proporción','From the change in share');
  const netName=l('Cambio neto en personas','Net change in people');
  const effectRows=[
    [sizeLabel,p=>fmt(p.a.size,0)+' → '+fmt(p.b.size,0)],
    [shareLabel,p=>fmt(p.a.rate*100,2)+'\u00a0% → '+fmt(p.b.rate*100,2)+'\u00a0%'],
    [sizeName,p=>signed(p.scale)],[mixName,p=>signed(p.composition)],[netName,p=>signed(p.net)]
  ].map(([label,cell])=>[label,...lines.map(line=>line.parts?cell(line.parts):'—')]);
  const note=l('Cálculos de Yarpuy con ENAHO y EPEN del INEI. Personas de 14 años o más, por residencia y ocupación principal. ',
    'Yarpuy estimates based on INEI’s ENAHO and EPEN. People aged 14 and older by residence and main job. ')+
    (independent?l('Incluye a empleadores. ','Includes employers. '):l('Incluye trabajo del hogar y los sectores público y privado. ','Includes domestic work and public and private employment. '))+
    (s.code==='15'?l('Se reúnen Lima y Callao en ambas encuestas. ','Both surveys combine Lima and Callao. '):'')+
    l('Cada índice usa la base de su propia encuesta. Los intervalos del 95 % corresponden a los niveles anuales, no a los cambios. ',
      'Each survey uses its own index base. The 95% intervals apply to annual levels, not changes. ')+
    (lines.some(line=>line.raw.some(r=>r[4])||!line.parts)?l('* Estimación referencial. Se omiten comparaciones con insumos de baja precisión.',
      '* Flagged estimate. Comparisons involving low-precision inputs are omitted.'):'');
  const method=l('Se emplean los factores anuales de cada encuesta. La ENAHO distingue empleados, obreros y trabajadores del hogar. La EPEN identifica además a los practicantes remunerados. Los independientes incluyen a trabajadores por cuenta propia y empleadores. Se conserva la clasificación de informalidad de cada encuesta. Cambian el diseño muestral, las preguntas y los ponderadores. La comparación no identifica por sí sola la causa de una diferencia.',
    'We use annual weights from each survey. ENAHO distinguishes employees, laborers and domestic workers. EPEN also identifies paid trainees. Self-employment includes own-account workers and employers. We retain each survey’s informality classification. Samples, questionnaires and weights differ. This comparison alone cannot identify the cause of a divergence.')+
    '</p><p>'+l('El número de personas es el total del grupo de referencia multiplicado por la proporción correspondiente. Se multiplica el cambio de cada factor por el promedio del otro en los dos extremos. Los aportes suman el cambio neto antes de redondear. Son descriptivos. ',
      'Headcount equals the reference population times the relevant share. We multiply the change in each factor by the average of the other at the two endpoints. The components sum to the net change before rounding. These are descriptive estimates. ')+criterion(l);
  // National diagnostic uses only the verified national scope. Avoid applying it to an area or region.
  const national=s.code==='00'&&s.area==='total'&&group==='asal_informal'&&!rate;
  const breakdown=national?lines.map(line=>{
    const values=payload.breakdown[line.name];
    const services=values[end].services-values[base].services;
    const other=line.raw[last][0]-line.raw[baseIndex][0]-services;
    const fromBase=k=>change(values[end][k],values[base][k]);
    return {services,other,employees:fromBase('employees'),common:fromBase('common'),fixed:fromBase('fixed')};
  }):null;
  const rateStory=national&&lines.every(({parts:p})=>p&&p.scale>0&&p.composition<0)&&
    lines[0].parts.net>0&&lines[1].parts.net<0?'<p>'+
    l('La proporción de asalariados con empleo informal bajó en ambas encuestas. En la ENAHO, el crecimiento del número total de asalariados compensó esa caída. En la EPEN, la proporción bajó más y el empleo asalariado creció menos.',
      'The informal share of employees fell in both surveys. In ENAHO, growth in total wage employment offset that decline. In EPEN, the share fell further and wage employment grew more slowly.')+'</p>':'';
  const serviceStory=national&&breakdown.every(d=>d.other<0&&d.services>0)&&
    breakdown[0].services>-breakdown[0].other&&breakdown[1].services< -breakdown[1].other;
  const sectors=national?'<section class="pairedReading sectorCheck"><h2>'+
    l('El papel de los servicios','The role of services')+' ('+base+'–'+end+')</h2>'+(serviceStory?'<p>'+
    l('Fuera de los servicios, ambas encuestas registran una caída. Solo en la ENAHO el aumento en servicios la compensa.',
      'Outside services, both surveys show a decline. Only in ENAHO does the rise in services offset that decline.')+'</p>':'')+
    table([l('Cambio en personas','Change in people'),...namesRow],[
      [l('Servicios (CIIU I–U)','Services (ISIC I–U)'),...breakdown.map(d=>signed(d.services))],
      [l('Resto de actividades (A–H)','Other industries (A–H)'),...breakdown.map(d=>signed(d.other))],
      [l('Cambio neto','Net change'),...lines.map(a=>signed(a.parts.net))]])+'</section>':'';
  const check=national?'<p>'+l('Al limitar ambas encuestas a empleados y obreros, sin incluir el trabajo del hogar ni los practicantes identificados por separado, el cambio es de ',
    'Restricting both surveys to employees and laborers, excluding household workers and separately identified trainees, the change is ')+
    signed(breakdown[0].employees,2)+l(' % en ENAHO y ','% in ENAHO and ')+signed(breakdown[1].employees,2)+l(' % en EPEN.','% in EPEN.')+'</p>':'';
  const sensitivity=national?'<div class="pairedReading"><p><strong>'+l('Sensibilidad a la población de referencia','Sensitivity to population weights')+'</strong></p><p>'+
    l('Para cada año calculamos la proporción de asalariados informales entre residentes de 14 años o más en 20 grupos de edad, sexo y área urbana o rural. Aplicamos las proporciones de cada encuesta al promedio de las dos poblaciones estimadas para cada grupo. La tabla también muestra qué ocurre si fijamos esos tamaños en 2022. Son escenarios de comparación y el gráfico conserva los factores originales.',
      'For each year we calculate the share of residents aged 14 and over in informal wage employment in 20 age, sex and urban or rural groups. We apply each survey’s shares to the average of the two population estimates for each group. We also hold those group sizes fixed at their 2022 values. These are sensitivity checks. The chart retains the original weights.')+'</p>'+
    table([l('Cambio','Change')+' '+base+'–'+end,...namesRow],[
      [l('Población común de cada año','Common population each year'),...breakdown.map(d=>signed(d.common,2)+' %')],
      [l('Población fija de 2022','Fixed 2022 population'),...breakdown.map(d=>signed(d.fixed,2)+' %')]])+'</div>':'';
  root.innerHTML=heading(l('ENAHO y EPEN','ENAHO and EPEN'),scope+' ('+base+'–'+end+')')+
    '<div class="tools pairedTools">'+tools+'</div>'+chartBlock(deps,plot)+
    '<section class="pairedReading"><h2>'+l('El año de partida','Choosing a starting year')+'</h2><p>'+reading+'</p>'+
    table([rate?l('Cambio relativo de la participación','Relative change in share'):l('Cambio del número de personas','Change in headcount'),...namesRow],windows)+'</section>'+
    '<section class="pairedReading"><h2>'+l('Cómo cambió el número de personas','What changed in the headcount')+' ('+base+'–'+end+')</h2>'+
    rateStory+table([metric,...namesRow],effectRows)+'</section>'+sectors+serviceComparison(deps)+notes(note,'<p>'+method+'</p>'+check+sensitivity);
  session.save=()=>download(['ENAHO_EPEN',s.metric,s.code,s.area,s.basis].join('_'),[
    [l('Encuesta','Survey'),l('Región','Region'),l('Área','Area'),l('Categoría','Category'),l('Año','Year'),l('Medida','Measure'),
      l('Valor','Value'),l('Unidad','Unit'),l('Nivel','Level'),l('Unidad del nivel','Level unit'),
      l('IC95 inferior del nivel','Level CI95 lower'),l('IC95 superior del nivel','Level CI95 upper'),l('Referencial','Flagged'),
      l('Base','Base'),l('Nivel base','Base level'),l('Base referencial','Flagged base'),l('Índice','Index')+' '+base,
      annualCaption(l,false),...(rate?[annualCaption(l,true)]:[]),l('Cambio relativo hasta ','Relative change to ')+end+' (%)',
      ...[sizeName,mixName,netName].map(x=>x+' '+base+'–'+end),...(national?[
        l('Servicios I–U (personas)','Services I–U (people)'),l('Resto A–H (personas)','Other A–H (people)'),
        l('Solo empleados y obreros (personas)','Employees and laborers only (people)'),
        l('Población común anual (personas)','Common population each year (people)'),
        l('Población fija de 2022 (personas)','Fixed 2022 population (people)')]:[])],
    ...lines.flatMap(line=>periods.map((p,i)=>{
      const {raw,values,parts}=line,r=raw[i],j=reference(i),prior=raw[previous[i]];
      const valid=reliable(r)&&reliable(prior);
      const nationalRow=national?payload.breakdown[line.name][p]:null;
      return [line.name,location,byArea,metric,p,names[s.basis],values[i],unit,r[0],units[rate?'s':'n'],r[1],r[2],+r[4],
        periods[j],raw[j]?.[0],j<0?'':+raw[j][4],reliable(r)&&reliable(raw[baseIndex])?fixedIndex(r[0],raw[baseIndex][0]):null,
        valid?change(r[0],prior[0]):null,...(rate?[valid?change(r[0],prior[0],true):null]:[]),i<last?pct(line,i):null,
        ...(i===last&&parts?[parts.scale,parts.composition,parts.net]:[null,null,null]),
        ...(nationalRow?[nationalRow.services,r[0]-nationalRow.services,nationalRow.employees,nationalRow.common,nationalRow.fixed]:[])];
    }))
  ]);
  drawPlot(deps,plot);
}
