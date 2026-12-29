// Export only selected aggregate graphics. Never rasterize a form or the document.
const targets=['.plotPanel','#panel','.carto','.profilePlot','.destinations','.gapBreakdown',
  '.varianceAnova','.genderSummary','.genderPlot','.panel:has(.industryBars)','.industryComposition'];
const omit='.studyTip,#tip,#mapTip,.studyCursor,#cursor,.mapZoom,.scrollHelp,[data-private],.png,select,input,[data-category][aria-pressed=false]';
const clean=text=>text.trim().replace(/\s+/g,' ');
const lang=()=>document.documentElement.lang==='en';
const rect=el=>el.getBoundingClientRect();

function vector(el){
  const svg=el.cloneNode(true);
  const original=[el,...el.querySelectorAll('*')];
  [svg,...svg.querySelectorAll('*')].forEach((node,i)=>{
    const style=getComputedStyle(original[i]);
    for(const prop of ['fill','stroke','stroke-width','stroke-dasharray','stroke-linejoin','stroke-linecap','paint-order','fill-opacity','opacity','color','font-size','font-weight','text-anchor','visibility','display']){
      node.setAttribute(prop,style.getPropertyValue(prop));
    }
    node.setAttribute('font-family','Arial, sans-serif');
    node.removeAttribute('style');
  });
  svg.querySelectorAll(omit).forEach(e=>e.remove());
  svg.setAttribute('width',rect(el).width);
  svg.setAttribute('height',rect(el).height);
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
}

