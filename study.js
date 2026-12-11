'use strict';
(() => {
  const get = id => document.getElementById(id);
  const suffix = {
    '30':'Серое вещество спинного мозга',
    '31':'Белое вещество спинного мозга',
    '32а':'Отделы ствола мозга',
    '32б':'Полости и нервная трубка',
    '32в':'Четвёртый желудочек и ромбовидная ямка',
    '33':'Продолговатый мозг. Вентральная поверхность',
    '34':'Мозговой ствол и корешки черепных нервов',
    '35':"Поперечный разрез продолговатого мозга",
    '36':'Корково-спинномозговые пути',
    '37':'Дорсальная поверхность ствола мозга. Ромбовидная ямка'
  };
  const pages = STUDY.map(entry => ({ key:String(Number(entry.number)), title:entry.title, data:entry.data }))
    .concat(Object.entries(suffix).map(([key,title]) => ({key,title})))
    .sort((left,right) => parseInt(left.key,10)-parseInt(right.key,10));
  const requested = new URLSearchParams(location.search).get('module') || '1';
  const key = requested.replace(/^0/,'');
  const index = Math.max(0,pages.findIndex(page => page.key === key));
  const page = pages[index], number = parseInt(page.key,10), data = page.data;
  const lessonUrl = key => 'study.html?module=' + encodeURIComponent(key);
  function illustrationUrl(page) {
    if (number <= 26) return 'atlas.html?module=' + number;
    const subpages = {'32а':'32','32б':'32b','32в':'32c'};
    return 'approved/' + (subpages[page.key] || page.key) + '.html';
  }
  const picker = get('lesson-picker');
  for (const item of pages) {
    const option = document.createElement('option');
    option.value = item.key;
    option.textContent = '№ ' + item.key + ' · ' + item.title;
    picker.append(option);
  }
  picker.value = page.key;
  picker.title = page.title;
  picker.addEventListener('change', () => { location.href = lessonUrl(picker.value); });
  get('current-lesson').textContent = '№ ' + page.key;
  for (const [name,direction] of [['previous',-1],['following',1]]) {
    const control = get(name);
    const adjacent = pages[index + direction];
    if (adjacent) {
      control.href = lessonUrl(adjacent.key);
      control.title = adjacent.title;
    } else {
      control.setAttribute('aria-disabled','true');
    }
  }
  get('section-title').textContent = number <= 9 ? 'Основы строения нервной системы'
    : number <= 17 ? 'Нервные волокна, рефлексы и развитие ЦНС'
    : number <= 23 ? 'Развитие и строение головного мозга'
    : number <= 31 ? 'Спинной мозг' : 'Ствол мозга';
  get('title').textContent = page.title;
  document.title = page.title + ' · Теория ЦНС';

  function paragraph(parent,text) {
    const element = document.createElement('p');
    element.textContent = text;
    parent.append(element);
    return element;
  }
  const overview = get('overview');
  const paragraphs = THEORY_OVERVIEWS[page.key] || [data?.summary].filter(Boolean);
  const teaching = {
    '1': {
      titles:['От пластинки к желобку','Как замыкается трубка'],
      example:'Проследите на рисунке, что происходит с краями нервной пластинки: сначала они приподнимаются, затем сближаются и замыкаются.'
    },
    '2': {
      titles:['Что происходит у просвета','Что образуется снаружи'],
      example:'Начните от центральной полости и двигайтесь кнаружи. Сначала найдите вентрикулярный слой, затем мантийный и маргинальный.'
    },
    '9': {
      titles:['Три плоскости','Ось и направления'],
      example:'Выберите фронтальную плоскость на рисунке. Представьте, что она проходит параллельно лбу и отделяет переднюю часть тела от задней.'
    },
    '10': {
      titles:['Слева: миелиновое волокно','Справа: безмиелиновые волокна'],
      example:'На рисунке слева найдите один большой аксон в центре кольца миелина. Справа найдите несколько отдельных аксонов: они лежат в углублениях одной шванновской клетки. По этому признаку можно различить оба среза.'
    },
    '38': {
      titles:['Дорсальная и вентральная части','Какие структуры и пути показаны'],
      example:'Начните с трапециевидного тела — оно отделяет дорсальную часть моста от вентральной. Затем проследите слуховые структуры в дорсальной части и двигательные и межъядерные связи в вентральной.'
    }
  };
  const plan = teaching[page.key] || {};
  const glossary = CNS_LESSON_GLOSSARY.create();
  const frame = get('practice');
  window.addEventListener('message', event => {
    if (event.source !== frame.contentWindow || event.data?.type !== 'cns:frame-height') return;
    const height = Number(event.data.height);
    if (Number.isFinite(height) && height > 0) frame.style.height = Math.ceil(height) + 'px';
  });
  let figureLoaded = false;
  let pendingStructure;
  function sendStructure() {
    if (!figureLoaded || !pendingStructure) return;
    frame.contentWindow.postMessage({type:'cns:medulla-structure',key:pendingStructure}, '*');
    pendingStructure = undefined;
  }
  frame.addEventListener('load', () => {
    figureLoaded = true;
    sendStructure();
  });
  function locateStructure(key) {
    pendingStructure = key;
    get('illustration').scrollIntoView({block:'start'});
    sendStructure();
  }
  if (page.key === '35') {
    const back = document.createElement('a');
    back.href = '#overview';
    back.className = 'back-to-overview';
    back.textContent = 'К теории';
    document.querySelector('.theory-navigation .jump').before(back);
  }

  function theoryBlock(title,text,example=false) {
    const block = document.createElement('section');
    block.className = 'theory-block' + (example ? ' theory-example' : '');
    const heading = document.createElement('h2');
    heading.textContent = title;
    block.append(heading);
    const p = document.createElement('p');
    glossary.fill(p,text);
    block.append(p);
    overview.append(block);
  }
  function addMedullaRoute() {
    const diagram = document.createElement('section');
    diagram.className = 'theory-block route-overview';
    const title = document.createElement('h2');
    title.textContent = 'Путь чувствительного сигнала';
    const list = document.createElement('ol');
    list.className = 'route-diagram';
    const stages = [
      ['Спинномозговой узел','Ganglion spinale','Утолщение заднего корешка вне спинного мозга. Внутри узла лежит тело первого чувствительного нейрона.',null],
      ['Задние пучки спинного мозга',null,'Аксон первого нейрона поднимается по своей стороне. От левой стопы — по левому тонкому пучку (fasciculus gracilis), от левой кисти — по левому клиновидному пучку (fasciculus cuneatus).',null],
      ['Тонкое и клиновидное ядра','Nucleus gracilis et nucleus cuneatus','Тонкий пучок приходит в тонкое ядро, клиновидный — в клиновидное. Здесь первый нейрон передаёт сигнал второму, тело которого лежит в ядре.', 'route-start'],
      ['Внутренние дугообразные волокна','Fibrae arcuatae internae','Из тонкого и клиновидного ядер к средней линии идут аксоны вторых нейронов.','iai'],
      ['Чувствительный перекрёст','Decussatio lemniscorum medialium','Аксоны вторых нейронов переходят через среднюю линию на другую сторону.','cross'],
      ['Медиальная петля','Lemniscus medialis','После перекрёста эти аксоны собираются в пучок. Например, из левого тонкого ядра они идут в правую медиальную петлю.','route-loop']
    ];
    for (const [name,latin,caption,key] of stages) {
      const node = document.createElement('li');
      if (key) {
        node.classList.add('route-on-section');
        const link = document.createElement('button');
        link.type = 'button';
        link.className = 'term-link';
        link.dataset.structure = key;
        link.textContent = name;
        link.title = 'Выделить на рисунке';
        link.addEventListener('click', () => locateStructure(key));
        node.append(link);
      } else {
        const label = document.createElement('strong');
        label.textContent = name;
        node.append(label);
      }
      if (latin) {
        const label = document.createElement('i');
        label.textContent = latin;
        node.append(label);
      }
      const description = document.createElement('small');
      description.textContent = caption;
      node.append(description);
      list.append(node);
    }
    const legend = document.createElement('p');
    legend.className = 'route-legend';
    legend.textContent = 'Путь на схеме идёт слева направо и сверху вниз. Подчёркнутые названия выделяют структуру на срезе.';
    diagram.append(title,list,legend);
    overview.append(diagram);
  }
  if (page.key === '35') addMedullaRoute();
  for (const [index,text] of paragraphs.entries()) {
    theoryBlock(plan.titles?.[index] || (index === 0 ? 'Главное' : 'Как это связано'),text);
  }
  if (plan.example) theoryBlock('Что найти на рисунке',plan.example,true);

  const illustration = illustrationUrl(page);
  frame.src = illustration + (illustration.includes('?') ? '&' : '?') + 'lesson=1';
  frame.title = 'Иллюстрация № ' + page.key + ' · ' + page.title;

  const quiz = get('quiz');
  for (const question of data?.quiz || []) {
    const item = document.createElement('section');
    paragraph(item,question.q);
    const feedback = paragraph(item,'');
    feedback.setAttribute('role','status');
    for (const [label,correct] of question.answers) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => {
        for (const option of item.querySelectorAll('button')) option.className = '';
        button.className = correct ? 'good' : 'bad';
        feedback.textContent = correct ? question.why || 'Верно.' : 'Попробуйте ещё раз.';
      });
      item.insertBefore(button,feedback);
    }
    quiz.append(item);
  }
  get('self-check').hidden = !quiz.children.length;
  const related = get('related-lessons');
  for (const link of data?.links || []) {
    const target = link.href.match(/^#m(\d+)/);
    const element = document.createElement('a');
    element.href = target ? lessonUrl(target[1]) : link.href;
    element.textContent = link.text;
    related.append(element);
  }
  related.hidden = !related.children.length;
})();
