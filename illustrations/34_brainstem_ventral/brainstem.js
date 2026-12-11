'use strict';
resizePanel(40);
const nerveTypes={"iii":"motor","iv":"motor","v":"mixed","v_motor":"motor","v_sensory":"sensory","vii":"mixed","viii":"sensory","gloss":"mixed","vagus":"mixed","access":"motor","hypo":"motor"};
for (const [index, control] of [...document.querySelectorAll("#topic-menu button")].entries()) {
  const type = nerveTypes[data.menu[index].concepts[0]];
  if (type) control.dataset.topicType = type;
}
