import {defaults,ranges,parseLength,backing,binding,shop} from './quilt-math.mjs';
import {drawBacking,drawBinding} from './quilt-drawing.mjs';

const root=document.querySelector('.quilt');
const back=root.dataset.mode==='backing';
const zh=document.documentElement.lang.startsWith('zh');
const t=(en,cn)=>zh?cn:en;
const el=id=>document.getElementById('qt-'+id);
const keys=Object.keys(defaults).filter(key=>el(key));
const other=el('other').getAttribute('href');
const p={...defaults};
const units=[...root.querySelectorAll('[data-unit]')];
const dots=['','⅛','¼','⅜','½','⅝','¾','⅞'];
let unit='in', summary='';
const factor=()=>unit==='in'?1:2.54;
const num=x=>String(+x.toFixed(5));
const m=x=>num(x*factor())+(unit==='in'?t('″',' 英寸'):t(' cm',' 厘米'));
function order(x){
  const q=shop(x,unit,el('step').selectedIndex);
  if(unit==='cm')return num(q)+t(' m',' 米');
  return (Math.floor(q)||'') + dots[Math.round((q%1)*8)]+t(' yd',' 码');
}
function syncLinks(valid){
  if(!valid){el('other').href=other;return;}
  const dimensions=new URLSearchParams({unit,w:p.w*factor(),h:p.h*factor()});
  el('other').href=other+'#'+dimensions;
}
function read(){
  let error='';
  for(const k of keys){
    const x=parseLength(el(k).value)/factor();
    const [lo,hi]=ranges[k];
    const ok=Number.isFinite(x)&&x>=lo&&x<=hi;
    el(k).setAttribute('aria-invalid',String(!ok));
    if(ok){
      // Preserve exact fractions when a unit toggle rewrites the visible inputs.
      if(el(k).value!==num(p[k]*factor()))p[k]=x;
    }
    else if(!error)error=el(k).parentElement.firstChild.textContent+t(' must be between ','应在 ')+m(lo)+' – '+m(hi)+t('.',' 之间。');
  }
  el('error').textContent=error;
  const invalid=Boolean(error);
  el('copy').disabled=el('print').disabled=invalid;
  for(const b of units)b.disabled=invalid;
  el('status').textContent='';
  syncLinks(!invalid);
  if(invalid){
    summary='';
    for(const k of ['buy','cut','raw','instructions','compare','drawing','delta'])el(k).replaceChildren();
    el('buy').textContent='—';
    el('instructions').textContent=error;
  }
  return !invalid;
}
function compare(title,value){
  const d=document.createElement('div'),s=document.createElement('strong');
  s.textContent=value;
  d.append(title,s);
  el('compare').append(d);
  return title+' · '+value;
}
function update(){
  if(!read())return;
  el('compare').replaceChildren();
  const notes=[root.querySelector('h1').textContent,
    t('Quilt top ','被面 ')+m(p.w)+' × '+m(p.h),t('Usable width ','可用布幅 ')+m(p.bolt)];
  let result;
  if(back){
    const plan=backing(p),lock=el('upright').checked;
    result=lock?plan.vertical:plan.shorter;
    const {count,vertical,run,trim}=result;
    const orientation=v=>v?t('Vertical','竖拼'):t('Horizontal','横拼');
    el('drawing').innerHTML=drawBacking(p,plan,result,m,t);
    el('cut').textContent=t('Cut '+count+' × ','裁 '+count+' 片 × ')+m(run);
    const direction=count===1?(vertical?t('One piece, upright','整片，顺向'):t('One piece, rotated','整片，旋转布纹')):orientation(vertical);
    el('instructions').textContent=direction+t(' · trim to ',' · 修整至 ')+m(plan.width)+' × '+m(plan.height)+t('.','。');
    notes.push(t('Extra per side ','每边余量 ')+m(p.edge)+t(' · seam allowance ',' · 单侧缝份 ')+m(p.seam));
    for(const layout of [result,result===plan.vertical?plan.horizontal:plan.vertical]){
      const title=orientation(layout.vertical)+(lock&&!layout.vertical?t(' · excluded',' · 已排除'):'');
      notes.push(compare(title,layout.count+' × '+m(layout.run)+' → '+order(layout.length)));
    }
    el('delta').textContent=t(
      'Cut full widths. Trim '+m(trim/2)+(vertical?' from both left and right edges.':' from both top and bottom edges.'),
      '按整幅裁剪。'+(count>1?'拼合后，':'')+(vertical?'左右':'上下')+'各裁去 '+m(trim/2)+'。'
    );
  }else{
    const joint=el('joint').value;
    result=binding(p,joint);
    const {count,joins,joined,loss,target,perimeter,spare}=result;
    el('drawing').innerHTML=drawBinding(p,result,m,t,joint);
    el('cut').textContent=t(count+' strips × ','裁 '+count+' 条 × ')+m(p.strip);
    el('instructions').textContent=t('Cut across the width. ','沿布幅横裁。')+
      t('Perimeter ','周长 ')+m(perimeter)+' + '+m(p.extra)+' = '+m(target)+t(' needed.','。');
    notes.push(t('Join type ','拼接方式 ')+el('joint').selectedOptions[0].text,
      compare(t('Join loss','拼接损耗'),joins+' × '+m(loss)),
      compare(t('Joined length','接好后总长'),m(joined)));
    el('delta').textContent=t('After reserving ','已预留 ')+m(p.extra)+t(' for corners and closing, ',' 用于转角和收尾，另余 ')+m(spare)+t(' remains.','。');
  }
  el('buy').textContent=order(result.length);
  el('raw').textContent=m(result.length)+t(' before rounding','（进位前）');
  summary=[...notes,t('Buy ','购买 ')+order(result.length)+' · '+el('cut').textContent,el('instructions').textContent,el('delta').textContent].join('\n');
}
function display(next){
  unit=next;
  for(const b of units)b.setAttribute('aria-pressed',String(unit===b.dataset.unit));
  const steps=unit==='in'?['⅛','¼','½']:['0.1','0.25','0.5'];
  steps.forEach((x,i)=>{el('step').options[i].textContent=x+(unit==='in'?t(' yd',' 码'):t(' m',' 米'));});
  if(!back)el('joint').options[1].textContent=t('Straight · ','平接 · 每侧缝份 ')+(unit==='in'?t('¼ in','¼ 英寸'):m(0.25))+t(' seam per side','');
  for(const k of keys)el(k).value=num(p[k]*factor());
  update();
}
for(const b of units)b.onclick=()=>display(b.dataset.unit);
for(const b of root.querySelectorAll('[data-size]')){
  b.onclick=()=>{
    const [w,h]=b.dataset.size.split(',').map(Number);
    el('w').value=num(w*factor());
    el('h').value=num(h*factor());
    update();
  };
}
root.querySelector('.qt-form').addEventListener('input',update);
el('reset').onclick=()=>{
  Object.assign(p,defaults);
  el('step').selectedIndex=0;
  if(back)el('upright').checked=false;
  else el('joint').selectedIndex=0;
  display(unit);
};
el('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(summary);el('status').textContent=t('Cut list copied','已复制裁剪单');}
  catch{el('status').textContent=t('Copy unavailable. Try Print.','无法复制，请试试打印。');}
};
el('print').onclick=()=>window.print();
const start=new URLSearchParams(location.hash.slice(1));
unit=start.get('unit')==='cm'?'cm':'in';
for(const k of ['w','h']){
  const value=parseLength(start.get(k))/factor();
  if(value>=ranges[k][0]&&value<=ranges[k][1])p[k]=value;
}
display(unit);
root.querySelector('.qt-tool').hidden=false;
