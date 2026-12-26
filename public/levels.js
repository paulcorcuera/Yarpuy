import {industries} from './benchmark.js';

// This comparison always shows both surveys and the same twelve payroll months.
export function levels({root,l,fmt,controls,heading,notes,table,download},data){
  const area=l('Lima (departamento) y Callao','Lima department and Callao');
  const year=location.hash.split('/')[2];
  if(year&&!Object.hasOwn(data,year)){
    root.textContent=l('Año no disponible. Elija Puestos y personas para volver al último año.',
      'Year unavailable. Select Jobs and people to return to the latest year.');
    return;
  }
  const years=Object.keys(data);
  const count=x=>fmt(x,0);
  const labels=industries(l);
  const csv=l('Descargar CSV','Download CSV');
  const sources=['ENAHO','EPEN'];
  function render(y){
    const d=data[y], obs=[d.enaho,d.epen];
    const rows=[
      [l('Personas en la encuesta','Survey headcount'),s=>s.people],
      [l('Brecha inicial con la Planilla','Initial payroll gap'),s=>s.gap],
      [l('Brecha con un puesto por identificador al mes','Gap with one job per monthly identifier'),s=>s.afterId],
      [l('Brecha al exigir además un pago positivo','Gap when also requiring positive pay'),s=>s.afterPay]
    ];
    const geo=[
      [l('Diferencia de totales nacionales','Difference in national totals'),s=>s.scale],
      [l('Diferencia de participación territorial','Difference in regional shares'),s=>s.geography]
    ];
    const branches=Object.keys(d.enaho.bySector).sort((a,b)=>
      obs.reduce((sum,s)=>sum+s.bySector[b]-s.bySector[a],0)).map(k=>[labels[k],s=>s.bySector[k]]);
    const display=(name,items)=>table([name,...sources],items.map(([label,value])=>[label,...obs.map(s=>count(value(s)))]));
    const pct=x=>fmt(100*x,1)+' %';
    const method=[
      l('Promediamos doce cortes mensuales de la Planilla privada del MTPE. Elegimos un puesto por identificador en el país según la mayor remuneración permanente registrada y después asignamos la ubicación. Dos puestos pueden ser simultáneos o sucesivos. El identificador público aproxima a una persona. El tope salarial del percentil 99 puede afectar la selección entre puestos pero deja intacto el conteo inicial.',
        'We average twelve monthly MTPE private payroll counts. We select one job per identifier nationwide using the highest recorded regular pay, then assign location. Jobs can be concurrent or successive. Public identifiers approximate people. The 99th percentile pay cap can affect job selection but leaves the initial job count unchanged.'),
      l('ENAHO y EPEN usan factores anuales, residencia y empleo principal de empleados y obreros privados en la semana de referencia. Aplicamos OCUPINF = 2 en ENAHO e INFORMAL_P = 2 en EPEN. Los intervalos del 95 % para las personas son ',
        'ENAHO and EPEN use annual weights, residence and the main job of private employees in the reference week. We use OCUPINF = 2 in ENAHO and INFORMAL_P = 2 in EPEN. The 95% intervals for headcounts are ')+
        obs.map((s,i)=>sources[i]+' ('+count(s.low)+'–'+count(s.high)+')').join(l(' y ',' and '))+'.',
      l('Cada nivel local es el total nacional por la participación local. Multiplicamos la diferencia nacional por la participación media y la diferencia de participaciones por el total nacional medio. Son dos componentes contables de la diferencia inicial. Las otras pruebas cambian la definición y se interpretan por separado.',
        'Each local level equals its national total times its local share. We multiply the difference in national totals by the mean share, and the difference in shares by the mean national total. These two components sum to the initial difference. Other tests change definitions and must be read separately.'),
      l('Para el segundo empleo contamos solo a quienes quedan fuera del grupo de la primera fila. ENAHO identifica empleo asalariado privado secundario. EPEN permite observar ingreso dependiente secundario positivo, incluso imputado, sin distinguir al empleador. Ninguna prueba acredita el alta individual en Planilla.',
        'For second jobs we count only people outside the first row. ENAHO identifies a private secondary employee job. EPEN observes positive secondary employee income, including imputed values, without identifying employer type. Neither test establishes individual payroll registration.')
    ];
    const headingGap=l('Planilla menos encuesta','Payroll minus survey');
    root.innerHTML=heading(l('Puestos y personas','Jobs and people'),area+' ('+y+')')+
      '<div class="tools levelTools">'+controls('study-year',l('Año','Year'),Object.fromEntries(years.map(v=>[v,v])),y)+
      '<div class="studyActions"><button data-tool="csv" data-study="csv">'+csv+'</button></div></div>'+
      '<section class="pairedReading"><h2>'+l('¿Por qué difieren las cifras de empleo formal privado?','Why do formal private employment counts differ?')+'</h2><p>'+
      l('La Planilla registra un promedio de <strong>'+count(d.jobs)+' puestos al mes</strong> en los establecimientos de Lima y Callao. Las encuestas cuentan residentes cuyo empleo principal es asalariado formal privado.',
        'Payroll records an average of <strong>'+count(d.jobs)+' jobs per month</strong> at establishments in Lima and Callao. Surveys count residents whose main job is formal wage employment in the private sector.')+'</p>'+
      display(l('Empleo formal privado','Formal private employment'),rows)+
      '<p>'+l('Contar una vez cada identificador reduce la Planilla a '+count(d.ids)+'. Si además exigimos remuneración permanente positiva, quedan '+count(d.paid)+'. La falta de pago declarado por sí sola no demuestra que el puesto estuviera inactivo.',
        'Counting each identifier once reduces payroll to '+count(d.ids)+'. Requiring positive regular pay leaves '+count(d.paid)+'. Missing reported pay alone does not establish that a job was inactive.')+'</p></section>'+
      '<section class="pairedReading"><h2>'+l('La diferencia también aparece en el resto del país','The difference extends beyond Lima and Callao')+'</h2><p>'+
      l('Lima y Callao concentran el '+pct(d.jobs/d.national)+' de la Planilla, el '+pct(d.enaho.people/d.enaho.national)+' en ENAHO y el '+pct(d.epen.people/d.epen.national)+' en EPEN. La diferencia de totales nacionales representa el '+pct(d.enaho.scale/d.enaho.gap)+' y el '+pct(d.epen.scale/d.epen.gap)+' de la brecha inicial, respectivamente.',
        'Lima and Callao account for '+pct(d.jobs/d.national)+' of payroll, '+pct(d.enaho.people/d.enaho.national)+' of ENAHO and '+pct(d.epen.people/d.epen.national)+' of EPEN. National totals account for '+pct(d.enaho.scale/d.enaho.gap)+' and '+pct(d.epen.scale/d.epen.gap)+' of the initial gap, respectively.')+'</p>'+
      display(l('Componentes de la diferencia inicial','Initial difference by component'),geo)+
      '<p>'+l('En ENAHO, al ubicar a las personas por lugar de trabajo conocido en vez de residencia, el total pasa de '+count(d.enaho.people)+' a '+count(d.work)+'.',
        'In ENAHO, assigning people by known workplace instead of residence changes the estimate from '+count(d.enaho.people)+' to '+count(d.work)+'.')+'</p></section>'+
      '<details><summary>'+l('Diferencia por rama tras ambos filtros','Industry differences after both filters')+'</summary><div class="pairedReading">'+
      display(headingGap,branches)+'<p>'+l('Además quedan '+count(d.unknown)+' registros de Planilla sin rama. Las clasificaciones de actividad solo se pueden armonizar de forma aproximada.',
        'Another '+count(d.unknown)+' payroll records lack industry information. The industry classifications can only be matched approximately.')+'</p></div></details>'+
      '<details><summary>'+l('Formalidad y segundos empleos','Formality and second jobs')+'</summary><div class="pairedReading"><p>'+
      l('Entre los asalariados privados que declaran un empleador con RUC, '+count(d.enaho.informalRuc)+' en ENAHO y '+count(d.epen.informalRuc)+' en EPEN tienen un empleo clasificado como informal. El registro de la empresa no acredita el alta del trabajador.',
        'Among private employees reporting a tax-registered employer, '+count(d.enaho.informalRuc)+' in ENAHO and '+count(d.epen.informalRuc)+' in EPEN have a job classified as informal. Employer registration does not establish that the worker is on payroll.')+'</p><p>'+
      l('Fuera del grupo formal privado principal, ENAHO identifica '+count(d.enaho.secondary)+' personas con empleo asalariado privado secundario. EPEN registra '+count(d.epen.secondary)+' con ingresos secundarios dependientes de cualquier sector. Aun si todos esos empleos fueran formales privados, la diferencia persistiría.',
        'Outside the main formal private employee group, ENAHO identifies '+count(d.enaho.secondary)+' people with secondary private employee jobs. EPEN records '+count(d.epen.secondary)+' with secondary employee income in any sector. Even if all these jobs were formal and private, the difference would remain.')+'</p><p>'+
      l('Como prueba adicional, en ENAHO incluimos a quienes declaran contrato indefinido o a plazo fijo o descuentos de ley. En EPEN incluimos a quienes reportan un aporte previsional del empleador. Los totales llegan a '+count(d.enaho.broad)+' y '+count(d.epen.broad)+', respectivamente. Son criterios distintos y no prueban el registro del puesto.',
        'As a further check, in ENAHO we include employees reporting an open-ended or fixed-term contract or statutory deductions. In EPEN we include those reporting employer pension contributions. Counts reach '+count(d.enaho.broad)+' and '+count(d.epen.broad)+', respectively. The criteria differ and cannot confirm payroll registration.')+'</p></div></details>'+
      notes(l('Cálculos de Yarpuy con la Planilla Electrónica del MTPE y las encuestas del INEI. Sin enlazar personas entre fuentes no podemos atribuir la diferencia restante a una causa única.',
        'Yarpuy calculations using MTPE payroll and INEI surveys. Without matching people across sources we cannot attribute the remaining difference to a single cause.'),method.map(p=>'<p>'+p+'</p>').join(''));
    const metrics=[
      [l('Puestos al mes','Monthly jobs'),()=>d.jobs],
      [l('Identificadores al mes','Monthly identifiers'),()=>d.ids],
      [l('Identificadores con pago positivo','Identifiers with positive pay'),()=>d.paid],
      ...rows,...geo,...branches.map(([name,value])=>[headingGap+l(' tras filtros, ',' after filters, ')+name,value]),
      [l('Criterio ampliado propio de cada encuesta','Survey-specific broader definition'),s=>s.broad],
      [l('Criterio ampliado o segunda ocupación observada','Broader definition or observed second job'),s=>s.scenario],
      [l('Sin rama en Planilla tras filtros','Unknown payroll industry after filters'),()=>d.unknown],
      [l('IC 95 % inferior','95% CI low'),s=>s.low],[l('IC 95 % superior','95% CI high'),s=>s.high],
      [l('Informales con empleador con RUC','Informal with tax-registered employer'),s=>s.informalRuc],
      [l('Segunda ocupación según fuente','Second job by survey definition'),s=>s.secondary],
      [l('Total de puestos en Perú','Payroll jobs in Peru'),()=>d.national],
      [l('Total de personas en Perú','National survey headcount'),s=>s.national],
      [l('Personas por lugar de trabajo conocido','People by known workplace'),s=>s===d.enaho?d.work:null]
    ];
    root.querySelector('[data-study=csv]').onclick=()=>download('Yarpuy_Lima_Callao_'+y,[
      [l('Año','Year'),l('Ámbito','Area'),l('Medida','Measure'),...sources],
      ...metrics.map(([name,value])=>[y,area,name,...obs.map(value)])]);
  }
  root.classList.add('levelStudy');
  root.onchange=e=>{
    const y=e.target.value;
    history.replaceState(null,'','#methods/levels/'+y);
    render(y);
    root.querySelector('#study-year').focus({preventScroll:true});
  };
  render(year||years.at(-1));
}
