// The SVG uses only fixed labels and formatted numeric values.
const ink='#204c46', red='#a83e29';
const box=(x,y,w,h,fill,extra='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${extra}/>`;
const path=(d,color=ink,width=1.4,extra='')=>`<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none" ${extra}/>`;
const label=(x,y,value,size=15)=>`<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" font-weight="600" fill="${ink}" stroke="#fcf8ef" stroke-width="4" paint-order="stroke">${value}</text>`;
function sheet(w,h){
  const scale=Math.min(158/w,166/h);
  return {x:128-w*scale/2,y:119-h*scale/2,w:w*scale,h:h*scale,scale};
}
function dimensions({x,y,w,h},wide,long){
 return path(`M${x} ${y-6}v-8m0 4h${w}m0 -4v8M${x-6} ${y}h-8m4 0v${h}m-4 0h8`)+
   label(128,y-15,wide)+`<g transform="translate(${x-18} 119) rotate(-90)">${label(0,0,long)}</g>`;
}
function base(inner){
 return `<svg viewBox="0 0 428 234" xmlns="http://www.w3.org/2000/svg">
  <defs>
   <pattern id="qt-cotton" width="20" height="20" patternUnits="userSpaceOnUse">
    <rect width="20" height="20" fill="#b2d2be"/>
    <path d="M10 2Q19 10 10 18Q1 10 10 2M2 10Q10 1 18 10Q10 19 2 10" fill="#448579" opacity=".7"/>
    <circle cx="10" cy="10" r="2.5" fill="#f8e5b8"/>
   </pattern>
   <pattern id="qt-piece" width="52" height="52" patternUnits="userSpaceOnUse" patternTransform="translate(11 10)">
    <rect width="52" height="52" fill="#fbeac8"/>
    <path fill="#1f655b" d="M0 0h26L0 26ZM52 52H26L52 26Z"/>
    <path fill="#c16c49" d="M26 0H52V26ZM0 26V52H26Z"/>
    <path fill="#e8a13a" d="M26 0 52 26 26 52 0 26Z"/>
    <path fill="#faf2d9" d="M26 10 42 26 26 42 10 26Z"/>
    <path fill="#793d3a" d="M26 17 35 26 26 35 17 26Z"/>
   </pattern>
  </defs>${inner}</svg>`;
}
const outline='stroke="'+ink+'" stroke-width="1.2"';
export function drawBacking(p,b,a,m,t){
 const r=sheet(b.width,b.height);
 let s=box(r.x,r.y,r.w,r.h,'url(#qt-cotton)',outline)+dimensions(r,m(b.width),m(b.height));
 const gap=p.edge*r.scale;
 s+=box(r.x+gap,r.y+gap,p.w*r.scale,p.h*r.scale,'#fffbeb','fill-opacity=".42" stroke="#134f4c" stroke-dasharray="4 3"');
 // Trim half the excess at each outer edge of the joined sheet.
 for(let j=1;j<a.count;j++){
   const split=(p.bolt*j-(2*j-1)*p.seam-a.trim/2)*r.scale;
   const d=a.vertical?`M${r.x+split} ${r.y}v${r.h}`:`M${r.x} ${r.y+split}h${r.w}`;
   s+=path(d,'#fff8de',5)+path(d,red,2.5);
 }
 s+=label(128,224,t('Trimmed back','修整后背布'));
 const panel=sheet(p.bolt,a.run);
 const w=panel.w*.78,h=panel.h*.68,x=327-w/2,y=119-h/2;
 for(let j=Math.min(a.count-1,2);j>=0;j--){
   s+=box(x+j*5,y-j*5,w,h,'url(#qt-cotton)',outline);
 }
 s+=label(327,25,t('Cut × ','裁片 × ')+a.count,17)+label(327,202,t('Width ','布幅 ')+m(p.bolt))+label(327,224,t('Length ','裁长 ')+m(a.run));
 return base(s);
}

export function drawBinding(p,b,m,t,joint){
 const r=sheet(p.w,p.h);
 let s=box(r.x,r.y,r.w,r.h,'url(#qt-piece)',outline)+dimensions(r,m(p.w),m(p.h));
 const d=`M${r.x} ${r.y}h${r.w}v${r.h}h-${r.w}Z`;
 s+=path(d,red,6)+path(d,'#ffe8bf',1,'stroke-dasharray="3 3"')+label(128,224,t('Perimeter ','周长 ')+m(b.perimeter));
 s+=label(323,25,t('Cut × ','裁条 × ')+b.count,17);
 const shown=Math.min(b.count,10), row=64/shown;
 for(let i=0;i<shown;i++)
   s+=box(249,42+i*row,148,row-2,i%2?'#b35038':'#e08d61',outline);
 if(shown<b.count)s+=label(323,84,'…',24);
 s+=label(323,127,m(p.strip)+' × '+m(p.bolt));
 const dx=joint==="diagonal"?14:0;
 s+=`<path d="M249 150H${323-dx}L${323+dx} 178H249Z" fill="#b35038"/>
   <path d="M${323-dx} 150H397V178H${323+dx}Z" fill="#e08d61"/>`;
 s+=path(`M${323-dx} 150l${2*dx} 28`,'#fff7de',2,'stroke-dasharray="3 2"');
 s+=label(323,201,t('Lost per join','每处接缝损耗'))+label(323,223,b.joins?m(b.loss):t('No joins','无拼接'));
 return base(s);
}
