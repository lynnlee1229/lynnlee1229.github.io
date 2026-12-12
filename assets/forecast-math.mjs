// Rows are aligned (actual, forecast) pairs. Zero actuals only leave MAPE.
export function metrics(pairs) {
  if (!pairs.length) throw new Error('No observations');
  let absolute=0, squared=0, weight=0, relative=0, included=0;
  for (const [a, f] of pairs) {
    const error=Math.abs(a-f);
    absolute+=error;
    squared+=error*error;
    weight+=Math.abs(a);
    if (a!==0) { relative+=error/Math.abs(a); included++; }
  }
  return {mae:absolute/pairs.length, rmse:Math.sqrt(squared/pairs.length),
    wape:weight?absolute/weight*100:null, mape:included?relative/included*100:null, included};
}

export function parsePairs(input) {
  if(input.length>500000) throw new RangeError();
  const rows=[];
  const decimal=/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
  for (const [i,line] of input.split(/\r\n?|\n/).entries()) {
    if (!line.trim()) continue;
    const parts=line.includes(',')?line.split(',').map(s=>s.trim()):
      line.includes('\t')?line.split('\t').map(s=>s.trim()):line.trim().split(/ +/);
    if (parts.length!==2 || parts.some(s=>!decimal.test(s)||Math.abs(+s)>1e100 ||
        (+s!==0?Math.abs(+s)<1e-100:/[1-9]/.test(s.split(/e/i)[0]))))
      throw new Error(String(i+1));
    rows.push(parts.map(Number));
    if (rows.length>10000) throw new RangeError();
  }
  return rows;
}

export function week(sunday) {
  const entries=[100,110,115,120,125,60,50,105,115,120,125,130,65,55,110,120,125,130,135,70,sunday];
  return entries.slice(14).map((a,i)=>[a,entries[i+13],entries[i+7]]);
}
