'use strict';
(()=>{
const get=id=>document.getElementById(id), route=get('motor-route'), toggle=get('motor-toggle'), workspace=get('workspace');
const stages=[
['Предцентральная извилина','Gyrus precentralis','Начало сознательного двигательного пути: волокна от коры направляются вниз.',[225,70,440,315],null,null],
['Внутренняя капсула','Capsula interna','Двигательные волокна собираются в компактный пучок.',[390,390,230,150],null,null],
['Ножки мозга','Pedunculi cerebri','Волокна проходят через средний мозг.',[480,510,290,145],null,null],
['Основание моста','Basis pontis','В мосту волокна проходят отдельными пучками.',[465,650,335,125],null,null],
['Пирамиды продолговатого мозга','Pyramides medullae oblongatae','Волокна корково-спинномозгового пути образуют пирамиды.',[480,775,280,115],[710,65,310,270],'p'],
['Перекрёст пирамид','Decussatio pyramidum','Большая часть волокон переходит на противоположную сторону. Перекрёст обозначает нижнюю границу продолговатого мозга.',[480,890,280,145],[740,410,250,220],'dp'],
['Латеральный корково-спинномозговой путь','Tractus corticospinalis lateralis','После перекрёста волокна спускаются в боковом канатике. Сознательный двигательный путь регулирует движения мышц туловища и конечностей.',[660,1040,95,95],[740,735,85,80],null],
['Передний корково-спинномозговой путь','Tractus corticospinalis anterior','Волокна, не перекрестившиеся в продолговатом мозге, идут в переднем канатике; многие переходят на другую сторону на уровне спинного мозга.',[590,1090,75,85],[825,1055,100,100],null],
['Передний рог спинного мозга','Cornu anterius medullae spinalis','Двигательный сигнал передаётся двигательным нейронам переднего рога и далее к мышцам.',[665,1070,90,100],[755,1080,85,85],null]];
let selected=0;const maps=[...route.querySelectorAll('svg')], buttons=[], regions=[];
function select(i){selected=i;const [name,latin,desc,,,key]=stages[i];get('motor-name').textContent=name;get('motor-latin').textContent=latin;get('motor-description').textContent=desc;buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));regions.forEach(([r,j])=>r.classList.toggle('active',i===j));get('motor-section').hidden=!key;get('motor-next').textContent=i===stages.length-1?'С начала':'Следующий этап →';}
function show(on){route.hidden=!on;workspace.hidden=on;toggle.setAttribute('aria-pressed',String(on));toggle.textContent=on?'К поперечному срезу':'Ход пирамидного пути';if(on)select(selected);else window.dispatchEvent(new Event('resize'));}
stages.forEach(([name,latin,desc,a,b],i)=>{const button=document.createElement('button');button.type='button';button.textContent=name;button.onclick=()=>select(i);get('motor-stages').append(button);buttons.push(button);[a,b].forEach((box,j)=>{if(!box)return;const r=document.createElementNS('http://www.w3.org/2000/svg','rect');['x','y','width','height'].forEach((k,n)=>r.setAttribute(k,box[n]));r.setAttribute('rx','8');r.setAttribute('tabindex','0');r.setAttribute('role','button');r.setAttribute('aria-label',name);r.onclick=()=>select(i);r.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i);}};maps[j].append(r);regions.push([r,i]);});});
toggle.onclick=()=>show(route.hidden);get('motor-next').onclick=()=>select((selected+1)%stages.length);get('motor-section').onclick=()=>{const key=stages[selected][5];show(false);const button=[...document.querySelectorAll('#topic-menu [data-concepts]')].find(b=>b.dataset.concepts===JSON.stringify([key]));if(button){const mode=get('mode');if(mode.value!=='study'){mode.value='study';mode.dispatchEvent(new Event('change'));}button.click();}};select(0);
})();
