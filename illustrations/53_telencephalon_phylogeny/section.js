(() => {
 const root=document.getElementById('lesson53'), card=document.getElementById('structure-card');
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
 const host=root.querySelector('#topic-menu');
 const menu=JSON.parse(document.getElementById('catalog').textContent)[0].data.menu;
 function groupMenu(){
   // Match the actual menu data, not a hard-coded count of children.
   for(const item of menu.filter(i=>i.children)){
     const parent=[...host.children].find(e=>e.textContent===item.ru);
     if(!parent)continue;
     parent.classList.add('menu-parent');
     if(parent.nextElementSibling?.classList.contains('topic-sub'))continue;
     const sub=document.createElement('div');sub.className='topic-sub';
     for(const child of item.children){
       const node=parent.nextElementSibling;
       if(node?.tagName==='BUTTON' && node.textContent===child.ru)sub.append(node);
     }
     parent.after(sub);
   }
 }
 function measureButtons(){
   if(!host.clientWidth)return;
   groupMenu();
   const buttons=[...host.querySelectorAll('button,h3')];
   root.style.setProperty('--button-height','auto');
   for(const b of buttons)b.classList.remove('full-row');
   for(const b of buttons)if(b.tagName==='BUTTON' && b.getBoundingClientRect().height>26.1)b.classList.add('full-row');
   for(const parent of [host,...host.querySelectorAll('.topic-sub')]){
     let pending=null;
     for(const b of parent.children){
       if(b.tagName!=='BUTTON'||b.classList.contains('full-row')||b.classList.contains('menu-parent')){
         if(pending)pending.classList.add('full-row');pending=null;
       }else if(pending)pending=null;else pending=b;
     }
     if(pending)pending.classList.add('full-row');
   }
   root.style.setProperty('--button-height',Math.ceil(Math.max(26,...buttons.map(b=>b.getBoundingClientRect().height)))+'px');
 }
 const schedule=()=>requestAnimationFrame(()=>measure());
 new ResizeObserver(schedule).observe(card);
 window.addEventListener('resize',()=>requestAnimationFrame(()=>measure(true)));
 document.fonts.ready.then(()=>{measure(true);measureButtons();}); window.addEventListener("resize",measureButtons); let menuWidth=0; new ResizeObserver(()=>{const w=root.querySelector("#topic-menu").clientWidth;if(w!==menuWidth){menuWidth=w;measureButtons();}}).observe(root.querySelector("#panel")); measure(true);measureButtons();
})();
(()=>{const root=document.getElementById('lesson53');const menu=root.querySelector('#topic-menu');const sync=()=>root.classList.toggle('region-selected',!![...menu.querySelectorAll('button[aria-pressed=true]')].find(b=>JSON.parse(b.dataset.concepts||'[]').includes('paleo')));new MutationObserver(sync).observe(menu,{subtree:true,attributes:true,childList:true,attributeFilter:['aria-pressed']});sync();})();
