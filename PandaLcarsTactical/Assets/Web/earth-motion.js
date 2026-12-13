"use strict";
(() => {
 class EarthMotion {
  constructor(){this.enabled=true;this.earth=true;this.holding=false;this.resumeAt=0;this.last=null;this.heldPointers=new Set();}
  pause(now){this.resumeAt=now+15000;}
  pointerDown(now,e){
   this.heldPointers.add(e.pointerId);this.holding=true;this.pause(now);
  }
  pointerMove(now,e){
   // Mere mouse movement is not map manipulation and never pauses rotation.
   // Recover only an actual drag whose release was missed by the host.
   if(e.pointerType==="mouse"&&e.buttons===0&&this.heldPointers.delete(e.pointerId)){
    this.holding=this.heldPointers.size>0;this.pause(now);
   }
  }
  pointerEnd(now,e){
   const released=this.heldPointers.delete(e.pointerId);this.holding=this.heldPointers.size>0;
   if(released)this.pause(now);
  }
  clearInput(now){const held=this.holding||this.heldPointers.size>0;this.heldPointers.clear();this.holding=false;if(held)this.pause(now);this.last=null;}
  step(now,visible=true){
   const elapsed=this.last===null?0:Math.max(0,Math.min(100,now-this.last));this.last=now;
   return this.enabled&&this.earth&&!this.holding&&visible&&now>=this.resumeAt?elapsed*2*Math.PI/300000:0;
  }
 }
 if(typeof module!=="undefined")module.exports=EarthMotion;
 else window.PandaEarthMotion=EarthMotion;
})();
