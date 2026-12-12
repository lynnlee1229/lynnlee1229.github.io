import {planSkirt,cmPerUnit,convertLength} from './skirt-math.mjs';
const $=key=>document.getElementById('sk-'+key);
const t=(en,zh)=>document.documentElement.lang.startsWith('zh')?zh:en;
const form=$('inputs'),fields=[...form.querySelectorAll('input[type=number]')];
let unit='in',selected=0,summary='';
const num=v=>Number(v.toFixed(2)).toString();
const measure=v=>v.toFixed(2)+' '+unit;
const yards=v=>unit==='cm'?num(v/100)+' m':Number((v/36).toFixed(3))+' yd';
const values=()=>Object.fromEntries(fields.map(f=>[f.name,f.valueAsNumber]));
function draw(width,{outer,radius,inner},p){
 const svg=$('chart'),ns='http://www.w3.org/2000/svg';
 svg.replaceChildren();
 const add=(parent,name,attrs,content='')=>{
  const node=document.createElementNS(ns,name);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  if(content!=='')node.textContent=content;
  parent.append(node);
  return node;
 };
 const scale=Math.min(524/p.used,182/width);
 const w=scale*p.used,h=scale*width,x=(580-w)/2,y=(245-h)/2;
 const diagram=add(svg,'g',{transform:'translate('+x+' '+y+')'});
 add(diagram,'rect',{width:w,height:h,fill:'#e8e1f0',stroke:'#9d8bac'});
 const point=(r,angle)=>[scale*(r*Math.cos(angle)-p.top),scale*(r*Math.sin(angle)-p.left)].join(',');
 const arc=(r,forward)=>' A '+scale*r+' '+scale*r+' 0 0 '+(forward?'1 ':'0 ')+point(r,forward?p.end:p.start);
 for(let i=0;i<p.count;i++){
  const col=i%p.cols,row=Math.floor(i/p.cols);
  const g=add(diagram,'g',{transform:'translate('+row*p.along*scale+' '+col*p.across*scale+')'});
  add(g,'rect',{width:p.along*scale,height:p.across*scale,fill:'#fffdfa',stroke:'#a594b3','stroke-dasharray':'3 3'});
  add(g,'path',{d:'M'+point(outer,p.start)+arc(outer,true)+' L'+point(inner,p.end)+arc(inner,false)+' Z',
    fill:['#90638d','#db896c','#497974','#b38c46'][i%4],stroke:'#493048','stroke-width':.9});
  add(g,'path',{d:'M'+point(radius,p.start)+arc(radius,true),fill:'none',stroke:'#fff','stroke-dasharray':'3 2'});
  if(p.along*scale>35&&p.across*scale>29){
   const [cx,cy]=point(inner+.60*(outer-inner),(p.start+p.end)/2).split(',');
   add(g,'text',{x:cx,y:cy,fill:'#fff','dominant-baseline':'middle','font-size':14},i+1);
  }
 }
 add(svg,'text',{x:290,y:y-11},t('Length','布长')+' · '+measure(p.used)+' →');
 add(svg,'text',{transform:'translate('+(x-10)+' 122) rotate(-90)'},t('Width','布幅')+' · '+num(width)+' '+unit);
 add(svg,'text',{x:290,y:y+h+19},t('Selvage','布边')+'  ───────────────');
}
function render(){
 const a=values(),sweep=Number(form.elements.sweep.value),grain=$('grain').value;
 $('status').textContent='';
 $('error').hidden=true;
 const fail=message=>{$('error').hidden=false;$('error').textContent=message;$('valid').hidden=true;summary='';};
 let result;
 try{
  if(fields.some(f=>!f.validity.valid)||a.length*cmPerUnit(unit)<.99999||a.waist*cmPerUnit(unit)<.99999)throw new RangeError();
  result=planSkirt({...a,sweep,grain,unit});
 }catch(error){
  $('compare').hidden=true;
  fail(error.message==='waist'?t('The waist seam allowance is larger than the radius. Reduce it.','腰口缝份过大，需小于腰口半径。'):
    t('Fill all fields. Waist and length must be at least 1 cm (0.394 in), usable width positive, and all values between 0 and 500 cm or the inch equivalent.','请填完所有尺寸。腰围和裙长至少为 1 厘米，布幅须大于 0，各项不超过 500 厘米或对应的英寸数。'));
  return;
 }
 $('compare').hidden=false;
 const {best,plans}=result;
 const current=plans.find(p=>p.count===selected&&p.cols)||best;
 $('choices').replaceChildren();
 for(const p of plans){
  const row=$('choices').insertRow();
  const b=document.createElement('button');
  b.type='button';
  b.textContent=String(p.count)+(p===best?t(' · best',' · 推荐'):'');
  b.disabled=!p.cols;
  b.setAttribute('aria-pressed',String(p===current));
  b.onclick=()=>{selected=p.count;render();$('choices').querySelector('[aria-pressed=true]').focus({preventScroll:true});};
  row.insertCell().append(b);
  for(const cell of [num(p.angle)+'°',num(p.across)+' × '+num(p.along)+' '+unit,p.cols||'—',p.cols?yards(p.buy):t('Too wide','过宽')])row.insertCell().textContent=cell;
 }
 if(!current){
   const min=Math.min(...plans.map(p=>p.across));
   fail(t('No layout fits. Try a different grain, shorter length or a usable width of at least ','这些方案都放不下。可以调整布纹、缩短裙长，或试用至少 ')+measure(Math.ceil(min*100)/100)+t('.',' 的布幅。'));
   return;
 }
 $('valid').hidden=false;
 const p=current;
 $('buy').textContent=yards(p.buy);
 $('inner').textContent=measure(result.inner);
 $('outer').textContent=measure(result.outer);
 $('layout').textContent=t(p.count+' × '+num(p.angle)+'° panels',p.count+' 片 · 每片 '+num(p.angle)+'°');
 $('caption').textContent=t('Stitch radius ','腰口缝线半径 ')+measure(result.radius)+t('. Each box ', '。每片占 ')+num(p.across)+' × '+num(p.along)+' '+unit+t(' · '+p.cols+' across, '+p.rows+' rows.','，每排 '+p.cols+' 片，共 '+p.rows+' 排。');
 draw(a.width,result,p);
 const inputs=fields.map(f=>f.labels[0].textContent.trim()+' '+num(a[f.name])+' '+unit).join(' · ');
 summary=[document.querySelector('#skirt h1').textContent+' · '+sweep+'°',inputs,$('grain').selectedOptions[0].text,
  $('layout').textContent,$('caption').textContent,...[...document.querySelectorAll('.sk-numbers>div')].map(d=>d.firstChild.textContent+' '+d.querySelector('b').textContent),
  t('Fabric excluding waistband, matching, and shrinkage.','未含腰头、对花和缩水。')].join('\n');
}
function convert(next){
 const factor=cmPerUnit(next);
 for(const f of fields){
   f.max=String(Number((500/factor).toFixed(5)));
   if(!f.value)continue;
   const native=Number(f.dataset.cm??convertLength(f.valueAsNumber,unit,'cm'));
   f.dataset.cm=String(native);
   f.value=String(Number(convertLength(native,'cm',next).toFixed(5)));
 }
 unit=next;
}
form.addEventListener('input',event=>{
 if(event.target===$('unit'))convert(event.target.value);
 else if(fields.includes(event.target))delete event.target.dataset.cm;
 selected=0;
 render();
});
form.addEventListener('reset',()=>setTimeout(()=>{
 for(const f of fields)delete f.dataset.cm;
 unit='in';selected=0;convert('in');render();
},0));
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(summary);$('status').textContent=t('Copied','已复制');}
 catch{$('status').textContent=t('Select the measurements to copy manually.','请手动选择尺寸并复制。');}
};
$('print').onclick=()=>window.print();
convert('in');
render();
