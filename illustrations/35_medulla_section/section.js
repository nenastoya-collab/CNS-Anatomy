'use strict';
resizePanel(45);

const structureMenu = document.getElementById('topic-menu');
const columns = [
  { type:'motor', title:'Двигательные' },
  { type:'sensory', title:'Чувствительные' },
  { type:'neutral', title:'Анатомические ориентиры' }
];
const groupedControls = new Map();
for (const {type,title} of columns) {
  const group = document.createElement('section');
  group.className = 'structure-column';
  group.dataset.group = type;
  const heading = document.createElement('h3');
  heading.textContent = title;
  group.append(heading);
  groupedControls.set(type,group);
}
for (const button of [...structureMenu.querySelectorAll('button')]) {
  (groupedControls.get(button.dataset.topicType) || groupedControls.get('neutral')).append(button);
}
structureMenu.replaceChildren(...groupedControls.values());


const misleadingArrows = svg('rect', {
  x:666, y:382, width:54, height:40, fill:'#fefefe', 'pointer-events':'none'
});
map.prepend(misleadingArrows);

function showSensoryOrigins() {
  resetSelection();
  const origins = areaElements.filter(([area])=>area.id==='ng-1'||area.id==='nc-1');
  for (const [area] of origins) {
    marks.append(svg('path', {
      d:area.path, class:'shape highlight', style:'--mark:#07549d;--tint:transparent'
    }));
  }
  dimOthers();
  for (const label of annotations.querySelectorAll('[data-concept]')) {
    const isRightOrigin = (label.dataset.concept==='ng'||label.dataset.concept==='nc') &&
      /translate\((1039|1176) /.test(label.getAttribute('transform') || '');
    label.classList.toggle('annotation-selected',isRightOrigin);
    if(isRightOrigin)label.style.display='';
  }
  document.getElementById('heading').textContent = 'Тонкое и клиновидное ядра';
  const description = document.getElementById('description');
  description.textContent = 'Тонкое ядро (nucleus gracilis) принимает сигналы от нижней части тела, клиновидное (nucleus cuneatus) — от верхней. Здесь заканчиваются аксоны первых нейронов и начинаются аксоны вторых.\nЛатынь и ассоциации: gracilis — тонкий, cuneatus — клиновидный. Пучок и ядро имеют одноимённую основу.';
  description.hidden = false;
}
window.addEventListener('message', event => {
  if (window.parent === window || event.source !== window.parent ||
      new URLSearchParams(location.search).get('lesson') !== '1' ||
      event.data?.type !== 'cns:medulla-structure') return;
  const button = [...structureMenu.querySelectorAll('[data-concepts]')]
    .find(control => control.dataset.concepts === JSON.stringify([event.data.key]));
  const key = event.data.key;
  if (!button && key !== 'route-start' && key !== 'route-loop') return;
  if (modeControl.value !== 'study') {
    modeControl.value = 'study';
    modeControl.dispatchEvent(new Event('change'));
  }
  setPanel(true);
  if (key === 'route-start') {
    showSensoryOrigins();
  } else if (key === 'route-loop') {
    const [area] = areaElements.find(([area]) => area.id === 'lm-0');
    choose(area,false);
  } else {
    button.click();
  }
});
