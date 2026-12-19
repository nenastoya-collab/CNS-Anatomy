'use strict';
const catalog = JSON.parse(document.getElementById('catalog').textContent);
const byId = id => document.getElementById(id);
const svg = (tag, attributes) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
};
const button = (text, click) => {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.addEventListener('click', click);
  return element;
};
const viewport = byId('viewport'), stage = byId('stage'), map = byId('map');
const annotations = byId('annotations'), annotationToggle = byId('annotation-toggle');
const marks = byId('marks'), modeControl = byId('mode');
let data, concepts, groups, questionTargets;
let menuSelection = null;
const areaElements = [], neuronElements = [];
let mode = 'study', selection = null, revealed = false;
let queue = [], errors = [], cursor = 0, correct = 0, answered = false;
let fitWidth = 0;
let zoom = 1, drag = null, suppressClick = false;
const currentQuestion = () => queue[cursor];
const groupIsAccepted = question => question?.accept.some(key => groups.some(group => group.id === key));
const areaIsAccepted = question => question?.accept.some(key => questionTargets.has(key));
const areaConcepts = area => [area.concept, ...(area.related || [])];
const hint = text => { byId('status').textContent = text; };

function makeHot(area, parent, type = false) {
  const hot = svg('g', {'data-area-id': area.id, class: type ? 'hot neuron-hit' : 'hot', role:'button', tabindex:0});
  hot.append(svg('path', {d:area.path, class:type ? 'outer' : 'shape', ...(area.line ? {'style':'fill:none;stroke-linecap:round'} : {})}));
  hot.append(svg('path', {d:area.path, class:'hit', 'stroke-width':area.hitStroke || 0, ...(area.line ? {'style':'fill:none;pointer-events:stroke;stroke-linecap:round'} : {})}));
  hot.addEventListener('click', () => { if (!suppressClick) choose(area, type); });
  hot.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      choose(area, type);
    }
  });
  parent.append(hot);
  return hot;
}
function showTheory(open) {
  byId("theory").hidden = !open;
  byId("structure-card").hidden = open;
  byId("theory-toggle").textContent = open ? "Выбранная структура" : "Теория по иллюстрации";
  byId("theory-toggle").setAttribute("aria-pressed", String(open));
}
byId("theory-toggle").addEventListener("click", () => showTheory(byId("theory").hidden));
function mount(entry) {
  data = entry.data;
  map.closest('main').dataset.illustration = data.id;
  menuSelection = null;
  byId("theory-text").textContent = data.theory || "";
  showTheory(false);
  concepts = data.concepts;
  groups = data.groups || data.neurons || [];
  questionTargets = new Set(data.areas.flatMap(areaConcepts));
  areaElements.length = neuronElements.length = 0;
  byId('anatomy').replaceChildren(); const layer=byId('color-layer'); layer.replaceChildren(); for(const a of data.areas){layer.append(svg('path',{d:a.path,fill:a.line?'none':a.color,'fill-opacity':'.12',stroke:a.line?'#fafafa':'none','stroke-width':a.line?5:0}));}
  byId('typeAreas').replaceChildren();
  stage.querySelectorAll('.type-button, .group-controls').forEach(element => element.remove());
  stage.classList.remove('has-controls');

  const image = byId('original');
  image.alt = data.image.alt || data.title;
  image.width = data.image.width;
  image.height = data.image.height;
  image.src = entry.image;
  image.parentElement.style.setProperty('--art-ratio', data.image.width + ' / ' + data.image.height);
  map.setAttribute('viewBox', (data.image.viewBox || [0,0,data.image.width,data.image.height]).join(' '));
  byId('title').textContent = entry.number ? entry.number + ' · ' + entry.title : entry.title;
  document.title = entry.title;

  for (const raw of [...data.areas].sort((a,b) => (a.priority ?? 10) - (b.priority ?? 10))) {
    const area = {...raw, related: raw.related || []};
    areaElements.push([area, makeHot(area, byId('anatomy'))]);
  }

  const positions = groups.map(group => group.x).sort((a,b) => a-b);
  const positionButtons = groups.length > 0 && groups.length <= 4 && positions.every((x,i) =>
    Number.isFinite(x) && x >= data.image.width * .1 && x <= data.image.width * .9 &&
    (!i || x - positions[i-1] >= data.image.width * .19));
  const controls = document.createElement('div');
  controls.className = 'group-controls';
  if (!positionButtons && groups.length && data.groupControls !== 'annotations') stage.append(controls);
  if (positionButtons) {
    stage.classList.add('has-controls');
    const gap = Math.min(data.image.width * .22, ...positions.slice(1).map((x,i) => x-positions[i]));
    stage.style.setProperty('--group-button-width', 'min(' + (gap * 96 / data.image.width) + '%,170px)');
  }
  groups.forEach((group, index) => {
    const area = {...group, concept:group.id, related:[], id:'group-' + group.id};
    const hot = makeHot(area, byId('typeAreas'), true);
    const label = group.buttonLabel || data.groupButtonLabel || 'Определить группу';
    const control = button(label, () => choose(area, true));
    control.className = positionButtons ? 'type-button' : 'type-button flow';
    if (positionButtons) control.style.left = (100 * group.x / data.image.width) + '%';
    control.setAttribute('aria-label', label + ' ' + (index + 1));
    if (data.groupControls !== 'annotations') (positionButtons ? stage : controls).append(control);
    neuronElements.push([area, hot, control]);
  });

  renderAnnotations();
  renderMenu();
  mode = modeControl.value = 'study';
  modeControl.querySelector('[value="test"]').disabled = !data.questions?.length;
  queue = errors = [];
  cursor = correct = 0;
  answered = false;
  setZoom(1);
  resetSelection();
  viewport.scrollTo(0,0);
}

