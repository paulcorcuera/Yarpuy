// Public measurement guide. The internal audit, microdata and inputs are never served.
import {indexMethod,wageNote} from './changes.js';
import {benchmarkRoute} from './benchmark.js';

export function payrollSource(l){
  const url='https://www.datosabiertos.gob.pe/dataset/puestos-de-trabajo-registrados-en-el-sector-formal-asalariado-privado-periodo-primer-0';
  return `<a class="payrollSource" href="${url}" target="_blank" rel="noopener noreferrer">${l(
    'versión de datos abiertos de la Planilla Electrónica del MTPE',
    'MTPE’s open data release of the electronic payroll')}</a>`;
}

export function methodsNav(l,view='overview'){
  const links=[
    ['overview','#methods',l('Fuentes y métodos','Sources and methods')],
    ['levels','#methods/levels',l('Puestos y personas en Lima y Callao','Jobs and people in Lima and Callao')],
    ['compare','#methods/00/total/n_asal_informal/compare/index/nominal/2025',l('ENAHO y EPEN','ENAHO and EPEN')],
    ['benchmark',benchmarkRoute(),l('Encuestas y Planilla por rama','Surveys and payroll by industry')]
  ];
  return '<nav class="sourceNav" aria-label="'+l('Comparación de fuentes','Comparing sources')+'">'+
    links.slice(view==='overview'?1:0).map(([id,url,name])=>'<a href="'+url+'" data-source="'+id+'"'+
      (view===id?' aria-current="page"':'')+'>'+name+'</a>').join('')+'</nav>';
}

