import {metrics,parsePairs,week} from './forecast-math.mjs';

const el=id=>document.getElementById(id);
const zh=document.documentElement.lang.startsWith('zh');
const t=(en,cn)=>zh?cn:en;
const chart=el('fc-chart'), slider=el('sun'), input=el('pairs'), scores=el('fc-scores');
const names=[...scores.rows[0].cells].map(cell=>cell.textContent);
const title=el('fc-name').textContent;
const days=t(['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],[...'一二三四五六日']);
let manual=false;

function draw(rows) {
  const x=i=>46+64*i, y=value=>174-value;
  const svg=(tag,attrs,content='')=>{
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
    node.textContent=content;
    chart.append(node);
  };
  chart.replaceChildren();
  for (let n=0;n<=160;n+=40) {
    svg('text',{x:28,y:y(n)+5,'text-anchor':'end'},n);
    svg('line',{x1:36,x2:455,y1:y(n),y2:y(n),stroke:'#d8e1e3'});
  }
  rows.forEach(([a],i)=>{
    svg('rect',{x:x(i)-12,y:y(a),width:24,height:Math.max(2,a),rx:2,fill:'#95cfd2'});
    svg('text',{x:x(i),y:200,'text-anchor':'middle'},days[i]);
  });
  for(const [k,color] of [[1,'#a65424'],[2,'#154b69']]){
    svg('polyline',{points:rows.map((row,i)=>[x(i),y(row[k])].join(',')).join(' '),
      fill:'none',stroke:color,'stroke-width':2.5,'stroke-dasharray':k===1?'6 4':'none'});
    rows.forEach((row,i)=>svg('circle',{cx:x(i),cy:y(row[k]),r:4,fill:color}));
  }
  el('daily').replaceChildren();
  rows.forEach(([a,b,c],i)=>{
    const tr=el('daily').insertRow();
    for(const v of ['11/'+(16+i),a,b,Math.abs(a-b),c,Math.abs(a-c)]) tr.insertCell().textContent=v;
  });
}
function format(v){
  return v!==0 && (Math.abs(v)<0.005 || Math.abs(v)>=1e6)?v.toExponential(2):v.toFixed(2);
}
function update(){
  el('fc-state').textContent='';
  el('fc-error').textContent='';
  let rows=[];
  if(manual){
    try{ rows=parsePairs(input.value); }
    catch(error){
      el('fc-error').textContent=error instanceof RangeError
        ?t('Limit of 10,000 rows and 500,000 characters.','最多 10,000 行、500,000 个字符。')
        :t('Check line '+error.message+'. Enter exactly two numbers.','第 '+error.message+' 行格式有误，请填写两个有效数字。');
    }
  }else{
    rows=week(Number(slider.value));
    el('sun-out').value=slider.value;
    draw(rows);
  }
  const hasData=rows.length>0;
  scores.hidden=el('fc-copy').hidden=!hasData;
  el('fc-share').hidden=manual;
  const note=el('fc-note');
  if(!hasData){
    note.textContent=t('Enter a pair of numbers on each line.','每行填一对数字后即可查看结果。');
    return;
  }
  const columns=(manual?[1]:[1,2]).map(k=>metrics(rows.map(row=>[row[0],row[k]])));
  for(const row of scores.rows)row.cells[2].hidden=manual;
  scores.rows[0].cells[1].textContent=manual?t('Result','结果'):names[1];
  columns.forEach((res,i)=>{
    ['mae','rmse','wape','mape'].forEach((metric,j)=>{
      const value=res[metric];
      scores.rows[j+1].cells[i+1].textContent=value===null?'—':format(value)+(j>1?'%':'');
    });
  });
  const included=columns[0].included, coverage=included+'/'+rows.length;
  note.textContent=t('* MAPE uses '+coverage+' rows with nonzero actuals.','* MAPE 计入了 '+coverage+' 行实际值非零的数据。');
  if(!included) note.textContent+=t(' All actuals are zero. Both percentages are undefined.','全部实际值为零，两项百分比均无定义。');
  else if(!manual){
    const error=Math.abs(+slider.value-55);
    note.textContent+=+slider.value===0
      ?t(' It skips the weekly baseline’s largest miss of 55 entries on Sunday.','上周同日法在周日错了 55 人次，这笔最大的误差被跳过了。')
      :t(' Sunday’s error for last week’s forecast is '+error+' ('+format(100*error/+slider.value)+'%).',
          '上周同日法在周日的绝对误差为 '+error+' 人次，当天百分比误差为 '+format(100*error/+slider.value)+'%。');
  }
}
function switchMode(useInput){
  manual=useInput;
  el('example-mode').setAttribute('aria-pressed',String(!manual));
  el('paste-mode').setAttribute('aria-pressed',String(manual));
  el('fc-example').hidden=el('fc-details').hidden=manual;
  el('fc-paste').hidden=!manual;
  el('fc-name').textContent=manual?t('Forecast errors','预测误差'):title;
  update();
  if(manual) input.focus();
}
async function copy(value){
  try{await navigator.clipboard.writeText(value);el('fc-state').textContent=t('Copied','已复制');}
  catch{el('fc-state').textContent=t('Clipboard unavailable. Select the text to copy it.','剪贴板不可用，请手动复制。');}
}
el('fc-copy').onclick=()=>copy([...scores.rows].map(row=>[...row.cells].filter(c=>!c.hidden)
  .map(c=>c.textContent).join('\t')).join('\n')+'\n'+el('fc-note').textContent);
el('fc-share').onclick=()=>copy(document.querySelector('link[rel=canonical]').href+'#sun='+slider.value);
el('paste-mode').onclick=()=>switchMode(true);
el('example-mode').onclick=()=>switchMode(false);
el('load-pairs').onclick=()=>{input.value=week(0).map(([a,,f])=>a+','+f).join('\n');update();};
el('clear-pairs').onclick=()=>{input.value='';update();input.focus();};
for(const button of document.querySelectorAll('#fc-adjust button')){
  button.onclick=()=>{slider.value=button.dataset.value;update();};
}
slider.oninput=input.oninput=update;
function loadShared(){
  const match=location.hash.match(/^#sun=(\d{1,3})$/);
  slider.value=match&&+match[1]<=160?match[1]:'0';
  switchMode(false);
}
window.addEventListener('hashchange',loadShared);
document.querySelector('.fc-tabs').hidden=el('fc-adjust').hidden=false;
chart.removeAttribute('hidden');
loadShared();
