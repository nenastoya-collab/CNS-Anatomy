(() => {
 const root=document.getElementById('lesson47'), card=document.getElementById('structure-card');
 const entries=Object.values(JSON.parse(document.getElementById('catalog').textContent)[0].data.concepts);
 let lastWidth=0;
 function measure(force=false) {
   const width=card.getBoundingClientRect().width;
   if (!width || (!force && Math.abs(width-lastWidth)<0.5)) return;
   lastWidth=width;
   const probe=card.cloneNode(true); probe.classList.add('card-measure');
   probe.style.width=width+'px'; probe.setAttribute('aria-hidden','true'); probe.inert=true;
   const get=id=>probe.querySelector('#'+id);
   get('note').hidden=true; get('actions').hidden=false; get('reveal').hidden=true; get('related').replaceChildren();
   card.parentElement.append(probe);
   let max=0;
   for(const e of entries){
     get('heading').textContent=e.ru; get('latin').textContent=e.la; get('latin').hidden=!e.la;
     const desc=get('description'); desc.hidden=false; desc.replaceChildren();
     for(const row of [e.description, e.association ? 'Латынь и ассоциации: '+e.association : ''].filter(Boolean).join('\n').split('\n')) {
       const span=document.createElement('span'); span.className='card-line';
       const match=row.match(/^([^:]+):\s*(.*)$/);
       if(match){ const strong=document.createElement('strong'); strong.textContent=match[1]+': '; span.append(strong,match[2]); if(match[1]==='Латынь и ассоциации') span.classList.add('card-latin-associations'); } else span.textContent=row;
       desc.append(span);
     }
     max=Math.max(max,probe.getBoundingClientRect().height);
   }
   probe.remove(); root.style.setProperty('--card-space',Math.ceil(max+8)+'px');
 }
 function measureButtons(){const buttons=[...root.querySelectorAll('#topic-menu button,#topic-menu h3')]; if(!buttons.length)return; if(!buttons.some(b=>b.getClientRects().length))return; root.style.setProperty('--button-height','auto'); const h=Math.max(26,...buttons.map(b=>b.getBoundingClientRect().height));root.style.setProperty('--button-height',Math.ceil(h)+'px');}
 const schedule=()=>requestAnimationFrame(()=>measure());
 new ResizeObserver(schedule).observe(card);
 window.addEventListener('resize',()=>requestAnimationFrame(()=>measure(true)));
 document.fonts.ready.then(()=>{measure(true);measureButtons();}); window.addEventListener("resize",measureButtons); new ResizeObserver(measureButtons).observe(root.querySelector("#panel")); measure(true);measureButtons();
})();