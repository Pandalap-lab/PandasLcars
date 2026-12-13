const assert=require('node:assert/strict');
const Motion=require('../PandaLcarsTactical/Assets/Web/earth-motion.js');
const m=new Motion();let sum=0;
for(let t=0;t<=300000;t+=20)sum+=m.step(t);
assert(Math.abs(sum-2*Math.PI)<1e-8);
m.pause(300000);assert.equal(m.step(314999),0);assert(m.step(315000)>0);
m.holding=true;assert.equal(m.step(315100),0);m.holding=false;
m.enabled=false;assert.equal(m.step(315200),0);m.enabled=true;
m.earth=false;assert.equal(m.step(315300),0);m.earth=true;
assert.equal(m.step(315400,false),0);
assert(m.step(999999)<=100*2*Math.PI/300000);
console.log('PASS five-minute rotation, 15-second pause, held input, toggle, target mode, hidden tab and resume bound');
// Tactical: hover cannot stop the globe, including repeated native pointer notifications.
const hover=new Motion(); hover.step(0);
for(let t=20;t<=600;t+=20){hover.pointerMove(t,{pointerId:1,pointerType:'mouse',buttons:0,clientX:t,clientY:80});assert(hover.step(t)>0);}
assert.equal(hover.resumeAt,0);
hover.pointerDown(1000,{pointerId:1,pointerType:'mouse',buttons:1});
assert(hover.holding);assert.equal(hover.step(1001),0);
hover.pointerMove(1200,{pointerId:1,pointerType:'mouse',buttons:1,clientX:120,clientY:80});assert.equal(hover.step(1200),0);
// Missing pointerup: a no-buttons event must release the actual drag and start exactly one pause.
hover.pointerMove(1500,{pointerId:1,pointerType:'mouse',buttons:0,clientX:120,clientY:80});
assert.equal(hover.holding,false);assert.equal(hover.resumeAt,16500);
for(let t=1600;t<16500;t+=100){hover.pointerMove(t,{pointerId:1,pointerType:'mouse',buttons:0,clientX:t,clientY:80});assert.equal(hover.step(t),0);}
assert.equal(hover.resumeAt,16500);assert(hover.step(16500)>0);
hover.pointerMove(16600,{pointerId:1,pointerType:'mouse',buttons:0,clientX:900,clientY:80});
assert(hover.step(16600)>0);
hover.pointerDown(17000,{pointerId:1});hover.pointerDown(17100,{pointerId:2});
hover.pointerEnd(17200,{pointerId:1});assert(hover.holding);
hover.pointerEnd(17300,{pointerId:2});assert.equal(hover.holding,false);
hover.pointerEnd(17400,{pointerId:2});assert.equal(hover.resumeAt,32300);
hover.clearInput(33000);assert(!hover.holding);assert.equal(hover.resumeAt,32300);
assert.equal(hover.step(33000),0);assert(hover.step(33100)>0);
console.log('PASS passive mouse movement never pauses; real drag, missing pointerup, multi-pointer, exact resume and view reset');
