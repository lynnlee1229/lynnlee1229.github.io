// FDM job model. A failed plate is discarded and repeated in full.
// Each time/gram input refers to an entire plate, not to one part.
export function calculate(job) {
  const read=(key,lo,hi,integer=false)=>{
    const x=job[key];
    if(!Number.isFinite(x)||x<lo||x>hi||(integer&&!Number.isInteger(x)))throw new RangeError(key);
    return x;
  };
  const qty=read('qty',1,100000,true),capacity=read('capacity',1,1000,true);
  const full=Math.floor(qty/capacity),last=qty%capacity;
  const duration=(prefix='')=>{
    const h=read(prefix+'hours',0,1000,true),m=read(prefix+'minutes',0,59,true);
    if(h+m===0)throw new RangeError(prefix+'minutes');
    return h*60+m;
  };
  const fullG=read('grams',0.001,100000),fullM=duration();
  const custom=Boolean(last&&job.custom);
  const lastG=custom?read('tailgrams',0.001,100000):fullG*last/capacity;
  const lastM=custom?duration('tail'):fullM*last/capacity;
  const count=full+(last?1:0),yieldRate=1-read('failure',0,99)/100;
  const nominalGrams=full*fullG+lastG,nominalMinutes=full*fullM+lastM;
  const grams=nominalGrams/yieldRate,hours=nominalMinutes/(60*yieldRate);
  const attempts=count/yieldRate;
  const kwh=hours*read('watts',0,100000)/1000;
  const wage=read('wage',0,1000000);
  const costs={
    material:grams*read('kg',0,1000000)/1000,
    electricity:kwh*read('kwh',0,100000),
    machine:hours*read('machine',0,1000000),
    handling:attempts*read('handling',0,10000)*wage/60,
    setup:read('setup',0,10000)*wage/60
  };
  const total=Object.values(costs).reduce((a,b)=>a+b,0);
  return {qty,capacity,full,last,custom,count,fullG,fullM,lastG,lastM,nominalGrams,nominalMinutes,
    grams,hours,attempts,kwh,costs,total,unit:total/qty,retry:(total-costs.setup)*(1-yieldRate)};
}
