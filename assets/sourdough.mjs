import {checkRecipe, planDough} from './sourdough-math.mjs';

const root = document.querySelector('.sd');
const byId = key => root.querySelector('#sd-' + key);
const zh = document.documentElement.lang.startsWith('zh');
const t = (en, cn) => zh ? cn : en;
const weight = v => Number(v.toFixed(1)) + t(' g', ' 克');
const percent = v => Number(v.toFixed(2)) + '%';
const groups = Array.from(root.querySelectorAll('[data-sd-fields]'));
const modes = Array.from(root.querySelectorAll('[data-sd-mode]'));
let current = groups[0];
let slip = '';

function fillBar(id, added, fromStarter, max) {
  const bar = byId(id);
  bar.style.width = 100 * (added + fromStarter) / max + '%';
  bar.style.setProperty('--plain', (added + fromStarter > 0 ? 100 * added / (added + fromStarter) : 0) + '%');
}

function adjustment(result) {
  if (result.addWater >= 0.05 || result.addFlour >= 0.05) {
    const amount = weight(result.addWater + result.addFlour);
    const item = result.addWater > 0 ? t('water','水') : t('flour','面粉');
    const target = percent(result.target);
    return t('Add '+amount+' '+item+' to reach '+target+'.','再加 '+amount+item+'，含水率达到 '+target+'。');
  }
  return t('Already at target within 0.1 g.','按 0.1 克精度，无需调整。');
}

function display(result, plan) {
  byId('hydration').textContent = percent(result.hydration);
  byId('mass').textContent = weight(result.mass);
  byId('heading').textContent = plan ?
    t('Weigh for the batch','整批称量单') : t('Current recipe weights','原配方称量单');
  byId('tip').textContent = plan ?
    t('Divide into '+result.count+' × '+weight(result.each)+' before baking.',
      '烤前分成 '+result.count+' 份，每份 '+weight(result.each)+'。') : adjustment(result);
  for (const key of ['flour','water','starter','salt']) byId(key).textContent = weight(result[key]);
  byId('tf').textContent = weight(result.totalFlour);
  byId('tw').textContent = weight(result.totalWater);
  const max = Math.max(result.totalFlour, result.totalWater);
  fillBar('f-bar', result.flour, result.starterFlour, max);
  fillBar('w-bar', result.water, result.starterWater, max);
  const pf = percent(result.prefermented), salt = percent(result.saltPct);
  const sf = weight(result.starterFlour), sw = weight(result.starterWater);
  byId('breakdown').textContent = t(
    'Stripes show '+sf+' flour and '+sw+' water in the '+percent(result.starterHydration)+' starter. Prefermented flour '+pf+' · Salt '+salt+'.',
    '斜纹为含水率 '+percent(result.starterHydration)+' 的酵种中的 '+sf+'面粉和 '+sw+'水。预发酵面粉占比 '+pf+'，盐占总粉 '+salt+'。');
  slip = [
    t('Sourdough','酸面包')+' · '+weight(result.mass)+' · '+t('Hydration ','含水率 ')+percent(result.hydration),
    byId('heading').textContent,
    ...Array.from(root.querySelectorAll('.sd-weigh div'), row => row.firstElementChild.textContent+' '+row.lastElementChild.textContent),
    t('Starter hydration ','酵种含水率 ')+percent(result.starterHydration),
    byId('tip').textContent
  ].join('\n');
}

function update() {
  const plan = current.dataset.sdFields === 'plan';
  const inputs = Array.from(current.querySelectorAll('input'));
  for (const input of inputs) input.removeAttribute('aria-invalid');
  byId('status').textContent = '';
  byId('error').textContent = '';
  slip = '';
  try {
    const data = Object.fromEntries(inputs.map(field => [field.name,field.valueAsNumber]));
    display(plan ? planDough(data) : checkRecipe(data), plan);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    const excess = error.message === 'excessStarter';
    const field = inputs.find(input => input.name === (excess ? 'starter' : error.message));
    field.setAttribute('aria-invalid','true');
    const label = field.closest('label').firstElementChild.textContent;
    const range = field.min + '–' + field.max;
    byId('error').textContent = excess ?
      t('The starter supplies too much flour or water for this target. Reduce its weight or increase batch size.',
        '酵种里的面粉或水超过目标总量。请减少酵种，或增加整批重量。') :
      label+' · '+range+(field.name==='count' ? t(' (whole loaves)','（整数）') : '');
  }
  byId('empty').hidden = !!slip;
  byId('output').hidden = !slip;
}

for (const button of modes) {
  button.onclick = () => {
    for (const item of modes) item.setAttribute('aria-pressed', String(item === button));
    for (const group of groups) {
      group.hidden = group.dataset.sdFields !== button.dataset.sdMode;
      if (!group.hidden) current = group;
    }
    update();
  };
}
byId('reset').onclick = () => {
  for (const input of current.querySelectorAll('input')) input.value = input.defaultValue;
  update();
};
byId('copy').onclick = async () => {
  if (!slip) return;
  try {
    await navigator.clipboard.writeText(slip);
    byId('status').textContent = t('Weights copied.','已复制称量单。');
  } catch {
    byId('status').textContent = t('Clipboard unavailable. Select the weights or print the list.','剪贴板不可用，请手动复制或打印。');
  }
};
byId('print').onclick = () => { if (slip) window.print(); };
root.addEventListener('input', update);
update();