function renderAnnotations() {
  annotations.replaceChildren();
  for(const l of data.landmarkLines || []) { const g=svg('g',{'pointer-events':'none'}); g.append(svg('path',{d:l.path,fill:'none',stroke:'#334155','stroke-width':4,'stroke-dasharray':'12 9'})); for(const [i,t] of [l.text,l.sub].entries()){if(!t)continue;const e=svg('text',{x:l.x,y:l.y+i*28,'text-anchor':'middle','font-size':i?21:28,fill:'#334155',stroke:'white','stroke-width':4,'paint-order':'stroke'});e.textContent=t;g.append(e);} annotations.append(g); }
  const targets = [...areaElements, ...neuronElements];
  for (const a of data.annotations || []) {
    const target = targets.find(([area]) => area.id === a.target);
    if (!target) continue;
    const [area] = target, type = a.target.startsWith('group-');
    const g = svg('g', {class:'annotation', transform:`translate(${a.x} ${a.y})`, role:'button', tabindex:0, 'aria-label':a.text, 'data-answer':String(a.answer === true), 'data-concept':area.concept});
    const t = svg('text', {'text-anchor':a.anchor || 'middle', 'dominant-baseline':'central', 'font-size':a.fontSize || data.image.width * .023});
    t.textContent = a.text;
    if(a.color) t.style.fill=a.color;
    if(a.leaderVertical)g.append(svg('path',{d:'M0 30 V270',fill:'none',stroke:'#334155','stroke-width':3,'stroke-dasharray':'12 9','pointer-events':'none'})); if(a.leader){const [lx,ly]=a.leader;g.append(svg('path',{d:`M${a.leaderStart || 420} 15 H${lx-a.x-35} L${lx-a.x} ${ly-a.y}`,fill:'none',stroke:a.color,'stroke-width':3,'pointer-events':'none'}));}
    if (a.numbered) { const circle = svg('circle',{r:23,fill:'#fff',stroke:'#174d80','stroke-width':3}); g.append(circle); }
    g.append(t); annotations.append(g);
    const activate = () => {if (!suppressClick) choose(area,type);};
    g.addEventListener('click',activate);
    g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate();}});
  }
}
annotationToggle.addEventListener('change', updateControls);
function updateAnnotationSelection() {
  const keys = mode === 'study' ? (selection ? [selection.key] : menuSelection?.concepts || []) : [];
  for (const g of annotations.children) {
    const selected = keys.includes(g.dataset.concept);
    const visible = selected || (annotationToggle.checked && (mode === 'study' || g.dataset.answer !== 'true'));
    g.classList.toggle('annotation-selected', selected);
    g.style.display = visible ? '' : 'none';
    g.setAttribute('tabindex', visible ? '0' : '-1');
  }
}
function updateControls() {
  annotationToggle.disabled = !(data.annotations || []).length;
  updateAnnotationSelection();

  byId("theory-controls").hidden = true;
  byId("topic-menu").hidden = mode !== "study" || !data.menu?.length;
  if (mode !== "study") showTheory(false);
  const question = currentQuestion();
  const typeQuestion = mode === 'test' && groupIsAccepted(question) && !areaIsAccepted(question);
  
  map.classList.toggle('type-question', typeQuestion);
  byId('anatomy').style.pointerEvents = typeQuestion ? 'none' : '';
  byId('anatomy').setAttribute('aria-hidden', String(typeQuestion));
  for (const [area, element] of areaElements) {
    element.setAttribute('tabindex', typeQuestion ? '-1' : '0');
    element.setAttribute('aria-label', mode === 'study'
      ? (area.label?.ru || concepts[area.concept].ru) + (area.number ? ' ' + area.number : '') + ((area.group || area.neuron) ? ' · ' + (area.group || area.neuron) : '')
      : 'Область рисунка · ' + (areaElements.findIndex(([item]) => item === area) + 1));
  }
  for (const [area, element, control] of neuronElements) {
    element.setAttribute('tabindex', '-1');
    element.setAttribute('aria-hidden', 'true');
    control.disabled = mode === 'test' && (!groupIsAccepted(question) || answered);
    control.setAttribute('aria-pressed', String(selection?.type && selection.area.id === area.id || false));
  }
  byId('assessment').hidden = mode !== 'test';
  byId('prompt').textContent = question ? (cursor + 1) + ' / ' + queue.length + ' · ' + question.prompt : 'Тест завершён';
  byId('score').textContent = 'Верно ' + correct + ' из ' + (cursor + Number(answered));
  byId('next').hidden = !(question && answered);
  byId('next').textContent = cursor + 1 === queue.length ? 'Показать результат' : 'Следующее задание';
  byId('retry').disabled = !!question || !errors.length;
  byId('restart').hidden = !!question;
}

