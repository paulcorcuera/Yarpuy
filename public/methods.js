// Public measurement guide. The internal audit, microdata and inputs are never served.
import {copy,inlineCopy} from './pageCopy.js';
import {benchmarkRoute} from './benchmark.js';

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
  return `<article class="about methods"><h1>${l('Fuentes y métodos','Sources and methods')}</h1>
    ${copy(l,'methods.intro')}
    <h2>${l('Comparar las fuentes','Compare sources')}</h2>
    ${methodsNav(l)}
    <h2 id="sourceRepos">${l('Repositorios en GitHub','GitHub repositories')}</h2>
    <p>${inlineCopy(l,'methods.repositories')}</p>
    <nav class="themeLinks" aria-labelledby="sourceRepos">
      ${repositories.map(([name,url])=>`<a href="${url}#${l('español','english')}" target="_blank" rel="noopener noreferrer"
        aria-label="${name} ${l('(se abre en otra pestaña)','(opens in a new tab)')}">${name} <span aria-hidden="true">↗</span></a>`).join('')}
    </nav>
    ${copy(l,'methods.guide')}</article>`;
}
