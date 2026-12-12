export const cmPerUnit=unit=>unit==='in'?2.54:1;
export function convertLength(value,from,to){
 return value*cmPerUnit(from)/cmPerUnit(to);
}

// Geometry in the selected length unit. The cutting envelope adds a seam
// allowance on all four sides, so all parallel side seam offsets fit.
export function planSkirt({waist,ease,length,seam,hem,width,sweep,grain,unit}){
 const fields=[waist,ease,length,seam,hem,width];
 if(fields.some(v=>!Number.isFinite(v)||v<0)||!waist||!length||!width||
    ![90,180,270,360].includes(sweep)||!['edge','center'].includes(grain)||!['in','cm'].includes(unit)){
   throw new RangeError('measurements');
 }
 const radius=(waist+ease)/(sweep*Math.PI/180),inner=radius-seam,outer=radius+length+hem;
 if(inner<=0)throw new RangeError('waist');
 const increment=unit==='in'?4.5:10;
 const plans=[];
 for(let count=Math.ceil(sweep/180);count<=8;count++){
  const angle=sweep/count,rad=angle*Math.PI/180;
  const start=grain==='center'?-rad/2:0;
  const end=start+rad;
  // x = r sin(t), y = r cos(t), measured from the vertical grain line.
  const left=outer*Math.sin(start)-seam;
  const right=outer*Math.sin(Math.min(end,Math.PI/2))+seam;
  const top=Math.min(inner*Math.cos(end),outer*Math.cos(end))-seam;
  const bottom=outer+seam;
  const across=right-left,along=bottom-top;
  const cols=Math.min(count,Math.floor(width/across+1e-10));
  const rows=cols?Math.ceil(count/cols):0;
  const used=rows?rows*along:null;
  const buy=used?Math.ceil(used/increment-1e-10)*increment:null;
  plans.push({count,angle,start,end,left,top,across,along,cols,rows,used,buy});
 }
 const best=plans.filter(p=>p.cols).sort((a,b)=>a.buy-b.buy||a.count-b.count)[0]??null;
 return {radius,inner,outer,best,plans};
}