export async function exportImage(panel){
  const bounds=rect(panel),pad=24,wide=panel.querySelector('.wideHistory');
  const width=bounds.width+pad*2+(wide?wide.scrollWidth-wide.clientWidth:0);
  const main=panel.closest('.territorial,#series,.factFigure');
  const text=selector=>clean(main.querySelector(selector)?.innerText||'');
  const filters=[...main.querySelectorAll('.tools select,#controls select')].filter(el=>
    !el.closest('[data-private],.piura')&&!(panel.matches('.destinations')&&el.closest('.mobilityTrend'))&&rect(el).width&&(!el.closest('#growth')||panel.closest('#growth')));
  const source=panel.closest('#growth')?'ENAHO 2012–2025, IPC / CPI, RMV':text('.dataOrigin,#context,#heading p,.factSource span');
  const title=panel.closest('#growth')?text('#growth h2'):text('h1,figcaption');
  const base=panel.closest('#growth')?text('#growth>p')+' '+text('#growth footer'):
    panel.closest('.homeGraphic')?.querySelector('p')?.innerText||
    text('.gapCoverage,.varianceContext,#note,.territorial > footer,.factCI').replace(/[^.]*→$/,'').trim();
  const subtitle=[source,text('.gapReading'),...filters.map(el=>el.selectedOptions[0]?.textContent),
    text('#controls .toggle [aria-pressed=true]')].filter(Boolean).join('  /  ');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  const wrap=(s,font)=>{
    ctx.font=font;
    const rows=[];
    for(const word of s.split(/\s+/)){
      if(!rows.length||ctx.measureText(rows.at(-1)+' '+word).width>width-2*pad)rows.push(word);
      else rows[rows.length-1]+=' '+word;
    }
    return rows;
  };
  const bold='600 20px Montserrat',small='13px Montserrat';
  const head=wrap(title,bold),sub=wrap(subtitle,small),foot=wrap(base,small);
  const top=pad+head.length*28+sub.length*20+20;
  const credit=wrap('Yarpuy   /   '+clean(document.querySelector('.brand small').textContent),small);
  const height=top+bounds.height+foot.length*20+pad*2+credit.length*20;
  const scale=Math.max(3,Math.ceil(2100/width));
  canvas.width=Math.ceil(width*scale);canvas.height=Math.ceil(height*scale);
  ctx.scale(scale,scale);ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
  ctx.textBaseline='top';
  function lines(list,font,y,step,color){
    ctx.font=font;ctx.fillStyle=color;
    list.forEach((line,i)=>ctx.fillText(line,pad,y+i*step));
  }
  lines(head,bold,pad,28,'#182f4b');
  lines(sub,small,pad+head.length*28,20,'#166960');
  lines(foot,small,top+bounds.height+12,20,'#50647c');
  lines(credit,small,height-16-credit.length*20,20,'#166960');

  // Use measured coordinates to keep axis labels, uncertainty marks and legends aligned.
  const pos=r=>[pad+r.left-bounds.left,top+r.top-bounds.top];
  const range=document.createRange(),images=[];
  function paint(el){
    if(el.matches(omit)||!el.getClientRects().length)return;
    if(el.matches('button:not(.destination,.studyLine,[data-industry]),.destinations .studyHint'))return;
    const style=getComputedStyle(el),r=rect(el),[x,y]=pos(r);
    if(style.visibility==='hidden')return;
    ctx.fillStyle=style.backgroundColor;
    ctx.fillRect(x,y,r.width,r.height);
    if(el.matches('.studyLine.wageMark span,.studyLine.pairedDash span,.metric.wageMark i')){
      ctx.fillStyle=style.color;
      for(let i=0;i<3;i++)ctx.fillRect(x+i*8,y+r.height/2-1,5,3);
    }else if(el.matches('.studyLine span')){
      const marker=getComputedStyle(el,'::before'),w=parseFloat(marker.width)||20,h=parseFloat(marker.height)||3;
      ctx.fillStyle=style.color;ctx.fillRect(x,y+(r.height-h)/2,w,h);
    }
    if(el.matches('svg')){
      const img=new Image();
      img.src=vector(el);
      const left=x+(wide&&wide.contains(el)?wide.scrollLeft:0);
      images.push(img.decode().then(()=>ctx.drawImage(img,left,y,r.width,r.height)));
      return;
    }
    for(const node of el.childNodes){
      if(node.nodeType===1){paint(node);continue}
      if(node.nodeType!==3)continue;
      ctx.font=style.fontWeight+' '+style.fontSize+' Montserrat';ctx.fillStyle=style.color;
      for(const match of node.data.matchAll(/\S+/g)){
        range.setStart(node,match.index);range.setEnd(node,match.index+match[0].length);
        const box=range.getBoundingClientRect();
        if(box.width)ctx.fillText(match[0],...pos(box));
      }
    }
  }
  paint(panel);
  await Promise.all(images);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw Error('PNG');
  const anchor=document.createElement('a');
  anchor.href=URL.createObjectURL(blob);
  const fact=panel.closest('.factArticle')?.dataset.id;
  anchor.download='Yarpuy-'+(fact||document.body.dataset.page)+'-'+(lang()?'en':'es')+'.png';
  anchor.click();
  setTimeout(()=>URL.revokeObjectURL(anchor.href),5000);
}

export function observeFigures(main){
  const decorate=()=>{
    for(const panel of main.querySelectorAll(targets.join(','))){
      const before=panel.nextElementSibling;
      const available=panel.querySelector('svg:not(.icon)')||panel.matches('.profilePlot');
      if(!available){if(before?.matches('.png'))before.remove();continue}
      if(before?.matches('.png')){
        const label=lang()?'Download PNG':'Descargar PNG';
        if(!before.disabled&&before.textContent!==label)before.textContent=label;
        continue
      }
      const button=document.createElement('button');
      button.className='png';
      button.textContent=lang()?'Download PNG':'Descargar PNG';
      button.onclick=async e=>{
        e.stopPropagation();
        button.disabled=true;
        try{await exportImage(panel)}
        catch(error){console.error(error);button.textContent=lang()?'PNG unavailable':'PNG no disponible'}
        finally{button.disabled=false}
      };
      panel.after(button);
    }
  };
  const observer=new MutationObserver(records=>{
    if(records.some(r=>!r.target.closest?.('svg,.studyTip,#tip,[data-private]')))decorate();
  });
  observer.observe(main,{childList:true,subtree:true});
}
