'use strict';
(() => {
  if (window.parent !== window) {
    if (new URLSearchParams(location.search).get('lesson') === '1') {
      document.documentElement.classList.add('lesson-in-theory');
    } else {
      document.documentElement.classList.add('lesson-embedded');
    }
  }

  const standalonePanel = document.querySelector('[data-standalone-panel]');
  if (standalonePanel) {
    const toggle = standalonePanel.querySelector('#panel-toggle');
    const content = document.getElementById(toggle.getAttribute('aria-controls'));
    content.hidden = false;
    toggle.hidden = true;
    toggle.setAttribute('aria-expanded', 'true');
  }

  const toolbar = document.querySelector('.toolbar');
  if (!toolbar) return;

  // Older standalone pages have the same answer fields without a card wrapper.
  if (!document.getElementById('structure-card')) {
    const heading = document.getElementById('name') || document.getElementById('infoHeading');
    const fields = [heading, document.getElementById('latin'), document.getElementById('desc')].filter(Boolean);
    if (heading) {
      const card = document.createElement('section');
      card.id = 'structure-card';
      heading.before(card);
      card.append(...fields);
    }
  }

  if (!document.getElementById('glossary')) {
    const references = [["Таламус","Отдел промежуточного мозга, через который к коре передаётся идущая по большинству путей чувствительная информация. Например, сигналы о прикосновении и боли.","таламус(?:ом|ами|ах|ов|а|у|е|ы)?|thalamus"],["Преганглионарный нейрон","Первый нейрон двигательной цепи вегетативной нервной системы. Его тело лежит в ЦНС, а аксон идёт к нервному узлу.","преганглионарн[а-яё]* (?:симпатическ[а-яё]* )?(?:нейрон|волокн)[а-яё]*"],["Мотонейрон","Двигательный нейрон. Мотонейроны переднего рога спинного мозга передают команды скелетным мышцам.","мотонейрон[а-яё]*"],["Вставочный нейрон","Нейрон, который связывает другие нейроны внутри нервной системы и помогает обрабатывать сигналы.","вставочн[а-яё]* нейрон[а-яё]*|интернейрон[а-яё]*"],["Пластинки Рекседа","Десять слоёв серого вещества спинного мозга, различимых по расположению и строению нервных клеток.","пластинк[а-яё]* (?:[IVX]+ )?Рекседа"],["Перекрёст волокон","Переход аксонов через среднюю линию на противоположную сторону нервной системы.","перекр[её]ст[а-яё]*|перекрещива[а-яё]*"],["Афферентный сигнал","Сигнал, поступающий от рецепторов в центральную нервную систему.","афферентн[а-яё]* (?:сигнал|волокн)[а-яё]*"],["Периферическая нервная система","Нервы и нервные узлы, расположенные за пределами головного и спинного мозга.","периферическ[а-яё]* нервн[а-яё]* систем[а-яё]*|ПНС"],["Нервный импульс","Короткое изменение электрического напряжения на мембране, которое распространяется по нервному волокну.","нервн[а-яё]* импульс[а-яё]*|потенциал[а-яё]* действи[а-яё]*"]];
    const catalog = document.querySelector('#catalog');
    const entries = catalog
      ? JSON.parse(catalog.textContent).flatMap(item => Object.values(item.data.concepts || {}))
      : typeof data !== 'undefined' && Array.isArray(data) ? data.map(item => ({description:item[3]})) : [];
    const glossary = document.createElement('dialog');
    glossary.id = 'glossary';
    glossary.setAttribute('aria-labelledby','glossary-title');
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'glossary-close';
    close.textContent = 'Закрыть';
    close.addEventListener('click', () => glossary.close());
    const title = document.createElement('h2');
    title.id = 'glossary-title';
    title.textContent = 'Словарь терминов';
    const definitions = document.createElement('div');
    glossary.append(close,title,definitions);
    document.body.append(glossary);
    const referencePattern = pattern => new RegExp('(?<![а-яёa-z])(?:' + pattern + ')(?![а-яёa-z])','iu');
    function showReference(selected) {
      definitions.replaceChildren();
      const card = document.querySelector('#desc:not([hidden]),#description:not([hidden])')?.textContent.trim();
      const source = card || entries.map(x => x.cardText || x.description || '').join(' ');
      const relevant = references.filter(([, , pattern]) => referencePattern(pattern).test(source));
      if (selected) relevant.splice(0,relevant.length,selected,...relevant.filter(term => term!==selected));
      if (!relevant.length) definitions.textContent = 'Новых терминов для этой карточки пока нет.';
      for (const [term,meaning] of relevant) {
        const heading = document.createElement('h3');
        heading.textContent = term;
        const description = document.createElement('p');
        description.textContent = meaning;
        definitions.append(heading,description);
      }
      if (!glossary.open) glossary.showModal();
      glossary.scrollTop = 0;
    }
    const open = document.createElement('button');
    open.type = 'button';
    open.textContent = 'Термины';
    open.addEventListener('click', () => showReference());
    toolbar.append(open);
    const field = document.querySelector('#desc,#description');
    if (field) {
      const rx = new RegExp('(?<![а-яёa-z])(?:' + references.map(term=>'('+term[2]+')').join('|') + ')(?![а-яёa-z])','giu');
      function withTerms(raw) {
        const fragment = document.createDocumentFragment();
        let end = 0;
        for (const match of raw.matchAll(rx)) {
          fragment.append(raw.slice(end,match.index));
          const link = document.createElement('a');
          link.href = '#glossary';
          link.className = 'term-link';
          link.textContent = match[0];
          const reference = references[match.slice(1).findIndex(Boolean)];
          link.addEventListener('click',event => {event.preventDefault();showReference(reference);});
          fragment.append(link);
          end = match.index + match[0].length;
        }
        fragment.append(raw.slice(end));
        return fragment;
      }
      const observe = () => observer.observe(field,{childList:true,characterData:true,subtree:true});
      const observer = new MutationObserver(() => {
        const raw = field.textContent;
        if (!raw || field.querySelector('.term-link,.card-line')) return;
        const rows = raw.split(/\r?\n/);
        const labeled = /^(Латынь и ассоциации|Ассоциация):\s*(.*)$/i;
        if (!rows.some(row=>labeled.test(row)) && !references.some(([, , pattern])=>referencePattern(pattern).test(raw))) return;
        const fragment = document.createDocumentFragment();
        for (const row of rows) {
          if (!row.trim()) continue;
          const parts = row.match(labeled);
          const line = document.createElement('span');
          line.className = 'card-line';
          if (parts) {
            line.classList.add('card-latin-associations');
            const label = document.createElement('strong');
            label.textContent = parts[1] + ': ';
            line.append(label,withTerms(parts[2]));
          } else {
            line.append(withTerms(row));
          }
          fragment.append(line);
        }
        observer.disconnect();
        field.replaceChildren(fragment);
        observe();
      });
      observe();
    }

  }

  const assessment = document.getElementById('assessment');
  const status = document.getElementById('status');
  const reset = document.getElementById('reset');
  const mode = document.getElementById('mode');
  if (assessment && status && reset && mode) {
    const originalStatusPosition = document.createComment('study feedback');
    status.before(originalStatusPosition);
    const main = toolbar.closest('main');
    const updateMode = () => {
      const testing = mode.value === 'test';
      main.classList.toggle('lesson-testing', testing);
      reset.disabled = testing;
      if (testing) assessment.append(status);
      else originalStatusPosition.after(status);
    };
    mode.addEventListener('change', updateMode);
    new MutationObserver(updateMode).observe(assessment, {attributes:true, attributeFilter:['hidden']});
    updateMode();
  }

  const fixed = Number(document.querySelector('[data-lesson-number]')?.dataset.lessonNumber);
  if (!fixed && !document.getElementById('module-select')) return;
  const heading = document.querySelector('main h1');
  const links = document.createElement('nav');
  links.className = 'lesson-adjacent';
  links.setAttribute('aria-label', 'Соседние иллюстрации');
  toolbar.prepend(links);
  const prefix = fixed ? '../' : '';
  const pages = [
    {"key":"1","title":"Развитие нервной ткани","href":"atlas.html?module=1"},
    {"key":"2","title":"Строение нервной трубки","href":"atlas.html?module=2"},
    {"key":"3","title":"Строение нейрона","href":"atlas.html?module=3"},
    {"key":"4","title":"Классификация нейронов по количеству отростков","href":"atlas.html?module=4"},
    {"key":"5","title":"Классификация нейронов по форме тела","href":"atlas.html?module=5"},
    {"key":"6","title":"Нейроглия ЦНС","href":"atlas.html?module=6"},
    {"key":"7","title":"Нейроглия и нервная ткань","href":"atlas.html?module=7"},
    {"key":"8","title":"Нейроглия ПНС","href":"atlas.html?module=8"},
    {"key":"9","title":"Оси и плоскости","href":"atlas.html?module=9"},
    {"key":"10","title":"Миелиновые и безмиелиновые нервные волокна","href":"atlas.html?module=10"},
    {"key":"11","title":"Проведение нервного импульса по нервным волокнам","href":"atlas.html?module=11"},
    {"key":"12","title":"Рефлекторная дуга спинного мозга","href":"atlas.html?module=12"},
    {"key":"13","title":"Виды рефлекторных дуг","href":"atlas.html?module=13"},
    {"key":"14","title":"Уровни замыкания рефлекторных дуг","href":"atlas.html?module=14"},
    {"key":"15","title":"Формирование нервного гребня","href":"atlas.html?module=15"},
    {"key":"16","title":"Развитие спинного мозга","href":"atlas.html?module=16"},
    {"key":"17","title":"Функциональные зоны спинного мозга и спинномозговой нерв","href":"atlas.html?module=17"},
    {"key":"18","title":"Стадия трёх мозговых пузырей","href":"atlas.html?module=18"},
    {"key":"19","title":"Стадия пяти мозговых пузырей","href":"atlas.html?module=19"},
    {"key":"20","title":"Производные мозговых пузырей","href":"atlas.html?module=20"},
    {"key":"21","title":"Общий план строения головного мозга","href":"atlas.html?module=21"},
    {"key":"22","title":"Желудочковая система головного мозга","href":"atlas.html?module=22"},
    {"key":"23","title":"Черепно-мозговые нервы","href":"atlas.html?module=23"},
    {"key":"24","title":"Спинной мозг","href":"atlas.html?module=24"},
    {"key":"25","title":"Оболочки спинного мозга","href":"atlas.html?module=25"},
    {"key":"26","title":"Строение сегмента спинного мозга","href":"atlas.html?module=26"},
    {"key":"27","title":"Симпатические стволы","href":"approved/27.html"},
    {"key":"28","title":"Функции спинного мозга. Дерматомы","href":"approved/28.html"},
    {"key":"29","title":"Поперечный срез спинного мозга","href":"approved/29.html"},
    {"key":"30","title":"Ядра серого вещества спинного мозга","href":"approved/30.html"},
    {"key":"31","title":"Белое вещество спинного мозга. Проводящие пути","href":"approved/31.html"},
    {"key":"32а","title":"Отделы ствола мозга","href":"approved/32.html"},
    {"key":"32б","title":"Полости и нервная трубка","href":"approved/32b.html"},
    {"key":"32в","title":"Четвёртый желудочек и ромбовидная ямка","href":"approved/32c.html"},
    {"key":"33","title":"Продолговатый мозг (Medulla oblongata). Вентральная поверхность","href":"approved/33.html"},
    {"key":"34","title":"Мозговой ствол и корешки черепных нервов. Вентральная поверхность","href":"approved/34.html"},
    {"key":"35","title":"Поперечный разрез продолговатого мозга","href":"approved/35.html"},
    {"key":"36","title":"Корково-спинномозговые пути","href":"approved/36.html"}
  ];
  toolbar.classList.add('lesson-toolbar');
  const home = toolbar.querySelector('a[href*="index.html"]') || document.createElement('a');
  home.classList.add('lesson-home');
  home.href = prefix + 'index.html#illustrations';
  home.textContent = 'Главная';
  toolbar.prepend(home);

  const select = document.createElement('select');
  select.className = 'lesson-picker';
  select.setAttribute('aria-label', 'Выбрать иллюстрацию');
  select.title = 'Выбрать иллюстрацию';
  for (const page of pages) {
    const option = document.createElement('option');
    option.value = page.key;
    option.textContent = '№ ' + page.key + ' · ' + page.title;
    select.append(option);
  }
  const current = document.createElement('span');
  current.className = 'lesson-picker-current';
  current.setAttribute('aria-hidden', 'true');
  const picker = document.createElement('span');
  picker.className = 'lesson-picker-wrap';
  picker.append(current, select);
  toolbar.insertBefore(picker, links.nextSibling);
  select.addEventListener('change', () => {
    const page = pages.find(item => item.key === select.value);
    if (page) location.href = prefix + page.href;
  });

  const settings = document.createElement('div');
  settings.className = 'lesson-toolbar-extra';
  settings.id = 'lesson-toolbar-extra';
  const toolbarMode = toolbar.querySelector('#mode');
  const modeItem = toolbarMode?.closest('label') || toolbarMode;
  for (const control of [...toolbar.children]) {
    if (![home, links, picker, modeItem].includes(control) && control.id !== 'module-picker') {
      settings.append(control);
    }
  }
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'lesson-toolbar-toggle';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', settings.id);
  toggle.textContent = 'Настройки';
  const setSettings = open => toggle.setAttribute('aria-expanded', String(open));
  toggle.addEventListener('click', () => setSettings(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', event => {
    if (!toolbar.contains(event.target)) setSettings(false);
  });
  toolbar.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setSettings(false);
      toggle.focus();
    }
  });
  toolbar.append(toggle,settings);

  const lookup = { '32.html':'32а', '32b.html':'32б', '32c.html':'32в' };
  function updateNavigation() {
    const number = fixed || Number(heading.textContent.match(/^\s*(\d+)/)?.[1]);
    const file = location.pathname.split('/').pop();
    const key = number === 32 ? lookup[file] : String(number);
    const pageIndex = pages.findIndex(page => page.key === key);
    links.replaceChildren();
    if (pageIndex === -1) return;
    select.value = key;
    current.textContent = '№ ' + key;
    select.title = pages[pageIndex].title;
    for (const [offset, label] of [[-1,'←'],[1,'→']]) {
      const page = pages[pageIndex + offset];
      if (!page) continue;
      const link = document.createElement('a');
      link.href = prefix + page.href;
      link.dataset.arrow = label;
      link.textContent = offset < 0 ? label + ' № ' + page.key : '№ ' + page.key + ' ' + label;
      link.setAttribute('aria-label', (offset < 0 ? 'Предыдущая' : 'Следующая') + ' иллюстрация, номер ' + page.key);
      links.append(link);
    }
  }
  updateNavigation();
  if (!fixed) new MutationObserver(updateNavigation).observe(heading, {childList:true, characterData:true, subtree:true});
})();

