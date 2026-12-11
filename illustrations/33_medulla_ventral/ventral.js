'use strict';
resizePanel(40);
const medullaView = document.getElementById('medulla-view');
document.getElementById('module-picker').hidden = true;
medullaView.addEventListener('click', () => {
  const showFull = medullaView.getAttribute('aria-pressed') !== 'true';
  medullaView.setAttribute('aria-pressed', String(showFull));
  medullaView.textContent = showFull ? 'Крупный план продолговатого мозга' : 'Весь ствол и номера нервов';

  picker.value = showFull ? '0' : '1';
  mount(catalog[picker.value]);
});
const medullaNerveTypes = {
  iii:'motor', iv:'motor', v:'mixed', vii:'mixed', viii:'sensory',
  gloss:'mixed', vagus:'mixed', access:'motor', hypo:'motor'
};
function colorMedullaMenu() {
  const controls = document.querySelectorAll('#topic-menu button');
  data.menu.forEach((item, index) => {
    const type = medullaNerveTypes[item.concepts[0]];
    if (type) controls[index].dataset.topicType = type;
  });
}
colorMedullaMenu();
medullaView.addEventListener('click', colorMedullaMenu);
