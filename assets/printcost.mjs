import {calculate} from './printcost-math.mjs';

const get=id=>document.getElementById('pc-'+id);
const form=get('form'),fields=form.elements;
const t=(en,zh)=>document.documentElement.lang.startsWith('zh')?zh:en;
let baseline, summary='';
const amount=n=>n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const precision=n=>Number(n.toFixed(3));
const buttons=[get('copy'),get('print'),get('pin')];
const lines=[...get('breakdown').children];
const palette=['#56dfc8','#efae67','#84b5ff','#e3d1ff','#f7f6d7'];

// Schematic of the final plate. Real part geometry is not inferred from the slicer totals.
function draw(r){
  const capacity=Math.min(r.capacity,36);
  const used=r.last?Math.max(1,Math.round(capacity*r.last/r.capacity)):capacity;
  const n=Math.ceil(Math.sqrt(capacity)),m=Math.ceil(capacity/n);
  let svg='<path d="M6 74 100 22 194 74v8L100 136 6 82Z" fill="#112e40" stroke="#5d8592"/><path d="M6 74 100 21 194 74 100 127Z" fill="#234b5b" stroke="#76a5ab"/>';
  for(let i=1;i<10;i++){
    const u=9.4*i,v=5.3*i;
    svg+='<path d="M'+(6+u)+' '+(74-v)+'l94 53M'+(6+u)+' '+(74+v)+'l94 -53" stroke="#4d7480" stroke-width=".6"/>';
  }
  const s=84/n,w=.74*s,h=w*.56,z=Math.min(19,1.2*w);
  for(let d=0;d<m+n-1;d++){
    for(let i=0;i<capacity;i++){
      const a=i%n,b=Math.floor(i/n);
      if(a+b!==d)continue;
      const x=100+((a-(n-1)/2)-(b-(m-1)/2))*s;
      const y=74+(d-(m+n-2)/2)*s*.56;
      const top=(offset)=>'M'+x+' '+(y-h-offset)+'l'+w+' '+h+' '+(-w)+' '+h+' '+(-w)+' '+(-h)+'Z';
      if(i>=used){svg+='<path d="'+top(0)+'" fill="none" stroke="#80a7b4" stroke-dasharray="3 2"/>';continue;}
      const set=r.last?['#ffbd74','#c36133','#ed8b42']:['#8ef0dd','#228880','#37b8a1'];
      svg+='<path d="M'+(x-w)+' '+y+'l'+w+' '+h+'v-'+z+'l-'+w+' -'+h+'Z" fill="'+set[1]+'"/>';
      svg+='<path d="M'+x+' '+(y+h)+'l'+w+' -'+h+'v-'+z+'l-'+w+' '+h+'Z" fill="'+set[2]+'"/>';
      svg+='<path d="'+top(z)+'" fill="'+set[0]+'"/>';
    }
  }
  get('plate').innerHTML=svg;
}
function describe(job,r,currency){
  const rows=[
    t('FDM batch estimate','FDM 批量成本估算')+' · '+currency,
    t('Quantity','成品数量')+' × '+r.qty+'   |   '+get('runs').textContent,
    t('Full plate','满盘')+' × '+r.capacity+'   '+r.fullG+' g · '+r.fullM+' min',
    r.last?t('Partial plate','尾盘')+' × '+r.last+'   '+precision(r.lastG)+' g · '+precision(r.lastM)+' min  '+(r.custom?t('(sliced)','（独立切片）'):t('(scaled)','（等比估算）')):'',
    t('Failure rate','失败率')+' '+job.failure+'%  ·  '+t('Expected plate attempts','预计尝试')+' '+amount(r.attempts),
    t('Filament','耗材')+' '+amount(r.grams)+' g · '+amount(r.hours)+' h · '+amount(r.kwh)+' kWh',
    '',
    ...lines.map(row=>row.children[0].textContent+'   '+row.children[1].textContent),
    t('Total','合计')+'   '+currency+' '+amount(r.total)+'  ·  '+get('part').textContent,
    get('retries').textContent,
    '',
    t('Inputs','输入参数'),
    job.kg+'/kg · '+job.watts+' W · '+job.kwh+'/kWh',
    t('Machine','机器')+' '+job.machine+'/h  ·  '+t('Labor','人工')+' '+job.wage+'/h',
    t('Setup','准备')+' '+job.setup+' min · '+t('Handling per try','每次操作')+' '+job.handling+' min',
    t('Each failure repeats that entire plate. Setup counted once.','每次失败按整盘重打，整批准备计一次。'),
    '',
    baseline?get('base').textContent:'',
    get('delta').textContent
  ];
  return rows.join('\n');
}
const band=palette.map((color,i)=>{
  lines[i].style.setProperty('--dot',color);
  const part=document.createElement('span');
  part.style.backgroundColor=color;
  get('band').append(part);
  return part;
});
function update(){
  const job={};
  for(const el of fields){
    if(el.type==='number'){job[el.name]=el.valueAsNumber;el.removeAttribute('aria-invalid');}
  }
  const currency=fields.currency.value;
  const last=job.qty%job.capacity;
  get('tail').hidden=!(last>0);
  job.custom=last>0&&fields.custom.checked;
  get('extra').hidden=get('extra').disabled=!job.custom;
  get('tail-tip').textContent='';
  get('currency').hidden=currency==='USD';
  get('unit').textContent=currency;
  get('status').textContent='';
  get('text').hidden=true;
  get('text').value='';
  let r;
  try{r=calculate(job);}
  catch(err){
    const input=fields.namedItem(err.message);
    if(!input)throw err;
    input.setAttribute('aria-invalid','true');
    get('problem').textContent=input.closest('label').textContent+' · '+
      (input.validity.valid?t('Set a duration of at least one minute.','时长至少为 1 分钟。'):
      t('Enter ','请输入')+(input.step==='any'?'':t('a whole number ','整数 '))+input.min+' – '+input.max);
    get('problem').hidden=false;
    get('plate').replaceChildren();
    get('results').hidden=true;
    get('total').textContent='—';
    get('part').textContent=get('base').textContent=get('delta').textContent=get('sheet').textContent=summary='';
    buttons.forEach(b=>b.disabled=true);
    return;
  }
  get('results').hidden=false;
  get('problem').hidden=true;
  buttons.forEach(b=>b.disabled=false);
  if(last)get('tail-tip').textContent=last+t(last===1?' part':' parts',' 件')+' · '+precision(r.lastG)+' g · '+precision(r.lastM)+' min · '+(r.custom?t('Slicer input','独立切片'):t('Scaled by part count','按件数等比估算'));
  get('total').textContent=amount(r.total);
  get('part').textContent=t(amount(r.unit)+' per part','每件 '+amount(r.unit));
  get('runs').textContent=t(r.full+' full '+(r.full===1?'plate':'plates')+' × '+r.capacity+(r.capacity===1?' part':' parts')+(last?' + '+last+' on the last plate':''),r.full+' 个满盘 × '+r.capacity+' 件'+(last?'，尾盘 '+last+' 件':''));
  if(r.capacity>36)get('runs').textContent+=t(' · Schematic',' · 比例示意');
  get('mass').textContent=amount(r.grams)+' g';
  get('time').textContent=amount(r.hours)+' h';
  get('tries').textContent=amount(r.attempts);
  Object.values(r.costs).forEach((v,i)=>{
    lines[i].children[1].textContent=amount(v);
    band[i].style.width=(r.total?v/r.total*100:0)+'%';
  });
  get('retries').textContent=t('Includes '+amount(r.retry)+' in expected retry costs.','合计已含预计重打成本 '+amount(r.retry)+'。');
  draw(r);
  if(baseline&&(baseline.qty!==r.qty||baseline.currency!==currency))baseline=null;
  if(baseline){
    const diff=baseline.total-r.total;
    get('base').textContent=(baseline.example?t('Example','示例基准'):t('Saved plan','基准方案'))+' · '+baseline.capacity+t(' per plate',' 件/盘')+' · '+amount(baseline.total)+' '+currency;
    get('delta').textContent=Math.abs(diff)<.005?t('Same cost to two decimals','保留两位小数后成本相同'):
      (diff>0?t('Current plan costs less by ','当前方案节省 '):t('Current plan costs more by ','当前方案多用 '))+amount(Math.abs(diff))+' '+currency;
  }else{
    get('base').textContent=t('Save this layout before trying another one.','先保存一个方案，再试另一种排盘。');
    get('delta').textContent='';
  }
  summary=describe(job,r,currency);
  get('sheet').textContent=summary;
  return {...r,currency};
}
form.addEventListener('input',e=>{
  if(['qty','capacity'].includes(e.target.name))fields.custom.checked=false;
  update();
});
form.addEventListener('submit',e=>e.preventDefault());
form.addEventListener('reset',()=>{baseline=exampleBaseline;setTimeout(update,0);});
fields.custom.addEventListener('click',()=>{
  if(!fields.custom.checked)return;
  const share=fields.qty.valueAsNumber%fields.capacity.valueAsNumber/fields.capacity.valueAsNumber;
  const minutes=Math.max(1,Math.round((fields.hours.valueAsNumber*60+fields.minutes.valueAsNumber)*share));
  fields.tailgrams.value=Math.max(.001,precision(fields.grams.valueAsNumber*share));
  fields.tailhours.value=Math.floor(minutes/60);
  fields.tailminutes.value=minutes%60;
});
get('pin').onclick=()=>{baseline=update();update();};
get('print').onclick=()=>{if(summary)window.print();};
get('copy').onclick=async()=>{
  if(!summary)return;
  try{
    await navigator.clipboard.writeText(summary);
    get('status').textContent=t('Breakdown copied','清单已复制');
  }catch{
    get('text').hidden=false;get('text').value=summary;get('text').select();
    get('status').textContent=t('Use your device’s copy command.','请手动复制所选内容。');
  }
};
const exampleBaseline={...calculate({qty:10,capacity:1,grams:20,hours:1,minutes:30,kg:20,watts:125,kwh:.2,machine:.25,wage:20,handling:6,setup:12,failure:10}),currency:'USD',example:true};
baseline=exampleBaseline;
update();