;(() => {
 const menu=document.querySelector('#topic-menu,#menu'); if(!menu)return;
 let pending=false, lastWidth=-1;
 function measure(){pending=false;if(!menu.getClientRects().length)return;
 const rows=[...menu.querySelectorAll('button,h3')].filter(e=>e.getClientRects().length);if(!rows.length)return;
 for(const e of rows){e.style.setProperty('height','auto','important');e.style.setProperty('min-height','26px','important');e.style.setProperty('max-height','none','important');}
 const h=Math.max(26,...rows.map(e=>Math.ceil(Math.max(e.getBoundingClientRect().height,e.scrollHeight+2))));
 for(const e of rows){e.style.setProperty('height',h+'px','important');e.style.setProperty('min-height',h+'px','important');e.style.setProperty('max-height',h+'px','important');}
 }
 function schedule(){if(!pending){pending=true;requestAnimationFrame(measure);}}
 new ResizeObserver(()=>{const w=menu.getBoundingClientRect().width;if(w!==lastWidth){lastWidth=w;schedule();}}).observe(menu);
 new MutationObserver(schedule).observe(menu,{childList:true,subtree:true,characterData:true});
 window.addEventListener('resize',schedule);document.fonts?.ready.then(schedule);schedule();
})();

;(() => {
 const menu=document.querySelector('#topic-menu,#menu'); if(!menu)return;
 let pending=false, lastWidth=-1;
 function measure(){pending=false;if(!menu.getClientRects().length)return;
 const rows=[...menu.querySelectorAll('button,h3')].filter(e=>e.getClientRects().length);if(!rows.length)return;
 for(const e of rows){e.style.setProperty('height','auto','important');e.style.setProperty('min-height','26px','important');e.style.setProperty('max-height','none','important');}
 const h=Math.max(26,...rows.map(e=>Math.ceil(Math.max(e.getBoundingClientRect().height,e.scrollHeight+2))));
 for(const e of rows){e.style.setProperty('height',h+'px','important');e.style.setProperty('min-height',h+'px','important');e.style.setProperty('max-height',h+'px','important');}
 }
 function schedule(){if(!pending){pending=true;requestAnimationFrame(measure);}}
 new ResizeObserver(()=>{const w=menu.getBoundingClientRect().width;if(w!==lastWidth){lastWidth=w;schedule();}}).observe(menu);
 new MutationObserver(schedule).observe(menu,{childList:true,subtree:true,characterData:true});
 window.addEventListener('resize',schedule);document.fonts?.ready.then(schedule);schedule();
})();
