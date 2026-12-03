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
const marks = byId('marks'), modeControl = byId('mode'), contours = byId('contours');
let data, concepts, groups, questionTargets;
const areaElements = [], neuronElements = [];
let mode = 'study', selection = null, revealed = false, all = false;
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
  hot.append(svg('path', {d:area.path, class:type ? 'outer' : 'shape'}));
  hot.append(svg('path', {d:area.path, class:'hit', 'stroke-width':area.hitStroke || 0}));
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
function mount(entry) {
  data = entry.data;
  concepts = data.concepts;
  groups = data.groups || data.neurons || [];
  questionTargets = new Set(data.areas.flatMap(areaConcepts));
  areaElements.length = neuronElements.length = 0;
  byId('anatomy').replaceChildren();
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
  if (!positionButtons && groups.length) stage.append(controls);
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
    (positionButtons ? stage : controls).append(control);
    neuronElements.push([area, hot, control]);
  });

  mode = modeControl.value = 'study';
  modeControl.querySelector('[value="test"]').disabled = !data.questions?.length;
  contours.checked = true;
  queue = errors = [];
  cursor = correct = 0;
  answered = false;
  setZoom(1);
  resetSelection();
  viewport.scrollTo(0,0);
}

function updateControls() {
  const question = currentQuestion();
  const typeQuestion = mode === 'test' && groupIsAccepted(question) && !areaIsAccepted(question);
  map.classList.toggle('contours', mode === 'study' && contours.checked);
  map.classList.toggle('type-question', typeQuestion);
  byId('anatomy').style.pointerEvents = typeQuestion ? 'none' : '';
  byId('anatomy').setAttribute('aria-hidden', String(typeQuestion));
  contours.disabled = mode !== 'study';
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

function renderSelection() {
  marks.replaceChildren();
  const actions = byId('actions'), related = byId('related'), analog = byId('analog');
  const latin = byId('latin'), description = byId('description'), note = byId('note');
  actions.hidden = !selection;
  related.replaceChildren();
  latin.hidden = description.hidden = note.hidden = true;
  analog.hidden = byId('reveal').hidden = true;
  if (!selection) {
    byId('heading').textContent = mode === 'test' ? (currentQuestion() ? 'Выберите ответ на рисунке' : 'Тест завершён') : 'Выберите область рисунка';
    return;
  }
  const {area,key,type,result} = selection;
  for (const item of all ? areaElements.map(([item]) => item).filter(item => areaConcepts(item).includes(key)) : [area]) {
    const path = item.relatedPaths?.[key] || item.path;
    marks.append(svg('path', {d:path, class:'shape highlight' + (result ? ' ' + result : '')}));
  }
  if (!revealed) {
    byId('heading').textContent = 'Область выбрана';
    byId('reveal').hidden = false;
    return;
  }
  const entry = key === area.concept ? {...concepts[key], ...area.label} : concepts[key];
  byId('heading').textContent = entry.ru;
  latin.textContent = entry.la;
  description.textContent = entry.description;
  latin.hidden = description.hidden = false;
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
      all = false;
      renderSelection();
      [...related.children].find(el => el.getAttribute('aria-pressed') === 'true')?.focus({preventScroll:true});
    });
    tab.setAttribute('aria-pressed', String(alternative === key));
    related.append(tab);
  }
  analog.hidden = type || !areaElements.some(([item]) => item !== area && areaConcepts(item).includes(key));
  analog.setAttribute('aria-pressed', String(all));
  analog.textContent = all ? 'Показать только выбранную область' : 'Найти все аналогичные структуры';
}

function choose(area, type) {
  const question = currentQuestion();
  if (mode === 'test' && (!question || answered || (type ? !groupIsAccepted(question) : !areaIsAccepted(question)))) return;
  if (mobileLayout.matches) setPanel(true);
  byId('panel-content').scrollTop = 0;
  all = false;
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
  selection = null;
  all = revealed = false;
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
  contours.checked = mode === 'study';
  if (mode === 'test') { setPanel(true); startTest(data.questions); }
  else resetSelection();
});
contours.addEventListener('change', updateControls);
byId('reset').addEventListener('click', resetSelection);
byId('reveal').addEventListener('click', () => { revealed = true; renderSelection(); byId('heading').setAttribute('tabindex','-1'); byId('heading').focus({preventScroll:true}); });
byId('analog').addEventListener('click', () => { all = !all; renderSelection(); });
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
if (catalog.length) mount(catalog[0]);
else byId('heading').textContent = 'Список иллюстраций пуст. Обновите index.html командой сборки.';