function dimOthers(){
 if(data.id === "37_dorsal_brainstem") return;
 if(!marks.querySelector('.highlight'))return;
 const ns='http://www.w3.org/2000/svg';
 const defs=svg('defs',{}), mask=svg('mask',{id:'selection-mask',maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse'});
 const [x,y,w,h]=data.image.viewBox || [0,0,data.image.width,data.image.height];
 for(const [k,v] of Object.entries({x,y,width:w,height:h}))mask.setAttribute(k,v);
 mask.append(svg('rect',{x,y,width:w,height:h,fill:'white'}));
 for(const p of marks.querySelectorAll('.highlight')){const line=p.style.fill==='none';mask.append(svg('path',{d:p.getAttribute('d'),fill:line?'none':'black',stroke:'black','stroke-width':line?16:2,'stroke-linecap':'round','stroke-linejoin':'round'}));}
 defs.append(mask);marks.prepend(svg('rect',{x,y,width:w,height:h,class:'focus-veil',mask:'url(#selection-mask)'}));marks.prepend(defs);
}
function syncMenuSelection() {
  document.querySelectorAll('#topic-menu button[data-concepts]').forEach(b => {
    const keys = JSON.parse(b.dataset.concepts);
    b.setAttribute('aria-pressed', String(mode === 'study' && !!selection && keys.includes(selection.key)));
  });
}
function cardDescription(entry) {
  const text = entry.cardText || entry.description || '';
  if (!entry.association) return text;
  const label = entry.la ? 'Латынь и ассоциации' : 'Ассоциация';
  return [text, label + ': ' + entry.association].filter(Boolean).join('\n');
}
function renderSelection() {
  syncMenuSelection();
  marks.replaceChildren();
  const actions = byId('actions'), related = byId('related');
  const latin = byId('latin'), description = byId('description'), note = byId('note');
  actions.hidden = !selection;
  related.replaceChildren();
  latin.hidden = description.hidden = note.hidden = true;
  byId('reveal').hidden = true;
  if (!selection) {
    byId('heading').textContent = mode === 'test' ? (currentQuestion() ? 'Выберите ответ на рисунке' : 'Тест завершён') : 'Выберите область рисунка';
    return;
  }
  const {area,key,type,result} = selection;
  if (!result && data.focusPaths?.[key]) {
    marks.append(svg('path', {d:data.focusPaths[key], class:'shape highlight focus-outline', 'pointer-events':'none'}));
  } else
  {
    const item = area;
    const path = item.relatedPaths?.[key] || item.path;
    marks.append(svg('path', {d:path, class:'shape highlight' + (result ? ' ' + result : ''), ...(item.highlightColor && !result ? {style:`--mark:${item.highlightColor};--tint:transparent;${item.line?'fill:none;stroke-width:12px;stroke-linecap:round;filter:drop-shadow(0 0 5px '+item.highlightColor+')':'stroke-width:5px'}`} : item.line ? {'style':'fill:none;stroke-linecap:round;stroke-width:3px'} : {})}));
  }
  for (const leader of (area.leaderPaths || [])) {
    marks.append(svg('path', {d:leader, class:'shape highlight leader-highlight', style:'fill:none;stroke:#a3243d;stroke-width:5px;stroke-linecap:round;stroke-linejoin:round'}));
  }
  dimOthers();
  if (!revealed) {
    byId('heading').textContent = 'Область выбрана';
    byId('reveal').hidden = false;
    return;
  }
  const entry = key === area.concept ? {...concepts[key], ...area.label} : concepts[key];
  byId('heading').textContent = entry.ru;
  latin.textContent = entry.la;
  description.textContent = cardDescription(entry);
  latin.hidden = !entry.la;
  description.hidden = !description.textContent;
  const noteText = area.note ? data.notes?.[area.note] : '';
  if (noteText) {
    note.textContent = noteText;
    note.hidden = false;
  }
  if (mode === 'test') return;
  const choices = areaConcepts(area);
  if (choices.length > 1) for (const alternative of choices) {
    const tab = button(concepts[alternative].ru, () => {
      selection.key = alternative;
      renderSelection();
      [...related.children].find(el => el.getAttribute('aria-pressed') === 'true')?.focus({preventScroll:true});
    });
    tab.setAttribute('aria-pressed', String(alternative === key));
    related.append(tab);
  }
}

function choose(area, type) {
  menuSelection = null;
  document.querySelectorAll("#topic-menu button").forEach(b=>b.setAttribute("aria-pressed","false"));
  showTheory(false);
  const question = currentQuestion();
  if (mode === 'test' && (!question || answered || (type ? !groupIsAccepted(question) : !areaIsAccepted(question)))) return;
  if (mobileLayout.matches) setPanel(true);
  byId('panel-content').scrollTop = 0;
  revealed = mode !== 'recall';
  const accepted = mode === 'test' && areaConcepts(area).find(key => question.accept.includes(key));
  const result = mode !== 'test' ? null : accepted ? 'good' : 'bad';
  selection = {area,type,key:accepted || area.concept,result};
  if (mode === 'test') {
    answered = true;
    if (accepted) correct++;
    else errors.push(question);
    hint(accepted ? 'Верно.' : 'Неверно. На карточке указана выбранная структура.');
  } else {
    hint('');
  }
  updateControls();
  renderSelection();
}

function shuffle(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function resetSelection() {
  menuSelection = null;
  document.querySelectorAll("#topic-menu button").forEach(b=>b.setAttribute("aria-pressed","false"));
  selection = null;
  revealed = false;
  hint('');
  updateControls();
  renderSelection();
}
function startTest(items) {
  queue = shuffle(items);
  errors = [];
  cursor = correct = 0;
  answered = false;
  resetSelection();
}
modeControl.addEventListener('change', () => {
  mode = modeControl.value;
  if (mode === 'test') { setPanel(true); startTest(data.questions); }
  else resetSelection();
});
byId('reset').addEventListener('click', resetSelection);
byId('reveal').addEventListener('click', () => { revealed = true; renderSelection(); byId('heading').setAttribute('tabindex','-1'); byId('heading').focus({preventScroll:true}); });
byId('next').addEventListener('click', () => {
  if (!answered) return;
  cursor++;
  answered = false;
  resetSelection();
  if (!currentQuestion()) hint('Тест завершён. Правильных ответов ' + correct + ' из ' + queue.length + '.');
});
byId('retry').addEventListener('click', () => startTest(errors));
byId('restart').addEventListener('click', () => startTest(data.questions));

function layoutFigure() {
  if (!data) return;
  const pad = 24;
  const availableWidth = Math.max(1, viewport.clientWidth - pad);
  const availableHeight = Math.max(1, viewport.clientHeight - pad);
  const controls = stage.querySelector('.group-controls');
  const reserved = stage.classList.contains('has-controls') ? 58 : 0;
  let width = Math.min(availableWidth, Math.max(1, availableHeight - reserved) * data.image.width / data.image.height);
  if (controls) {
    // Account for wrapping group buttons at the fitted width.
    for (let i = 0; i < 5; i++) {
      stage.style.width = width + 'px';
      const next = Math.min(width, Math.max(1, availableHeight - controls.offsetHeight) * data.image.width / data.image.height);
      if (Math.abs(next - width) < 1) break;
      width = next;
    }
  }
  fitWidth = width;
  stage.style.width = Math.floor(fitWidth * zoom) + 'px';
  viewport.classList.toggle('zoomed', zoom > 1);
}
function setZoom(next) {
  const oldWidth = stage.offsetWidth || 1;
  const oldHeight = stage.offsetHeight || 1;
  const centerX = (viewport.scrollLeft + viewport.clientWidth / 2 - stage.offsetLeft) / oldWidth;
  const centerY = (viewport.scrollTop + viewport.clientHeight / 2 - stage.offsetTop) / oldHeight;
  zoom = Math.max(1, Math.min(4, next));
  layoutFigure();
  viewport.scrollLeft = zoom === 1 ? 0 : stage.offsetLeft + centerX * stage.offsetWidth - viewport.clientWidth / 2;
  viewport.scrollTop = zoom === 1 ? 0 : stage.offsetTop + centerY * stage.offsetHeight - viewport.clientHeight / 2;
  byId('scale').textContent = Math.round(zoom * 100) + '%';
  byId('minus').disabled = zoom === 1;
  byId('fit').disabled = zoom === 1;
  byId('plus').disabled = zoom === 4;
}
new ResizeObserver(() => layoutFigure()).observe(viewport);
byId('minus').addEventListener('click', () => setZoom(zoom - .5));
byId('plus').addEventListener('click', () => setZoom(zoom + .5));
byId('fit').addEventListener('click', () => setZoom(1));
viewport.addEventListener('pointerdown', event => {
  suppressClick = false;
  if (zoom === 1 || !event.isPrimary || event.button !== 0 || event.target.closest('button')) return;
  drag = {id:event.pointerId,x:event.clientX,y:event.clientY,left:viewport.scrollLeft,top:viewport.scrollTop,moved:false};
});
viewport.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId) return;
  const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
  if (!drag.moved && Math.hypot(dx,dy) < 6) return;
  if (!drag.moved) viewport.setPointerCapture(event.pointerId);
  drag.moved = true;
  viewport.classList.add('dragging');
  viewport.scrollLeft = drag.left - dx;
  viewport.scrollTop = drag.top - dy;
});
function stopDrag(event) {
  if (!drag || drag.id !== event.pointerId) return;
  suppressClick = drag.moved;
  if (suppressClick) setTimeout(() => { suppressClick = false; }, 0);
  drag = null;
  viewport.classList.remove('dragging');
}
viewport.addEventListener('pointerup', stopDrag);
viewport.addEventListener('pointercancel', stopDrag);
viewport.addEventListener('lostpointercapture', stopDrag);
viewport.addEventListener('keydown', event => {
  if (event.target !== viewport || zoom === 1) return;
  const offset = {ArrowLeft:[-55,0],ArrowRight:[55,0],ArrowUp:[0,-55],ArrowDown:[0,55]}[event.key];
  if (!offset) return;
  event.preventDefault();
  viewport.scrollBy(...offset);
});
const workspace = byId('workspace');
const panelToggle = byId('panel-toggle');
const separator = byId('separator');
const mobileLayout = matchMedia('(max-width:680px)');
let expanded = true, panelWidth = 30;

