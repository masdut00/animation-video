import fs from 'node:fs';
const b=fs.readFileSync('public/voice.wav');const i=b.indexOf('data')+8;const n=(b.length-i)>>1,sr=24000,f=sr/30;const o=[];
for(let k=0;k<n/f;k++){let s=0,c=0;for(let j=k*f|0;j<Math.min(n,(k+1)*f);j++){const v=b.readInt16LE(i+j*2)/32768;s+=v*v;c++}o.push(Math.sqrt(s/Math.max(1,c)))}
const p=[...o].sort((a,b)=>a-b)[Math.floor(o.length*.95)];
fs.writeFileSync('src/rms.json',JSON.stringify(o.map((v,k)=>+Math.min(1,(.25*(o[k-1]??0)+.6*v+.15*(o[k+1]??0))/p).toFixed(3))));
console.log(o.length,'frames p95',p);
