// Lengths inside the planner are inches. In particular, changing display units
// must never feed the rounded shop order back into panel or strip geometry.
export const defaults = Object.freeze({
  w:60, h:72, bolt:42, edge:4, seam:0.5, strip:2.5, extra:12
});
export const ranges = Object.freeze({
  w:[1,300], h:[1,300], bolt:[12,150], edge:[0,24], seam:[0,2],
  strip:[0.5,8], extra:[0,60]
});

function checked(input, keys) {
  for (const k of keys) {
    const x=input[k], [lo,hi]=ranges[k];
    if (!Number.isFinite(x) || x<lo || x>hi) throw new RangeError(k);
  }
}

// Unit conversion can put an exact multiple a few ulps above an integer.
function ceilRatio(x) {
  return Math.ceil(x - Math.max(1, Math.abs(x))*Number.EPSILON*12);
}
export function parseLength(raw) {
  const s=String(raw).trim().replace(',', '.');
  if (/^(?:\d+\.?\d*|\.\d+)$/.test(s)) return Number(s);
  const m=/^(?:(\d+)\s+)?(\d+)\/(\d+)$/.exec(s);
  if(!m || !Number(m[3]))return NaN;
  return Number(m[1]||0) + Number(m[2])/Number(m[3]);
}

export function shop(inches, unit='in', step=0) {
  if (!Number.isFinite(inches) || inches<=0 || ![0,1,2].includes(step) || !['in','cm'].includes(unit))throw new RangeError('shop');
  const increment=(unit==='in'?[0.125,0.25,0.5]:[0.10,0.25,0.50])[step];
  const raw=unit==='in'?inches/36:inches*2.54/100;
  return Math.round(ceilRatio(raw/increment)*increment*1000)/1000;
}

export function backing(input) {
  checked(input, ['w','h','bolt','edge','seam']);
  const {w,h,bolt,edge,seam}=input;
  const width=w+2*edge, height=h+2*edge;
  function layout(vertical) {
    const span=vertical?width:height, run=vertical?height:width;
    // The first panel covers the bolt width. Each additional one costs
    // a seam allowance from both pieces at their join.
    const count=Math.max(1,ceilRatio((span-2*seam)/(bolt-2*seam)));
    const joined=bolt*count - 2*seam*(count-1);
    return {vertical,count,span,run,joined,trim:Math.max(0,joined-span),length:run*count};
  }
  const vertical=layout(true), horizontal=layout(false);
  const shorter = vertical.length<horizontal.length ||
    (vertical.length===horizontal.length && vertical.count<=horizontal.count)
    ?vertical:horizontal;
  return {width,height,vertical,horizontal,shorter};
}

export function binding(input, joint='diagonal') {
  checked(input,['w','h','bolt','strip','extra']);
  if(!['diagonal','straight'].includes(joint))throw new RangeError('joint');
  const {w,h,bolt,strip,extra}=input;
  const perimeter=2*(w+h), target=perimeter+extra;
  const loss=joint==='diagonal'?strip:0.5;
  const count=Math.max(1,ceilRatio((target-loss)/(bolt-loss)));
  const joins=count-1, joined=count*bolt-joins*loss;
  return {perimeter,target,count,loss,joins,joined,
    spare:Math.max(0,joined-target),length:count*strip};
}