function setPanel(open) {
  if (open === expanded && panelToggle.getAttribute('aria-expanded') === String(open)) return;
  expanded = open;
  workspace.classList.toggle('collapsed', !open);
  byId('panel-content').hidden = !open;
  separator.tabIndex = open ? 0 : -1;
  panelToggle.setAttribute('aria-expanded', String(open));
  panelToggle.textContent = open ? 'Свернуть' : 'Развернуть';
  panelToggle.setAttribute('aria-label', open ? 'Свернуть панель ответов' : 'Развернуть панель ответов');
}
panelToggle.addEventListener('click', () => setPanel(!expanded));
if (mobileLayout.matches) setPanel(false);
function resizePanel(value) {
  panelWidth = Math.min(45, Math.max(22, value));
  workspace.style.setProperty('--panel', panelWidth + '%');
  separator.setAttribute('aria-valuenow', String(Math.round(panelWidth)));
}
separator.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  separator.setPointerCapture(event.pointerId);
});
separator.addEventListener('pointermove', event => {
  if (!separator.hasPointerCapture(event.pointerId)) return;
  const box = workspace.getBoundingClientRect();
  resizePanel(100 * (box.right - event.clientX) / box.width);
});
separator.addEventListener('keydown', event => {
  if (!['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
  event.preventDefault();
  resizePanel({ArrowLeft:panelWidth+2,ArrowRight:panelWidth-2,Home:22,End:45}[event.key]);
});

const picker = byId('module-select');
for (const [index,entry] of catalog.entries()) {
  const option = document.createElement('option');
  option.value = index;
  option.textContent = [entry.number,entry.title].filter(Boolean).join(' · ');
  picker.append(option);
}
picker.addEventListener('change', () => mount(catalog[picker.value]));
byId('module-picker').hidden = catalog.length < 2;
if (catalog.length) { mount(catalog[catalog.length-1]); picker.value=String(catalog.length-1); }
else byId('heading').textContent = 'Список иллюстраций пуст. Обновите index.html командой сборки.';




function renderMenu(){
 const host=byId('topic-menu'); host.replaceChildren();
 function add(items,parent){for(const item of items){if(!item.concepts.length && item.children){const h=document.createElement("h3");h.textContent=item.ru;parent.append(h);add(item.children,parent);continue;}const b=button(item.ru,()=>{
 if (item.group) {
   const target = neuronElements.find(([area]) => area.concept === item.group);
   if (target) { choose(target[0], true); return; }
 }
 if (item.area) {
   const target = areaElements.find(([area]) => area.id === item.area);
   if (target) { choose(target[0], false); return; }
 }
 resetSelection(); menuSelection=item; updateAnnotationSelection(); b.setAttribute('aria-pressed','true');
 byId('heading').textContent=item.ru;
 if(item.concepts.length===1){const entry=concepts[item.concepts[0]];if(entry){const latin=byId('latin'),description=byId('description');latin.textContent=entry.la||'';latin.hidden=!entry.la;description.textContent=cardDescription(entry);description.hidden=!description.textContent;}}
 if(item.concepts.length===1 && data.focusPaths?.[item.concepts[0]]){const target=areaElements.find(([a])=>a.concept===item.concepts[0]);if(target){choose(target[0],false);return;}}
 if (item.highlightLabel) {
   const concept = item.concepts.length === 1 ? concepts[item.concepts[0]] : null;
   byId('description').textContent = cardDescription({...concept,cardText:'',description:item.highlightLabel});
   byId('description').hidden = false;
 }
 const note=byId('note'); note.textContent=item.note||''; note.hidden=!item.note;
 for(const [a] of areaElements){const key=areaConcepts(a).find(k=>item.concepts.includes(k));if(!key)continue;marks.append(svg('path',{d:a.relatedPaths?.[key]||a.path,class:'shape highlight',...(a.highlightColor?{style:`--mark:${a.highlightColor};--tint:transparent;${a.line?'fill:none;stroke-width:12px;stroke-linecap:round':'stroke-width:5px'}`} : a.line?{style:'fill:none;stroke-width:3px;stroke-linecap:round'}:{})}));}
 dimOthers();
 }); const entry = item.concepts.length === 1 ? concepts[item.concepts[0]] : null;
 if (entry?.menuType) b.dataset.topicType = entry.menuType;
 if (entry?.menuColor || (data.id === '38_cerebellum' && item.menuColor)) b.style.setProperty('--topic-color', (data.id === '38_cerebellum' && item.menuColor) || entry.menuColor);
 b.dataset.concepts=JSON.stringify(item.concepts); b.setAttribute('aria-pressed','false');parent.append(b);if(item.children){const sub=document.createElement('div');sub.className='topic-sub';parent.append(sub);add(item.children,sub);}}}
 add(data.menu||[],host);
}

const terms=[["Вегетативная / автономная нервная система", "Регулирует работу внутренних органов. Вегетативная и автономная — синонимы.", "вегетатив[а-яё]*|автоном[а-яё]*"], ["Соматическая нервная система", "Чувствительность тела и управление скелетными мышцами.", "соматическ[а-яё]*"], ["Симпатическая нервная система", "Отдел ВНС, мобилизующий ресурсы организма.", "симпатическ[а-яё]*"], ["Парасимпатическая нервная система", "Отдел ВНС, способствующий восстановлению ресурсов и пищеварению.", "парасимпатическ[а-яё]*"], ["Сома", "Тело; применительно к нейрону — тело клетки.", "сома|сомы"], ["Висцеральный", "Относящийся к внутренним органам.", "висцераль[а-яё]*(?![- ])|висцеральн[а-яё]*(?![-а-яё])"], ["Иннервация", "Обеспечение органов и тканей нервными связями.", "иннерв[а-яё]*"], ["Афферентный", "Проводящий информацию к ЦНС.", "афферент[а-яё]*"], ["Эфферентный", "Проводящий информацию от ЦНС.", "эфферент[а-яё]*"], ["Сенсорный", "Чувствительный.", "сенсор[а-яё]*"], ["Моторный", "Двигательный.", "мотор[а-яё]*"], ["Ганглий", "Скопление тел нейронов вне ЦНС.", "гангли[а-яё]*"], ["Ядро", "В нейроанатомии — скопление тел нейронов внутри ЦНС.", "ядро|ядра|ядер"], ["Паравертебральный", "Околопозвоночный.", "паравертебраль[а-яё]*|околопозвоноч[а-яё]*"], ["Dorsalis — задний", "Спинной, обращённый к спине. Dorsum — спина. Ramus dorsalis — задняя ветвь; radix dorsalis — задний корешок.", "dorsalis|дорсальн[а-яё]*"], ["Ventralis — передний", "Брюшной, обращённый к животу. Venter — живот. Ramus ventralis — передняя ветвь; radix ventralis — передний корешок.", "ventralis|вентральн[а-яё]*"], ["Ramus — ветвь", "Ветвь нерва. Ramus dorsalis — задняя ветвь; ramus ventralis — передняя ветвь.", "ramus|rami"], ["Radix — корешок", "Корешок нерва. Radix dorsalis — задний корешок; radix ventralis — передний корешок.", "radix|radices"], ["Дерматом", "Участок кожи, соответствующий определённому сегменту спинного мозга.", "дерматом[а-яё]*"], ["Спинальный уровень", "Уровень спинного мозга, на котором осуществляется рефлекторная реакция без обязательного участия головного мозга. Например, отдёргивание руки от горячего предмета.", "спинальн[а-яё]*"], ["Spinalis", "Спинномозговой, относящийся к спинному мозгу.", "spinalis|spinales"], ["Cornu", "Рог.", "cornu"], ["Lateralis", "Боковой.", "lateralis"], ["Тораколюмбальный", "Грудопоясничный.", "тораколюмбальн[а-яё]*"], ["Контралатеральный", "Относящийся к противоположной стороне тела; волокна переходят на другую сторону.", "контралатераль[а-яё]*|контра-"], ["Ипсилатеральный", "Относящийся к той же стороне тела; волокна идут по своей стороне.", "ипсилатераль[а-яё]*"], ["Путь Флексига", "Tractus spinocerebellaris posterior — задний спинно-мозжечковый путь; проводит бессознательную проприоцептивную чувствительность ипсилатерально к мозжечку.", "путь Флексига|пути Флексига|tractus spinocerebellaris posterior"], ["Висцеральная сенсорная зона", "Обработка чувствительных сигналов от внутренних органов.", "висцеральн[а-яё]*[ -]сенсорн[а-яё]*(?: зон[а-яё]*)?"], ["Висцеральная двигательная зона", "Регуляция деятельности внутренних органов через вегетативную нервную систему.", "висцеральн[а-яё]*[ -]двигательн[а-яё]*(?: зон[а-яё]*)?"], ["Тактильная чувствительность", "Восприятие прикосновения к коже.", "тактильн[а-яё]*"], ["Проприоцепция", "Восприятие положения и движения частей тела, состояния мышц и суставов.", "проприоцеп[а-яё]*(?: чувствительност[а-яё]*)?"], ["Путь Говерса", "Tractus spinocerebellaris anterior — передний спинно-мозжечковый путь. Проводит бессознательную проприоцептивную чувствительность к мозжечку. Большинство волокон перекрещиваются дважды.", "путь Говерса|пути Говерса|tractus spinocerebellaris anterior"], ["Бессознательная чувствительность", "Сенсорная информация, которая обрабатывается без осознанного восприятия.", "бессознательн[а-яё]*"], ["Сознательная чувствительность", "Сенсорная информация, доступная осознанному восприятию.", "сознательн[а-яё]*"], ["Кожная чувствительность", "Восприятие раздражений кожи.", "кожн[а-яё]* чувствительност[а-яё]*"], ["Мозжечок", "Отдел головного мозга, участвующий в координации движений, равновесии и регуляции мышечного тонуса.", "мозжеч[а-яё]*"], ["Проекционные нейроны", "Нейроны, аксоны которых передают информацию в другие отделы нервной системы.", "проекционн[а-яё]* нейрон[а-яё]*"], ["Пирамидный путь", "Двигательный путь от коры головного мозга, участвующий в произвольных движениях.", "пирамидн[а-яё]*"], ["Экстрапирамидный путь", "Двигательный путь вне пирамидной системы, участвующий в регуляции позы, тонуса и автоматических движений.", "экстрапирамидн[а-яё]*"], ["Ретикулярная формация", "Сеть нейронов ствола мозга, участвующая в регуляции бодрствования, мышечного тонуса и движений.", "ретикулярн[а-яё]* формаци[а-яё]*|ретикулум[а-яё]*"], ["Старт-рефлекс", "Быстрая непроизвольная реакция на внезапный сильный раздражитель.", "старт[-‑– ]рефлекс[а-яё]*"], ["Дистальный", "Расположенный дальше от туловища или места начала конечности.", "дистальн[а-яё]*"],["Каудально", "В направлении к нижнему, хвостовому концу тела или соответствующего отдела нервной системы.", "каудальн[а-яё]*"],["Гуморальный контроль", "Регуляция функций организма с помощью биологически активных веществ, которые переносятся жидкими средами организма, прежде всего кровью.", "гуморальн[а-яё]*"],["Таламус","Отдел промежуточного мозга, через который к коре передаётся идущая по большинству путей чувствительная информация. Например, сигналы о прикосновении и боли.","таламус(?:ом|ами|ах|ов|а|у|е|ы)?|thalamus"],["Преганглионарный нейрон","Первый нейрон двигательной цепи вегетативной нервной системы. Его тело лежит в ЦНС, а аксон идёт к нервному узлу.","преганглионарн[а-яё]* (?:симпатическ[а-яё]* )?(?:нейрон|волокн)[а-яё]*"],["Мотонейрон","Двигательный нейрон. Мотонейроны переднего рога спинного мозга передают команды скелетным мышцам.","мотонейрон[а-яё]*"],["Вставочный нейрон","Нейрон, который связывает другие нейроны внутри нервной системы и помогает обрабатывать сигналы.","вставочн[а-яё]* нейрон[а-яё]*|интернейрон[а-яё]*"],["Пластинки Рекседа","Десять слоёв серого вещества спинного мозга, различимых по расположению и строению нервных клеток.","пластинк[а-яё]* (?:[IVX]+ )?Рекседа"],["Перекрёст волокон","Переход аксонов через среднюю линию на противоположную сторону нервной системы.","перекр[её]ст[а-яё]*|перекрещива[а-яё]*"],["Афферентный сигнал","Сигнал, поступающий от рецепторов в центральную нервную систему.","афферентн[а-яё]* (?:сигнал|волокн)[а-яё]*"],["Периферическая нервная система","Нервы и нервные узлы, расположенные за пределами головного и спинного мозга.","периферическ[а-яё]* нервн[а-яё]* систем[а-яё]*|ПНС"],["Нервный импульс","Короткое изменение электрического напряжения на мембране, которое распространяется по нервному волокну.","нервн[а-яё]* импульс[а-яё]*|потенциал[а-яё]* действи[а-яё]*"],["Симпатическая регуляция","Управление внутренними органами через симпатический отдел вегетативной нервной системы. Например, при нагрузке он учащает сердцебиение.","симпатическ[а-яё]* регуляц[а-яё]*"]];
const dlg=document.createElement('dialog');dlg.id='glossary';document.body.append(dlg);const close=button('Закрыть',()=>dlg.close());const content=document.createElement('div');close.className='glossary-close';dlg.append(close,content);function topicTerms(){
 const keys=new Set(); const menuText=[];
 function walk(items){for(const item of items||[]){for(const k of item.concepts||[])keys.add(k);menuText.push(item.ru||'',item.note||'',item.highlightLabel||'');walk(item.children);}}
 walk(data?.menu);
 const entries=Object.values(data?.concepts||{});
 const source=[data?.title||'',...menuText,...entries.flatMap(e=>[e.description,e.cardText,e.note].filter(Boolean))].join(' ');
 const aliases=['ВНС|АНС','', '', '', '', '', '', '', '', '', '', 'гангли[а-яё]*|ganglion|(?:симпатическ[а-яё]*|спинномозгов[а-яё]*)\\s+уз[ел][а-яё]*', '', 'paravertebralis'];
 const found=terms.map((t,i)=>i).filter(i=>new RegExp('(?<![а-яёa-z])(?:'+terms[i][2]+(aliases[i]?'|'+aliases[i]:'')+')(?![а-яёa-z])','iu').test(source));
 if(found.includes(2)||found.includes(3)){if(!found.includes(0))found.unshift(0);}
 if(found.includes(terms.findIndex(t=>t[0]==='Спинальный уровень'))){const j=terms.findIndex(t=>t[0]==='Spinalis');if(!found.includes(j))found.push(j);}
 return found;
}
function glossary(index){
 content.replaceChildren();const h=document.createElement('h2');h.textContent='Словарь терминов';content.append(h);
 const relevant=topicTerms();const sorted=terms.map((_,i)=>i).sort((a,b)=>terms[a][0].localeCompare(terms[b][0],'ru'));
 function section(title,ids){const heading=document.createElement('h3');heading.textContent=title;heading.style.cssText='border-bottom:1px solid #aabccc;padding-bottom:7px;margin-top:22px';content.append(heading);if(!ids.length){const p=document.createElement('p');p.textContent='Для этой темы отдельных терминов в словаре пока нет.';content.append(p);}for(const i of ids){const t=terms[i];const a=document.createElement('h4');a.textContent=t[0];a.style.marginBottom='4px';const p=document.createElement('p');linkText(p,t[1],i);content.append(a,p);}}
 if(index!==undefined){section('Выбранный термин',[index]);}
 const currentCard = ['description','note','latin'].map(id => {
   const element = byId(id);
   return element && !element.hidden ? element.textContent : '';
 }).filter(Boolean).join(' ');
 const inCard = terms.map((term,i)=>i).filter(i=>new RegExp('(?<![а-яёa-z])(?:'+terms[i][2]+')(?![а-яёa-z])','iu').test(currentCard));
 const visible = currentCard ? inCard : relevant;
 const current = sorted.filter(i=>visible.includes(i)&&i!==index);
 if (current.length || index === undefined) section(currentCard ? 'Термины выбранной карточки' : 'Термины текущей иллюстрации',current);
 if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
}document.querySelector('.toolbar').append(button('Термины',()=>glossary()));
function linkText(el, str, skip=-1, seen=new Set()){
 const order=terms.map((_,i)=>i).filter(i=>i!==skip).reverse();
 const rx=new RegExp('(?<![а-яёa-z])(?:'+order.map(i=>'('+terms[i][2]+')').join('|')+')(?![а-яёa-z])','giu');
 const frag=document.createDocumentFragment();let last=0;
 for(const m of str.matchAll(rx)){frag.append(str.slice(last,m.index));const i=order.find(i=>new RegExp('^(?:'+terms[i][2]+')$','iu').test(m[0]));if(i===undefined||seen.has(i)){frag.append(m[0]);}else{seen.add(i);const a=document.createElement('a');a.href='#glossary';a.className='term-link';a.textContent=m[0];a.addEventListener('click',e=>{e.preventDefault();glossary(i);});frag.append(a);}last=m.index+m[0].length;}
 frag.append(str.slice(last));el.replaceChildren(frag);
}
function linkTerms(){
 for(const id of ['latin','description','note','theory-text']){
  const el=byId(id);
  if(!el||el.querySelector('.term-link,.card-line')||!el.textContent)continue;
  const str=el.textContent;
  const rows=str.split(/\r?\n/);
  const labeled=data?.id === "38_cerebellum" ? /^(Развитие|Связь|Функции|Анатомические образования|На рисунке|Функция|Что делает|Связи|Куда передаёт|Латынь и ассоциации|Ассоциация):\s*(.*)$/i : /^(На рисунке|Функция|Что делает|Связи|Куда передаёт|Латынь и ассоциации|Ассоциация):\s*(.*)$/i;
  if(id!=='description'||!rows.some(row=>labeled.test(row))){
   linkText(el,str);
   continue;
  }
  const content=document.createDocumentFragment();
  const seen=new Set();
  for(const row of rows){
   if(!row.trim())continue;
   const block=document.createElement('span');
   block.className='card-line';
   const parts=row.match(labeled);
   if(parts){
    const label=document.createElement('strong');
    label.textContent=parts[1]+': ';
    if(/^(Латынь|Ассоциация)/i.test(parts[1]))block.classList.add('card-latin-associations');
    const explanation=document.createElement('span');
    linkText(explanation,parts[2],-1,seen);
    block.append(label,explanation);
   }else{
    linkText(block,row,-1,seen);
   }
   content.append(block);
  }
  el.replaceChildren(content);
 }
}

const obs=new MutationObserver(refreshTermLinks);function refreshTermLinks(){obs.disconnect();try{linkTerms();}finally{for(const id of ['latin','description','note','theory-text']){const el=byId(id);if(el)obs.observe(el,{childList:true,characterData:true,subtree:true});}}}refreshTermLinks();