export function methods(l){
  const repositories=[
    ['ENAHO-Peru','https://github.com/paulcorcuera/ENAHO-Peru'],
    ['EPEN-Peru','https://github.com/paulcorcuera/EPEN-Peru'],
    ['PLAME-Peru-public','https://github.com/paulcorcuera/PLAME-Peru-public']
  ];
  const rows=[
    ['EPEN',l('Encuesta Permanente de Empleo Nacional, INEI','National Employment Survey, INEI'),
      l('Residentes desde los 14 años. El factor anual fac300_anual se usa para los años completos de 2022 a 2025. Lima y Callao forman un dominio. El mapa y las fichas se refieren a la residencia.',
        'Residents aged 14 and over. Complete years from 2022 through 2025 use fac300_anual. Lima and Callao form one domain. Maps and profiles use residence.'),
      l('Empleo y estructura incluyen un corte independiente de 2026 T2 con FAC_T300. En Tendencias, cada trimestre agrupa meses de entrevista del archivo anual sin recalibrar los pesos. No equivale al trimestre oficial ni a un trimestre móvil.',
        'Employment and occupational status include a separate 2026 Q2 sample with FAC_T300. Quarterly trends group interview months from annual files without reweighting. They differ from official quarters and rolling quarters.')],
    ['ENAHO',l('Encuesta Nacional de Hogares, INEI','National Household Survey, INEI'),
      l('La serie anual usa fac500a y distingue Lima de Callao. Las personas ocupadas tienen 14 años o más. La informalidad del empleo principal y la actividad del sector informal se identifican por separado. Desde 2012 se conserva una pregunta comparable. Los cambios de campo de 2020 y 2021 afectan la interpretación.',
        'Annual estimates use fac500a and distinguish Lima from Callao. Workers are aged 14+. Informality of the main job and production in the informal sector are separate concepts. A comparable question starts in 2012. Fieldwork changes in 2020 and 2021 matter for interpretation.'),
      l('El ingreso principal incluye pagos monetarios o ganancias netas positivas. La serie de percentiles suma ocupaciones para perceptores de 25 a 65 años. Los independientes incluyen empleadores, salvo cuando se muestra solo cuenta propia.',
        'Main-job earnings include positive cash pay or net profits. Percentiles combine jobs for earners aged 25–65. Self-employment includes employers unless own-account work is shown separately.')],
    [l('Planilla','Payroll'),l('Planilla Electrónica, MTPE','Electronic payroll, MTPE'),
      l(`Usamos la ${payrollSource(l)} para contar los puestos privados por establecimiento cada mes de 2020 a 2025, sin ponderadores. Una persona puede aparecer en varios puestos. El MTPE limita las remuneraciones publicadas al percentil 99 de cada mes. El tope afecta los montos y su dispersión.`,
        `We use the ${payrollSource(l)} to count private jobs by establishment each month from 2020 to 2025, without weights. People can hold multiple jobs. The MTPE caps published pay at the monthly 99th percentile. This affects pay levels and dispersion.`),
      l('Los datos trimestrales y anuales son promedios de los puestos de cada mes. Las remuneraciones mensuales usan puestos con remuneración permanente publicada. Las series reales usan el IPC nacional del mes de la planilla con base en diciembre de 2025. En las series de empresas, los enlaces de códigos anónimos son experimentales. Las muestras de febrero y los componentes salariales se documentan en cada estimación.',
        'Quarterly and annual job counts are averages of monthly counts. Monthly pay measures use jobs with reported regular pay. Real pay uses the national CPI for the payroll month in December 2025 soles. Firm studies use experimental links across anonymous codes. February samples and pay components are documented for each estimate.')],
    [l('Precios','Prices'),l('IPC y remuneración mínima vital','CPI and statutory minimum wage'),
      l('La RMV nominal general reproduce la tasa legal de fin de mes. El poder adquisitivo es un cálculo de Yarpuy con IPC de Lima o nacional. El índice nacional empieza en 2012. No se corrigen diferencias espaciales de precios.',
        'The nominal minimum is the statutory general rate at month-end. Yarpuy estimates purchasing power using Lima or national CPI. National coverage starts in 2012. There is no spatial price adjustment.'),
      l('Se usa el IPC del mes previo a la entrevista para ingreso principal y el promedio anual para los percentiles de todas las ocupaciones. Percibir menos de una RMV no acredita incumplimiento.',
        'Main earnings use CPI for the month before interview. All-job percentiles use annual mean CPI. Earnings below one minimum wage do not establish a legal violation.')]
  ];
  return `<article class="about methods"><h1>${l('Fuentes y métodos','Sources and methods')}</h1>
    <p>${l('Yarpuy es un observatorio académico independiente. Actualizamos las cifras después de validar los nuevos datos. Cada vista identifica el periodo observado.',
    'Yarpuy is an independent academic observatory. We update the figures after validating the new data. Each view identifies its observation period.')}</p>
    <h2>${l('Comparar las fuentes','Compare sources')}</h2>
    ${methodsNav(l)}
    <h2 id="sourceRepos">${l('Repositorios en GitHub','GitHub repositories')}</h2>
    <p>${l('Cada repositorio explica cómo descargar los datos originales y prepararlos en Python o Stata.',
      'Each repository explains how to download the original data and prepare it in Python or Stata.')}</p>
    <nav class="themeLinks" aria-labelledby="sourceRepos">
      ${repositories.map(([name,url])=>`<a href="${url}#${l('español','english')}" target="_blank" rel="noopener noreferrer"
        aria-label="${name} ${l('(se abre en otra pestaña)','(opens in a new tab)')}">${name} <span aria-hidden="true">↗</span></a>`).join('')}
    </nav>
    <h2>${l('Cómo leer las cifras','Reading the figures')}</h2>
    <p>${l('La RMV nominal es una cifra oficial reproducida. Las tasas, recuentos y distribuciones son cálculos de Yarpuy a partir de fuentes oficiales. Las transiciones, las descomposiciones de ingresos y los estudios de empresas dependen de supuestos de enlace o estimación.',
      'The nominal wage floor reproduces an official figure. Rates, counts and distributions are Yarpuy calculations from official sources. Transitions, earnings decompositions and firm studies depend on matching or estimation assumptions.')}</p>
    <p>${l('La participación y el empleo se dividen entre residentes en edad de trabajar. El desempleo se divide entre la fuerza laboral. La informalidad se divide entre ocupados del grupo indicado. Un guion indica que no se publica una estimación. Los asteriscos remiten a la precisión de cada ejercicio.',
      'Participation and employment rates use the working-age population. Unemployment uses the labor force. Informality uses employed people in the stated group. A dash marks an unavailable estimate. Asterisks refer to study-specific precision checks.')}</p>
    ${rows.map(([id,title,first,next])=>`<h2>${id} | ${title}</h2><p>${first}</p><p>${next}</p>`).join('')}
    <h2>${l('Índices con base en 2022','Indices with a 2022 base')}</h2>
    <p>${l('El gráfico de líneas fija el valor 100 en el año 2022, el primer trimestre de 2022 o enero de 2022, según la frecuencia. ',
      'The line chart sets the index to 100 in 2022, the first quarter of 2022 or January 2022, according to frequency. ')}${indexMethod(l)}</p>
    <h2>${l('Empleo por categoría','Employment by status')}</h2>
    <p>${l('Cada grupo se define por la ocupación principal. Los totales anuales de ENAHO y EPEN cuentan personas. Las participaciones dividen entre todos los ocupados, incluidos los que trabajan sin pago. La EPEN trimestral permite comparar participaciones con pesos anuales, sin extrapolar recuentos de personas.',
      'Groups are defined by the main job. Annual ENAHO and EPEN figures count people. Shares use all employed people, including unpaid workers, as the denominator. Quarterly EPEN comparisons use annual weights for shares and do not extrapolate headcounts.')}</p>
    <h2>${l('Perfiles por edad y horas trabajadas','Age profiles and hours worked')}</h2>
    <p>${l('La comparación de jóvenes de 15 a 29 años, según el MTPE, con personas de 30 años o más excluye la edad de 14 años. Los perfiles detallados muestran los 14 años por separado. En cada edad se divide entre la población con condición de actividad conocida o entre sus ocupados. Ocultar categorías conserva la base. La proporción de desempleados en la población difiere de la tasa de desempleo, que se calcula sobre la fuerza laboral.',
      'Following MTPE, youth covers ages 15–29. The comparison with people aged 30 or older excludes 14-year-olds, shown separately in detailed age profiles. Each denominator includes either residents with known labor force status or employed people in that age group. Hiding categories keeps the denominator fixed. The unemployment rate uses the labor force, whereas age profiles show the unemployed share of the population.')}</p>
    <p>${l('La jornada semanal incluye a ocupados con cero horas y sin ingreso. Se ofrecen por separado las horas del empleo principal y la suma con otras ocupaciones, incluidas las recuperadas por la repregunta de la ENAHO. La media y la mediana se calculan sobre las horas observadas antes de suavizar la curva.',
      'Weekly hours include employed people with zero hours or no earnings. Main-job hours and total hours are shown separately. Totals include other jobs identified by ENAHO follow-up questions. Means and medians use reported hours before smoothing.')}</p>
    <h2>${l('Cómo comparar ENAHO y EPEN','Comparing ENAHO and EPEN')}</h2>
    <p>${l('La comparación de ENAHO y EPEN reúne años completos de ambas encuestas y agrupa Lima y Callao por residencia. Cada serie conserva sus ponderadores y su propia base 2022. En el gráfico, la participación de un grupo se mide sobre todos los ocupados. En la descomposición del número de asalariados informales, la tasa se calcula solo entre asalariados.',
      'The ENAHO and EPEN comparison pairs complete years and combines Lima and Callao by residence. Each survey retains its own weights and 2022 base. Chart shares refer to all employed people. The breakdown of informal employee counts uses the informality rate among employees only.')}</p>
    <p>${l('Para contar asalariados se usan P507 del módulo 500 de ENAHO (3, 4 y 6) y C310 de EPEN (3, 6 y 7). Los practicantes sin remuneración que EPEN identifica por separado quedan fuera del grupo. Las dos encuestas clasifican el empleo informal en la ocupación principal. Las diferencias entre estimaciones pueden reflejar el diseño muestral, las preguntas y la ponderación.',
      'Employee counts use ENAHO module 500 item P507 (3, 4, 6) and EPEN item C310 (3, 6, 7). Unpaid trainees identified separately by EPEN are excluded from this group. Both surveys classify informal employment in the main job. Differences between estimates may reflect sampling design, questions and weighting.')}</p>
    <h2>${l('Ingresos frente a la RMV','Earnings and the minimum wage')}</h2>
    <p>${wageNote(l)} ${l('El panel histórico de percentiles usa su propio promedio de enero a diciembre. La diferencia en puntos porcentuales se calcula con los índices sin redondear.',
      'Historical percentiles use their own January–December average. Growth differences in percentage points use unrounded indices.')}</p>
    <p>${l('En la distribución expresada en RMV, la curva es una densidad suavizada. La tabla y la consulta sobre la curva muestran el porcentaje observado con ingresos hasta cada décima de RMV, incluidos los empates. El cálculo de quienes reciben menos de una RMV excluye a quienes ganan exactamente una.',
      'The earnings curve in minimum wages shows smoothed density. The table and tooltips show observed cumulative percentages at each tenth of a minimum wage, including ties. The share below one minimum wage excludes earnings exactly at the threshold.')}</p>
    <h2>${l('Costo salarial y aportes','Wage costs and contributions')}</h2>
    <p>${l('El mapa de exposición da igual peso a cada empresa con pago válido, incluidas las de exposición cero. La vista también muestra el promedio entre las empresas expuestas y el aumento simulado del costo salarial agregado. Los pagos corresponden al periodo anterior al aumento. La referencia incluye como expuestos todos los pagos positivos inferiores a la nueva RMV. La sensibilidad exige además que el pago sea al menos la RMV anterior y conserva las mismas empresas y denominadores.',
      'The exposure map gives equal weight to all firms with valid pay, including those with zero exposure. The study also reports the average among exposed firms and the simulated increase in aggregate wage costs. Payments predate the increase. The benchmark treats all positive payments below the new minimum as exposed. The sensitivity analysis also requires pay to reach the old minimum and keeps the same firms and denominators.')}</p>
    <p>${l('Los aportes se expresan como porcentaje de la remuneración total de cada tramo. En Planilla se simulan según el régimen y el pago permanente publicado. En ENAHO se usa la remuneración bruta monetaria, el descuento previsional declarado y una estimación de EsSalud. La pensión se descuenta del sueldo del trabajador. Salud corresponde al empleador.',
      'Contributions are expressed as a share of total pay within each band. Payroll estimates use registered schemes and published regular pay. ENAHO uses gross cash wages, reported pension deductions and estimated EsSalud contributions. Pension deductions come from employee pay. Employers cover health contributions.')}</p>
    <h2>${l('Variaciones interanuales','Year-over-year changes')}</h2>
    <p>${l('Las barras parten de cero. Cada mes, trimestre o año se compara con el mismo periodo del año anterior. Si la tasa pasa del 50 % al 55 %, aumenta 5 puntos porcentuales o 10 % respecto al nivel de partida. Para calcular el cambio relativo usamos niveles sin redondear y exigimos una base positiva. En Tendencias se omiten los cambios que incluyen una estimación de precisión limitada.',
      'Bars start at zero. Each month, quarter or year is compared with the same period a year earlier. A rate that rises from 50% to 55% increases by 5 percentage points or 10% relative to its starting level. Relative changes use unrounded levels and require a positive baseline. Trends omits changes involving estimates with limited precision.')}</p>
    <h2>${l('Mi ingreso en perspectiva','My earnings in perspective')}</h2>
    <p>${l('En 2024 y 2025, los deciles se calculan con la distribución anual ponderada de cada grupo y región. Cada opción exige ingreso positivo del empleo principal, del secundario o del conjunto, según se elija. El grupo laboral corresponde al empleo principal. La ENAHO mide aquí ingresos monetarios. La EPEN incluye pagos en especie y autoconsumo. Los pagos extraordinarios mensualizados solo entran en el total de EPEN.',
      'In 2024 and 2025, annual weighted earnings deciles are calculated separately for each group and region. Each view requires positive earnings from the selected jobs (main, secondary or all). Groups reflect main-job status. ENAHO uses cash earnings here. EPEN includes in-kind payments and own consumption. Only EPEN totals include monthly shares of irregular payments.')}</p>
    <p>${l('El ingreso mínimo referencial (IMR) varía por zona y trimestre. Para evaluar el nivel de empleo se necesita el ingreso conjunto de la EPEN y la jornada. En 2024 se usan los umbrales del anexo del INEI. Solo para ese año, en Lima Metropolitana y Callao se ofrece un control adicional con el ingreso sin pagos extraordinarios y nueve referencias mensuales del BCRP.',
      'Reference income (IMR) varies by zone and quarter. The assessment requires EPEN earnings across all jobs and working hours. The 2024 thresholds come from the INEI supplement. For that year only, an additional check for Metropolitan Lima and Callao uses earnings excluding irregular payments and nine monthly BCRP references.')}</p>
    <p>${l('Para 2025, Yarpuy estima los 28 umbrales con las líneas de pobreza de ENAHO 2024, los precios y factores de expansión trimestrales de 2025 y la relación de miembros por perceptor de 2019. Las zonas posibles de cada departamento y área se basan en la EPEN de 2024. En Lima Metropolitana y Callao el umbral mensual puede diferir. La serie de subempleo conserva la clasificación del INEI hasta 2024.',
      'For 2025, Yarpuy estimates all 28 thresholds using 2024 ENAHO poverty lines, quarterly 2025 prices and survey weights, and the 2019 ratio of household members to earners. Zone options for each department and area come from the 2024 EPEN. Monthly thresholds in Metropolitan Lima and Callao may differ. The underemployment series retains INEI’s classification through 2024.')}</p>
    <h2>${l('Empleo secundario','Secondary employment')}</h2>
    <p>${l('En Tendencias, la ENAHO registra una categoría de empleo secundario en P517 después de las preguntas P514 y P515. La EPEN identifica horas efectivas en otra ocupación en la última semana (C328_T). Ambas tasas se calculan sobre los ocupados. Una persona temporalmente ausente de su segundo trabajo puede quedar fuera de la medida de EPEN.',
      'In Trends, ENAHO records a second-job category in P517 after questions P514 and P515. EPEN identifies actual hours in another job last week (C328_T). Both rates use employed people as their denominator. EPEN may exclude workers temporarily absent from their second job.')}</p>
    <h2>${l('Transiciones y brechas de ingresos','Transitions and earnings gaps')}</h2>
    <p>${l('Se comparan entrevistas del mismo trimestre de dos años consecutivos. En ENAHO pueden distar entre 10 y 14 meses. En EPEN todas las coincidencias trimestrales observadas distan doce meses. Los perfiles comparan características de 2024 según el estado de formalidad en 2025. Permanecer en la misma categoría puede incluir un cambio de empleador.',
      'Interviews are matched within the same calendar quarter in consecutive years. ENAHO interviews may be 10 to 14 months apart. All observed EPEN matches are 12 months apart. Profiles compare 2024 characteristics by 2025 formality status. Workers who stay in one category may have changed employers.')}</p>
    <p>${l('Los perfiles y la sensibilidad de Oaxaca–Blinder incorporan horas de trabajo y experiencia potencial, aproximada por la edad menos los años de estudio y seis, con mínimo de cero. ENAHO permite medir además la antigüedad en la ocupación principal. El ejercicio de EPEN mantiene su modelo de referencia y las restricciones de estabilidad de las descomposiciones RIF.',
      'Profiles and Oaxaca–Blinder sensitivity checks include hours worked and potential experience, estimated as age minus years of schooling minus six, with a floor of zero. ENAHO also measures tenure in the main occupation. The EPEN analysis retains its benchmark and RIF stability restrictions.')}</p>
    <h2>${l('Investigación y límites','Research and limitations')}</h2>
    <p>${l('Los paneles describen personas enlazadas. Las descomposiciones separan aportes estadísticos. Las comparaciones entre empresas dependen de la conectividad y normalización. Ningún resultado identifica por sí solo un efecto causal. Los modelos de referencia, las muestras y las pruebas de sensibilidad se consultan en cada sección.',
      'Panels describe matched respondents. Decompositions separate statistical contributions. Firm comparisons depend on connectivity and normalization. These estimates alone cannot identify causal effects. See each section for benchmarks, samples and sensitivity checks.')}</p></article>`;
}
