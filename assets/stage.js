'use strict';
// Stage: WebGL2 renderer, the three worlds, dancer shading, light effects.

// ---------- dancer outfits. Slot: [colour A, colour B, pattern, scale, gloss, glow]
// Patterns: 0 plain, 1 vertical fade, 2 stripes along arms, 3 stripes along legs, 4 zigzag, 5 dots, 6 side stripe, 7 lens, 8 skin, 9 chest star, 10 chest bolt, 11 hair
const WARDROBE=[
 {line:'#27f3ff',mats:{0:['#ffe3d6','#f59cb8',8],1:['#12d9f2','#6a4dff',11],2:['#0fc7de','#0a7be0',1,0,.5],3:['#ffe14a','#ff9d1f',9],13:['#0fc7de','#ff3f9d',2,9,.5],4:['#ff3f9d','#ff3f9d',0],5:['#3a2bb8','#27f3ff',6],6:['#fff','#fff',0],7:['#ffe14a','#ff7a1f',1,0,.6],8:['#ffffff','#ffffff',0,0,.3],9:['#ff2f92','#ffd23a',7,0,1],10:['#fff','#fff',0],11:['#ff3f9d','#ff3f9d',0,0,.7],12:['#fff27a','#fff27a',0,0,.4,.8]}},
 {line:'#ff4fc6',mats:{0:['#ffe3d6','#f59cb8',8],1:['#ff3fa6','#ffb02e',11],2:['#ffe14a','#ffb02e',4,16],3:['#8f4dff','#ff4fc6',1,0,.6],13:['#7a2bd6','#7a2bd6',0],4:['#25e6e0','#25e6e0',0,0,.5],5:['#ff2f92','#8f35ff',12],6:['#25e6e0','#ffffff',3,11],7:['#ffffff','#ffd9f1',0,0,.5],8:['#ff2f92','#ff2f92',0,0,.4],9:['#19d8ff','#8b5cff',7,0,1],10:['#ffffff','#ffffff',0,0,.6],11:['#ffffff','#ffe3f4',0,0,.3],12:['#ff4fc6','#ff4fc6',0,0,.4,.5]}},
 {line:'#ffc43a',mats:{0:['#b8714a','#8d4a3a',8],1:['#ff8a1f','#e0367a',11],2:['#ffc928','#ff8a1f',10],3:['#ff8a1f','#ff6a3a',1],13:['#ffc928','#ff4f6a',2,7],4:['#ffffff','#ffffff',0],5:['#5a35d8','#20d6c8',5,17],6:['#ffffff','#ff4f6a',3,14],7:['#20d6c8','#1696e8',1,0,.6],8:['#ffffff','#ffffff',0,0,.3],9:['#1c1440','#7a4dff',7,0,1],10:['#ffe98a','#ffc43a',0,0,1],11:['#2b1a6b','#2b1a6b',0,0,.7],12:['#20f0dc','#20f0dc',0,0,.5,.7]}}
];
// Standalone Kata mesh. Keep its palette independent of the three dancers.
const COACH={line:'#291334',mats:{
 0:['#ffce98','#df7b50',8],1:['#151429','#070818',11],
 2:['#ff740b','#db3d05',13],3:['#ff7810','#e84204',0],
 4:['#17459b','#0a2459',3,35],5:['#ff7810','#ef4d04',0],
 6:['#ffb925','#ed4f09',0],7:['#164093','#173473',0],8:['#eb4714','#ff970f',0]
}};
const hex=h=>{h=h.length===4?'#'+[...h.slice(1)].map(c=>c+c).join(''):h;return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)};

// ---------- worlds
const WORLDS=[
 {name:'Oasis',sky:0,floor:0,sun:[0,.35,-1],light:'#ffe0b8',shade:'#8a3fb0',fog:'#ff7fa6',far:46,rim:'#ff9ad0',tint:[1.05,.98,1.03],beams:['#ffd76a','#ff7ad0','#fff0c0'],sunAt:[0,4.4,-40]},
 {name:'Toits',sky:1,floor:1,sun:[.35,.8,.6],light:'#c9b8ff',shade:'#3a1f9c',fog:'#5a22b8',far:58,rim:'#38e8ff',tint:[1.02,1,1.08],beams:['#ff4fd0','#38e8ff','#9a5cff'],sunAt:[9,10.5,-46]},
 {name:'Galaxie',sky:2,floor:2,sun:[-.3,.7,.7],light:'#ffd0c0',shade:'#4a1690',fog:'#7a1470',far:60,rim:'#ff8a3a',tint:[1.06,1,1.03],beams:['#ff5a3a','#37e4ff','#ffd23a'],sunAt:[0,5.2,-38]},
 {name:'Canyon',sky:3,floor:3,sun:[-.45,.7,.6],light:'#ffe2c4',shade:'#4a2a86',fog:'#6a3f9c',far:70,rim:'#ffb070',tint:[1.03,1,1.04],beams:['#b48cff','#7fd0ff','#ff9ad0'],sunAt:[0,6.4,-34],quiet:true}
];
/** Collects static geometry. kind: 0 plain, 1 windows, 2 beat light, 3 speaker, 4 sway, 5 chaser, 6 screen, 7 equaliser, 8 crowd, 9 float, 10 mirror ball, 11 strata */
class Mesher{
 constructor(){this.v=[];this.i=[];this.m=[[0,0,0],[0,0,0,1],1]}
 at(p,q=[0,0,0,1],s=1,fn){const keep=this.m,[op,oq,os]=keep;this.m=[V3.add(op,Q.rot(oq,V3.mul(p,os))),Q.mul(oq,q),os*s];fn();this.m=keep;return this}
 vert(p,n,c,o){const [t,q,s]=this.m,w=V3.add(t,Q.rot(q,V3.mul(p,s))),m=Q.rot(q,n),k=o.kind||0;this.v.push(...w,...m,c[0],c[1],c[2],o.glow||0,k,o.phase??0,o.u??p[0]*s,o.w??p[1]*s);return this.v.length/14-1}
 quad(a,b,c,d,col,o={}){
  const n=V3.norm(V3.cross(V3.sub(b,a),V3.sub(d,a))),cs=Array.isArray(col[0])?col:[col,col,col,col],W=V3.len(V3.sub(b,a))*this.m[2],H=V3.len(V3.sub(d,a))*this.m[2];
  const k=[[a,0,0],[b,W,0],[c,W,H],[d,0,H]].map(([p,u,w],i)=>this.vert(p,n,cs[i],{...o,u,w}));this.i.push(k[0],k[1],k[2],k[0],k[2],k[3])
 }
 box(x,y,z,w,h,d,col,o={}){ // y is the base
  const c=hex(col),top=o.top?hex(o.top):c,t=o.taper??1,X=w/2,Z=d/2,p=[[-X,0,-Z],[X,0,-Z],[X,0,Z],[-X,0,Z],[-X*t,h,-Z*t],[X*t,h,-Z*t],[X*t,h,Z*t],[-X*t,h,Z*t]];
  this.at([x,y,z],Q.euler((o.rx||0),(o.ry||0),(o.rz||0)),1,()=>{const s=[c,c,top,top];
   this.quad(p[3],p[2],p[6],p[7],s,o);this.quad(p[2],p[1],p[5],p[6],s,o);this.quad(p[1],p[0],p[4],p[5],s,o);this.quad(p[0],p[3],p[7],p[4],s,o);
   this.quad(p[7],p[6],p[5],p[4],top,{...o,kind:o.kind===1?0:o.kind})})
 }
 /** Surface of revolution around y. profile: [radius, height, colour?] */
 lathe(x,y,z,profile,col,o={}){
  const seg=o.seg||16,base=hex(col);
  this.at([x,y,z],Q.euler(o.rx||0,o.ry||0,o.rz||0),o.s||1,()=>{
   for(let k=0;k<profile.length-1;k++){
    const [r0,h0,c0]=profile[k],[r1,h1]=profile[k+1],c=c0?hex(c0):base,n=V3.norm([h1-h0,r0-r1,0]),row=[];
    for(let j=0;j<=seg;j++){const a=j/seg*2*Math.PI,s=Math.sin(a),e=Math.cos(a),nn=[n[0]*s,n[1],n[0]*e];row.push([this.vert([r0*s,h0,r0*e],nn,c,{...o,u:j/seg*8,w:h0}),this.vert([r1*s,h1,r1*e],nn,c,{...o,u:j/seg*8,w:h1})])}
    for(let j=0;j<seg;j++)this.i.push(row[j][0],row[j+1][0],row[j+1][1],row[j][0],row[j+1][1],row[j][1])
   }
  })
 }
 sphere(x,y,z,r,col,o={}){const n=o.rings||9,p=[];for(let j=0;j<=n;j++){const a=-Math.PI/2+Math.PI*j/n;p.push([Math.cos(a)*r*(o.wide||1),Math.sin(a)*r,o.bands&&o.bands[j%o.bands.length]])}this.lathe(x,y,z,p,col,o)}
 /** Tube along a list of points */
 tube(pts,r,col,o={}){
  const c=hex(col),seg=o.seg||6;let prev=null;
  pts.forEach((p,k)=>{
   const d=V3.norm(V3.sub(pts[Math.min(k+1,pts.length-1)],pts[Math.max(k-1,0)])),a=V3.norm(V3.cross(d,Math.abs(d[1])>.9?[1,0,0]:[0,1,0])),b=V3.cross(d,a),R=typeof r==='function'?r(k/(pts.length-1)):r,ring=[];
   for(let j=0;j<=seg;j++){const t=j/seg*2*Math.PI,n=V3.add(V3.mul(a,Math.cos(t)),V3.mul(b,Math.sin(t)));ring.push(this.vert(V3.mad(p,n,R),n,c,{...o,phase:o.run?(k/o.run)%1:o.phase,u:k,w:j}))}
   if(prev)for(let j=0;j<seg;j++)this.i.push(prev[j],prev[j+1],ring[j+1],prev[j],ring[j+1],ring[j]);prev=ring
  })
 }
 arch(x,y,z,R,r,col,o={}){const p=[],n=o.steps||36,a0=o.from??0,a1=o.to??Math.PI;for(let j=0;j<=n;j++){const a=a0+(a1-a0)*j/n;p.push([x+Math.cos(a)*R*(o.wide||1),y+Math.sin(a)*R,z])}this.tube(p,r,col,o)}
 palm(x,z,h,lean,s=1){
  const pts=[];for(let j=0;j<=9;j++){const t=j/9;pts.push([x+lean*t*t,h*t,z])}
  this.tube(pts,t=>(.20-.09*t)*s,'#8a2f7e',{seg:7,kind:0});
  for(let j=0;j<11;j++){
   const a=j/11*2*Math.PI+.3,L=(1.9+.4*(j%3))*s,top=pts[9],c0=hex(j%2?'#ff4f9e':'#c22fb0'),c1=hex('#ffb35a'),spine=[];
   for(let k=0;k<=6;k++){const t=k/6;spine.push([top[0]+Math.cos(a)*L*t,top[1]+(.62*Math.sin(t*2.1)-1.15*t*t)*s,top[2]+Math.sin(a)*L*t])}
   for(let k=0;k<6;k++)for(const side of [-1,1]){const w=t=>Math.sin(Math.min(1,t*1.15+.12)*Math.PI)*.30*s,n=[-Math.sin(a)*side,-.55,Math.cos(a)*side],q=(p,t)=>V3.mad(p,n,w(t)),A=spine[k],B=spine[k+1],o={kind:4,phase:j/11};
    this.quad(...(side>0?[A,q(A,k/6),q(B,(k+1)/6),B]:[A,B,q(B,(k+1)/6),q(A,k/6)]),side>0?[c0,c0,V3.mix(c0,c1,.4),V3.mix(c0,c1,.6)]:[c0,V3.mix(c0,c1,.6),V3.mix(c0,c1,.4),c0],o)}
  }
 }
 speakers(x,z,ry,n,body,ring){
  for(let k=0;k<n;k++)this.at([x,k*1.06,z],Q.axis(0,1,0,ry+(k%2?.05:-.04)),1-k*.06,()=>{
   this.box(0,0,0,1.25,1.04,.9,body,{top:body});
   for(const [cx,cy,r] of [[0,.40,.34],[-.36,.86,.12],[.36,.86,.12]]){
    this.lathe(cx,cy,.45,[[r*1.14,0,ring],[r*1.14,.05,ring],[r*.96,.06,'#fff4d0'],[r*.9,.02,'#2a1152']],ring,{rx:Math.PI/2,seg:20,glow:.35,kind:2});
    this.lathe(cx,cy,.46,[[r*.9,.0,'#3b1a72'],[r*.35,-.10,'#3b1a72'],[r*.34,-.06,ring],[.001,.03,ring]],ring,{rx:Math.PI/2,seg:20,kind:3,phase:cx?.5:0})
   }})
 }
}
function buildWorld(n){
 const m=new Mesher(),rand=(s=>()=>((s=Math.imul(s,1103515245)+12345&0x7fffffff)/0x7fffffff))(77+n);
 const bulbs=(pts,cols,r=.05,kind=5)=>pts.forEach((p,i)=>m.sphere(...p,r,cols[i%cols.length],{rings:4,seg:6,glow:1,kind,phase:(i%4)/4}));
 if(n===0){
  // Layered dunes, each ridge lit from behind by the sun
  for(const [z,h,a,b,f] of [[-33,3.0,'#ff6d97','#ffb27a',.16],[-25,2.1,'#e0438f','#ff8f86',.23],[-18,1.3,'#b52f97','#ff6f93',.31]]){
   const A=hex(a),B=hex(b);for(let j=0;j<52;j++){const X=k=>-34+k*68/52,H=k=>h*(.55+.32*Math.sin(X(k)*f+z)+.22*Math.sin(X(k)*f*2.3+z*2))*(.45+.55*Math.min(1,Math.abs(X(k))/11));m.quad([X(j),-1.4,z+2.5],[X(j+1),-1.4,z+2.5],[X(j+1),H(j+1),z],[X(j),H(j),z],[A,A,B,B])}}
  // Mesas and a stone arch
  for(const [x,z,w,h] of [[-15,-28,6,6.8],[-20,-24,5,4.6],[16,-29,5.5,6.2],[21.5,-25,6,4.4]]){m.lathe(x,-1,z,[[w*.62,0,'#8f2f9e'],[w*.50,h*.42,'#c23c98'],[w*.46,h*.46,'#f0609a'],[w*.42,h*.86,'#ff8a93'],[w*.40,h*.9,'#ffb78e'],[.01,h*.93]],'#c23c98',{seg:9})}
  // Framing: banded totem columns with garlands of bulbs
  for(const s of [-1,1]){
   for(const [x,z,k] of [[3.75,-1.5,.92],[6.6,-5.2,1.12]]){
    const b=['#ff4f7e','#ffb42e','#25d8cf','#7a35d8'],p=[];for(let j=0;j<9;j++)p.push([(j%2?.36:.42)*k,j*.52*k,b[j%4]],[(j%2?.36:.42)*k,(j+1)*.52*k-.03,b[j%4]]);
    m.lathe(s*x,0,z,[[.62*k,-.1,'#5a1f8a'],[.62*k,.02,'#5a1f8a'],...p,[.6*k,4.8*k,'#ffd24a'],[.66*k,5.0*k,'#ffd24a'],[.01,5.05*k]],'#ff4f7e',{seg:14});
    for(let j=0;j<3;j++)m.sphere(s*x,(1.05+j*1.05)*k,z+.40*k,.11*k,'#fff3b0',{rings:5,seg:8,glow:1,kind:5,phase:j/3})}
   m.palm(s*7.6,-8,5.4,s*1.1,1.25);m.palm(s*10.6,-12,6.6,-s*1.2,1.4);m.palm(s*5.4,-13.5,4.3,s*.7,1.0);
   m.speakers(s*4.7,-5.4,-s*.42,3,'#5b22a8','#ff4f9e');
   m.box(s*4.2,0,.35,.9,.62,.7,'#d9486f',{top:'#ff8f6a',ry:s*.3});m.box(s*4.35,.62,.3,.55,.42,.5,'#ff9d3a',{top:'#ffd24a',ry:-s*.2})
   // Cacti
   for(const [x,z,h] of [[8.4,-4.8,1.7],[11.5,-9,2.4]]){m.tube([[s*x,0,z],[s*x,h*.5,z],[s*x,h,z],[s*x,h+.12,z]],t=>t>.95?.05:.24,'#1fae9c',{seg:8});for(const e of [-1,1])m.tube([[s*x,h*.42,z],[s*x+e*.45,h*.46,z],[s*x+e*.5,h*.8,z],[s*x+e*.5,h*.85,z]],t=>t>.95?.03:.13,'#25c7ab',{seg:7})}
  }
  // Garlands
  for(const [z,y,x] of [[-1.5,4.35,3.75],[-5.2,5.3,6.6]]){const pts=[];for(let j=0;j<=26;j++){const t=j/26*2-1;pts.push([t*x,y-1.0*(1-t*t),z])}m.tube(pts,.012,'#5a1f8a',{seg:4});bulbs(pts.filter((_,i)=>i%2),['#fff0a0','#ff8ac8','#9af6ff'],.075)}
  // Hot-air balloons
  for(const [x,y,z,s,b] of [[-8.5,7.6,-22,1.5,['#ff4f7e','#ffd24a']],[9.8,8.8,-26,1.9,['#25d8cf','#fff0d0']],[-13.5,10.5,-31,1.6,['#9a4dff','#ff9d3a']]]){
   m.lathe(x,y,z,[[.22,-1.5,b[0]],[.62,-.95,b[1]],[1.0,-.3,b[0]],[1.12,.25,b[1]],[1.0,.75,b[0]],[.62,1.15,b[1]],[.01,1.32]],b[0],{seg:14,s,kind:9,phase:x*.1%1});m.box(x,y-2.0*s-.3,z,.4*s,.32*s,.4*s,'#8a3f2f',{kind:9,phase:x*.1%1})}
 }else if(n===3){
  // Canyon of layered rock, cut-out planes like a painted cel
  const mesa=(x,z,w,h,a,b,seg=8)=>{const p=[[w*1.25,-2,a]];for(let k=0;k<6;k++){const f=k/6,q=w*(1.0-.24*f+.09*(k%2));p.push([q,h*f,k%2?b:a],[q*.97,h*(f+.15),k%2?b:a])}p.push([w*.74,h,'#ffbe86'],[.01,h*1.01]);m.lathe(x,0,z,p,a,{seg,kind:11,phase:rand(),ry:rand()*3})};
  for(const [x,z,w,h] of [[-17,-30,4.6,8.5],[-10.5,-36,3.2,6.2],[11,-35,3.4,7],[18,-29,4.8,9.4],[-24,-24,4.2,6.6],[25,-24,4.4,6.0]])mesa(x,z,w,h,'#7a3f8e','#a2538f');
  for(const [x,z,w,h] of [[-10.2,-15,1.9,5.6],[-13.6,-12,1.5,3.4],[10.8,-14.5,2.0,6.4],[14.2,-11,1.6,3.0],[-7.4,-20,1.2,3.6],[7.8,-21,1.1,3.0]])mesa(x,z,w,h,'#c4566a','#e87a62');
  for(let k=0;k<46;k++){const s=k%2?1:-1,x=s*(4.6+rand()*9),z=-10+rand()*9.5,q=.16+rand()*rand()*.95;m.sphere(x,q*.22,z,q,['#b8506e','#d9695f','#8f4590'][k%3],{rings:4,seg:6,kind:11,phase:rand()})}
  m.tube(Array.from({length:15},(_,k)=>{const a=k/14*Math.PI;return [-8.2-Math.cos(a)*2.1,Math.sin(a)*3.9-.2,-10.5]}),t=>.62-.16*Math.sin(t*3.14),'#d9695f',{seg:7,kind:11})
 }else if(n===1){
  // Skyline
  for(let row=0;row<3;row++)for(let j=0;j<17;j++){const z=-17-row*9,x=(j-8)*(3.0+row*.9)+rand()*.8,h=(3.4+rand()*5.6+row*2.6)*(Math.abs(j-8)<2?.55:1),w=2.0+rand()*1.1,c=['#2c1688','#3a1899','#241074','#4a1c9e'][j%4];
   m.box(x,-6,z,w,h+6,w,c,{kind:1,phase:rand(),top:row?'#7a2fd0':'#5a26b8'});if(j%3===0)m.box(x,h,z,w*.5,.7,w*.5,'#4a1c9e');if(j%4===1){m.tube([[x,h,z],[x,h+2,z]],.04,'#ff4fd0',{seg:4});m.sphere(x,h+2,z,.14,'#ff5a7a',{rings:4,seg:6,glow:1,kind:2})}}
  // Neon signs
  const neon=(pts,x,y,z,s,col,ph)=>{m.tube([...pts,pts[0],pts[1]].map(([a,b])=>[x+a*s,y+b*s,z]),.055,col,{seg:6,glow:1,kind:2,phase:ph})},star=Array.from({length:10},(_,i)=>{const a=i*Math.PI/5,r=i%2?.42:1;return [Math.sin(a)*r,Math.cos(a)*r]}),bolt=[[-.1,1],[.5,1],[.18,.25],[.6,.25],[-.3,-1],[-.02,-.1],[-.45,-.1]],heart=Array.from({length:22},(_,i)=>{const t=i/22*2*Math.PI;return [Math.sin(t)**3,(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/16]});
  for(const s of [-1,1]){
   m.box(s*6.6,0,-7,3.4,6.6,.5,'#2a1280',{ry:-s*.35,top:'#5a26b8'});m.at([s*6.45,3.9,-6.6],Q.axis(0,1,0,-s*.35),1,()=>{neon(s<0?star:heart,0,.6,0,1.05,s<0?'#ffe14a':'#ff4fa0',0);neon(s<0?star:heart,0,.6,.02,.72,s<0?'#ff7ad0':'#ffd0f0',.5);for(let k=0;k<3;k++)m.tube([[-1.3,-1.1-k*.3,0],[1.3,-1.1-k*.3,0]],.045,['#38e8ff','#9a5cff','#ff4fd0'][k],{seg:5,glow:1,kind:5,phase:k/3})});
   m.speakers(s*4.9,-5.0,-s*.45,2,'#331795','#38e8ff');
   for(let k=0;k<7;k++)m.box(s*(5.0+k*.36),0,-1.7-k*.3,.24,2.7,.24,'#ff4fd0',{top:'#38e8ff',glow:.9,kind:7,phase:k/7});
   m.at([s*4.7,0,.4],Q.axis(0,1,0,-s*.5),1,()=>{m.box(0,0,0,1.1,.8,.6,'#3a1899',{top:'#6a35d8'});neon(bolt,0,.42,.32,.28,'#ffe14a',.5)})
  }
  // Railing with lights
  for(const y of [.55,1.05])m.tube([[-13,y,-8.6],[13,y,-8.6]],.05,'#38e8ff',{seg:6,glow:.8,kind:2});const r=[];for(let j=-16;j<=16;j++){m.box(j*.8,0,-8.6,.07,1.1,.07,'#7a4dff');r.push([j*.8,1.13,-8.6])}bulbs(r,['#ff4fd0','#fff','#38e8ff'],.075);
  // Mirror ball
  m.tube([[0,9,-4.6],[0,5.3,-4.6]],.03,'#9a8cff',{seg:4});
  for(let a=0;a<14;a++)for(let b=0;b<24;b++){const P=(i,k)=>{const t=-Math.PI/2+Math.PI*i/14,u=2*Math.PI*k/24;return [Math.cos(t)*Math.sin(u)*.82,4.55+Math.sin(t)*.82,-4.6+Math.cos(t)*Math.cos(u)*.82]},c=hex(['#e8f6ff','#ff9ae6','#8fe9ff','#b79aff'][(a*7+b*5)%4]);m.quad(P(a,b),P(a,b+1),P(a+1,b+1),P(a+1,b),c,{kind:10,phase:((a*37+b*61)%97)/97,glow:.25})}
 }else{
  // Tunnel of light arches
  const cols=['#ff5a3a','#ffd23a','#37e4ff','#ff4fb0','#9a5cff'];
  for(let k=0;k<7;k++){const z=-5.5-k*3.1,R=5.6+k*.55;m.arch(0,-.4,z,R,.24,'#38148a',{steps:40,wide:1.32,seg:8});m.arch(0,-.4,z+.26,R,.075,cols[k%5],{steps:40,wide:1.32,seg:6,glow:1,kind:5,phase:k/7})}
  // Side screens, trusses and flame pots
  for(const s of [-1,1]){
   m.at([s*6.6,.7,-5.6],Q.axis(0,1,0,-s*.50),1,()=>{m.box(0,-.1,-.12,3.5,3.7,.16,'#2a1060');m.quad([-1.62,.05,0],[1.62,.05,0],[1.62,3.45,0],[-1.62,3.45,0],hex('#ff5a7a'),{kind:6,phase:s<0?0:.5,glow:.45})});
   m.speakers(s*4.3,-4.4,-s*.45,2,'#3a1290','#ffd23a');
   for(const [x,z] of [[2.75,-3.2],[4.75,-.6]])m.lathe(s*x,0,z,[[.30,0,'#4a1a9a'],[.24,.30,'#ff5a3a'],[.30,.34,'#ffd23a'],[.24,.36,'#fff0b0']],'#4a1a9a',{seg:12,glow:.3,kind:2});
   const t=[];for(let k=0;k<=10;k++)t.push([s*(7.6-k*.35),k*.62,-1.5-k*.3]);m.tube(t,.09,'#6a35d8',{seg:5});bulbs(t.slice(1),['#ffd23a','#37e4ff'],.085)
  }
  // Crowd with glow sticks
  for(let k=0;k<150;k++){const row=k%5,s=k%2?1:-1,x=s*(6.2+row*1.0+rand()*.7),z=-9.2+rand()*7.4+row*.3,y=row*.40-.35,ph=rand(),h=.75+rand()*.3,c=['#4a1a9a','#6a2ab8','#35107a'][k%3];
   m.lathe(x,y,z,[[.23,0],[.20,h],[.01,h+.08]],c,{seg:7,kind:8,phase:ph});m.sphere(x,y+h+.20,z,.17,c,{rings:5,seg:7,kind:8,phase:ph});if(k%3!==2)m.tube([[x+.24,y+h+.15,z+.1],[x+.32,y+h+.72,z+.1]],.035,cols[k%5],{seg:5,glow:1,kind:8,phase:ph})}
  // Asteroids
  for(let k=0;k<16;k++)m.sphere((rand()-.5)*34,4+rand()*9,-26-rand()*8,.25+rand()*.5,['#8a3fc0','#c2499a','#5a35b8'][k%3],{rings:4,seg:6,kind:9,phase:rand()})
 }
 return m
}

// ---------- shaders
const GLSL='#version 300 es\nprecision highp float;precision highp int;\n',NOISE=`
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;
const SHADER={
 dancer:[`uniform mat4 uVP;uniform vec4 uBones[108];uniform int uMode;uniform vec2 uRes;uniform vec3 uSun;uniform float uLine,uGold;
layout(location=0)in vec4 aPos;layout(location=1)in vec4 aNor;layout(location=2)in uvec4 aIdx;layout(location=3)in vec4 aWgt;
out vec3 vN,vW,vR;out float vAO;flat out int vM;
void main(){vec3 r=aPos.xyz*(32767./16000.);if(uGold>0. && int(aNor.w*127.+.5)==1){
  float lift=smoothstep(.115,.27,abs(r.x));
  r.y+=uGold*(lift*.17+max(0.,r.y-1.68)*.48);
  r.x*=1.-.26*uGold*lift;
 }
 vec4 p=vec4(r,1.);vec3 n=aNor.xyz;vec3 P=vec3(0),N=vec3(0);
 for(int k=0;k<4;k++){float w=aWgt[k];if(w<=0.)continue;int b=int(aIdx[k])*3;vec4 a=uBones[b],c=uBones[b+1],d=uBones[b+2];P+=w*vec3(dot(a,p),dot(c,p),dot(d,p));N+=w*vec3(dot(a.xyz,n),dot(c.xyz,n),dot(d.xyz,n));}
 N=normalize(N);vR=r;vN=N;vW=P;vAO=aPos.w;vM=int(aNor.w*127.+.5);
 if(uMode==2){float y=max(P.y,0.);P=vec3(P.x-uSun.x*y*.55,.012,P.z+.62*y);} // shadow falls towards the players
 if(uMode==3)P.y=-P.y;
 gl_Position=uVP*vec4(P,1.);
 if(uMode==1){vec4 c=uVP*vec4(P+N*.02,1.);vec2 d=(c.xy/c.w-gl_Position.xy/gl_Position.w)*uRes;gl_Position.xy+=d/max(length(d),.001)*uLine/uRes*2.*gl_Position.w;}
}`,`uniform int uMode;uniform vec3 uEye,uSun,uLight,uShade,uRim,uLineCol;uniform vec4 uMat[48];uniform float uGi,uGold;uniform float uBeat,uFlash,uTime;
in vec3 vN,vW,vR;in float vAO;flat in int vM;out vec4 o;
float star(vec2 p,float r){float a=atan(p.x,p.y),k=6.28318/5.;a=mod(a+k*.5,k)-k*.5;vec2 q=length(p)*vec2(cos(a),abs(sin(a)));return dot(q,normalize(vec2(.62,.78)))-r*.62;}
void main(){
 if(uMode==1){o=vec4(uLineCol,.42+.5*uFlash);return;}
 if(uMode==2){o=vec4(uShade*.22,.52);return;}
 int k=vM*3;vec3 A=uMat[k].rgb,B=uMat[k+1].rgb,c=A;vec4 m=uMat[k+2];int p=int(m.x+.5);float s=m.y,gloss=m.z,glow=m.w;vec3 r=vR;
 vec3 N=normalize(vN),E=normalize(uEye-vW);if(uMode==3)E.y=-E.y;float ny=N.y,nv=max(dot(N,E),0.);
 if(p==1)c=mix(B,A,smoothstep(.95,1.35,r.y)+smoothstep(.16,.02,r.y));
 else if(p==2)c=mix(A,B,smoothstep(-.12,.12,sin(abs(r.x)*s*6.28)));
 else if(p==3)c=mix(A,B,smoothstep(-.12,.12,sin(r.y*s*6.28)));
 else if(p==4){float z=r.y+abs(fract(r.x*7.)-.5)*.09;c=mix(A,B,smoothstep(-.1,.1,sin(z*s*6.28)));}
 else if(p==5){vec2 g=vec2(atan(r.z,abs(r.x)-.1)*1.1,r.y*s);g.x+=step(1.,mod(g.y,2.))*.5;vec2 f=fract(g*vec2(1.,1.))-.5;c=mix(B,A,smoothstep(.20,.26,length(f*vec2(.9,1.))));}
 else if(p==6){float q=smoothstep(.008,.0,abs(abs(r.z+.0)-.020)-.009)*step(.1,abs(r.x));c=mix(A,B,q);c=mix(c,B,smoothstep(.185,.18,r.y)*step(.12,r.y));}
 else if(p==9){c=mix(A,B,smoothstep(1.25,.95,r.y));if(r.z>0.)c=mix(vec3(1.,.25,.6),c,smoothstep(0.,.006,star(vec2(r.x,r.y-1.16),.052)));}
 else if(p==10){c=mix(A,B,smoothstep(1.22,.88,r.y));if(r.z>0.){vec2 q=vec2(r.x,r.y-1.085)/.085;float t=q.y>0.?abs(q.x-.30*q.y+.05)-.30*(1.-.55*q.y):abs(q.x-.35*q.y-.05)-.34*(1.+.95*q.y);t=max(t,abs(q.y)-1.);c=mix(vec3(.36,.2,.86),c,smoothstep(-.02,.05,t));}}
 else if(p==11){float d=smoothstep(1.35,1.78,r.y);c=mix(B,A,d);c*=.90+.16*sin(atan(r.x,r.z+.05)*26.+r.y*20.);}
 else if(p==12){float a=atan(r.x,r.z);c=mix(A,B,smoothstep(.97,.76,r.y));c=mix(c,vec3(1.,.88,.3),smoothstep(.012,.004,abs(r.y-.765)));c*=.94+.10*sin(a*11.);}
 else if(p==8&&r.y>1.36&&r.z>0.&&abs(r.x)<.11){ // smile, cheeks
  vec2 q=vec2(r.x,r.y-1.487);float w=.036;float up=-.004+q.x*q.x*4.5,lo=up-.021*(1.-q.x*q.x/(w*w));
  float mouth=smoothstep(0.,.0025,up-q.y)*smoothstep(0.,.0025,q.y-lo)*step(abs(q.x),w);
  float cheek=smoothstep(.026,.004,length(vec2(abs(r.x)-.064,r.y-1.508)));c=mix(c,vec3(1.,.36,.48),cheek*.40);
  c=mix(c,mix(vec3(.45,.04,.22),vec3(1.),step(up-.008,q.y)),mouth);}
 if(uGold>=0.){
  if(vM==1){
   float band=smoothstep(-.55,.65,dot(N,normalize(vec3(-.6,.6,.35))));
   c=mix(c,mix(vec3(1.,.58,.014),vec3(1.,.96,.21),band),uGold);
   glow=.22*uGold;
  }
  if(vM==0&&r.z>.076&&r.y>1.515&&r.y<1.589){
   vec2 e=vec2(abs(r.x)-.046,r.y-1.55);
   float lid=e.y-e.x*.38;
   float border=max(abs(e.x)-.035,max(lid-.012,-e.y-.021));
   if(border<.003)c=border<0.?vec3(1.,.98,.93):vec3(.055,.025,.02);
   if(length((e+vec2(.009,.004))*vec2(1.,.67))<.010)c=mix(vec3(.02),vec3(.01,.47,.42),uGold);
   if(abs(e.x)<.039&&abs(lid-.022)<.005)c=mix(vec3(.04,.02,.02),vec3(.75,.35,.03),uGold);
  }
  if(p==13&&r.z>.01){
   float collar=abs(r.x)-.44*(r.y-1.105);
   if(collar<0.)c=vec3(.03,.13,.42);
   else if(collar<.009)c=vec3(.82,.19,.01);
   else if(collar<.022)c=vec3(1.,.62,.08);
   vec2 badgeXY=(r.xy-vec2(.084,1.193))/.043;
   if(length(badgeXY)<1.){
    bool mark=abs(badgeXY.x)<.08|| (abs(badgeXY.x)<.5&&(abs(abs(badgeXY.y)-.30)<.075||abs(badgeXY.y)<.06)) || (abs(abs(badgeXY.x)-.44)<.065&&abs(badgeXY.y)<.30);
    c=length(badgeXY)>.82||mark?vec3(.03,.02,.06):vec3(1.,.97,.84);
   }
  }
 }
 // Apply the kata palette to the unposed body, so raised limbs stay dressed.
 if(uGi>.5 && r.y<1.36 && p!=8){
  bool trim=r.y<.18||abs(r.y-.88)<.052||abs(r.x)>.43;
  c=trim?vec3(.055,.16,.51):vec3(1.,.38,.035);
  gloss=.05;glow=0.;
 }
 float d=dot(N,uSun),lit=smoothstep(-.18,.34,d);float ao=mix(.50,1.,vAO);
 vec3 shade=c*mix(uShade*1.25+.18,vec3(1.),.42);
 vec3 col=mix(shade,c*(uLight*.30+.70),lit*mix(.55,1.,vAO))*mix(vec3(ao)*mix(uShade+.35,vec3(1.),ao),vec3(1.),.45);
 if(p==8)col=mix(col,B*uLight,(1.-lit)*.45);
 float rim=pow(1.-nv,2.6)*(.55+.45*ny);col+=uRim*rim*.60;
 vec3 H=normalize(uSun+E);col+=gloss*(pow(max(dot(N,H),0.),46.)*.75+pow(1.-nv,4.)*.35);
 if(p==7){float v=clamp((r.y-1.50)/.105,0.,1.);col=mix(B,A,v)*.95;float g=fract(uTime*.23)*1.6-.3;float t=(r.x+r.y*.7-1.08)*3.2;col+=vec3(1.)*(smoothstep(.10,.0,abs(t-g))*.75+smoothstep(.018,.0,abs(r.y-1.572-r.x*.12))*.35);glow=.22;}
 col+=c*glow*(.35+.45*uBeat)+uLineCol*uFlash*.30;
 o=vec4(col,clamp(glow*.6+rim*.22+uFlash*.12,0.,1.));
 if(uMode==3)o=vec4(col,smoothstep(1.9,.1,vW.y));
}`],
 world:[`uniform mat4 uVP;uniform float uBeat,uTime,uPulse;
layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNor;layout(location=2)in vec4 aCol;layout(location=3)in vec4 aEx;
out vec3 vN,vW;out vec4 vC,vE;
void main(){vec3 p=aPos;int k=int(aEx.x+.5);float ph=aEx.y;
 if(k==3)p+=aNor*0.+vec3(0.,0.,1.)*uPulse*.055*(1.-ph);
 if(k==4){float h=max(p.y-2.,0.);p.x+=sin(uTime*1.3+ph*6.28+p.z)*.05*h;p.y+=sin(uTime*2.1+ph*9.)*.035*h+uPulse*.05;}
 if(k==7){float e=.25+.75*abs(sin(uBeat*3.14159*(.5+floor(ph*7.+.5)*.25)+ph*19.))*(.55+.45*uPulse);p.y*=e;}
 if(k==8){p.y+=abs(sin(uBeat*3.14159+ph*.9))*.24;p.x+=sin(uBeat*1.5708+ph*6.)*.10*(p.y+.3);}
 if(k==9)p.y+=sin(uTime*.5+ph*6.28)*.45;
 vN=aNor;vW=p;vC=aCol;vE=aEx;gl_Position=uVP*vec4(p,1.);}`,NOISE+`
uniform vec3 uEye,uSun,uLight,uShade,uFog,uRim;uniform float uBeat,uTime,uPulse,uFar,uFlash;in vec3 vN,vW;in vec4 vC,vE;out vec4 o;
void main(){vec3 N=normalize(vN),E=normalize(uEye-vW);if(dot(N,E)<0.&&int(vE.x+.5)==4)N=-N;vec3 c=vC.rgb;float g=vC.a;int k=int(vE.x+.5);float ph=vE.y;
 float d=dot(N,uSun)*.5+.5;float dist=length(uEye-vW);
 vec3 col=c*mix(uShade*1.1+.12,uLight*1.08,smoothstep(.15,.85,d));col+=uRim*pow(1.-abs(dot(N,E)),3.)*.35*(1.-min(1.,g));
 float a=0.;
 if(k==1){vec2 q=vE.zw*vec2(2.6,2.1);vec2 f=fract(q),i=floor(q);float on=step(.45,hash(i+ph*91.));float tw=step(.92,hash(i+floor(uBeat*.5)+ph*17.));float w=step(.22,f.x)*step(f.x,.78)*step(.25,f.y)*step(f.y,.80)*step(.4,vE.w);vec3 wc=mix(vec3(1.,.82,.45),mix(vec3(1.,.35,.8),vec3(.3,.9,1.),step(.5,hash(i.yx+ph))),step(.45,hash(i+3.)));float l=w*max(on*.8,tw*1.3);col=mix(col,wc,clamp(l,0.,1.));a=l*.40;}
 else if(k==5){float t=fract(uBeat*.5-ph);float l=.30+.95*pow(1.-t,2.2);col=c*(.55+l*.9)+.25*l;a=g*l*.85;}
 else if(k==6){vec2 q=vE.zw;float b=floor(q.x*4.)/4.;float h=.25+.75*abs(sin(b*7.+uBeat*3.1416+ph*9.))*(.5+.5*uPulse);vec2 z=fract(q*vec2(4.,7.));float cell=step(.12,z.x)*step(.14,z.y);float bar=step(q.y/3.4,h);float ring=smoothstep(.10,.0,abs(length((q-vec2(1.62,1.7)))-fract(uBeat*.5)*2.6)-.04);
  vec3 hot=mix(vec3(1.,.25,.35),vec3(1.,.85,.2),q.y/3.4);float sel=step(1.,mod(floor(uBeat/8.)+ph*2.,2.));vec3 A=hot*bar*cell,B=mix(vec3(.15,.8,1.),vec3(1.,.3,.75),q.x/3.3)*ring*1.4+vec3(.25,.05,.45);col=mix(A+vec3(.14,.03,.26),B,sel)*1.05;a=max(bar*cell*(1.-sel),ring*sel)*.5;}
 else if(k==11){float l=floor(smoothstep(.10,.92,d)*3.99)/3.;float st=noise(vec2(vW.y*3.4+ph*9.,floor(atan(vN.x,vN.z)*2.)));c*=.80+.34*step(.52,st);col=c*mix(uShade*1.25+.10,uLight*1.12,l);col+=uRim*pow(1.-abs(dot(N,E)),2.2)*.45;}
 else if(k==10){float t=pow(max(0.,sin(uTime*1.4+ph*40.)),18.);col=c*(.45+.55*d)+t*1.5;a=.10+t*.9;}
 else if(g>0.){float l=k==2?.55+.6*pow(.5+.5*cos(6.28318*(uBeat+ph)),2.):.9;col=mix(col,c*(.7+.6*l),g);a=g*l*.72;}
 float f=clamp((dist-9.)/uFar,0.,1.);f=pow(f,1.25)*(1.-.6*a);col=mix(col,uFog,f*.82);
 o=vec4(col*(1.+uFlash*.12),clamp(a,0.,1.));}`],
 sky:[`out vec2 vP;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vP=p;gl_Position=vec4(p,.9999,1.);}`,NOISE+`
uniform mat4 uInv;uniform vec3 uEye,uSunAt;uniform int uSky;uniform float uTime,uBeat,uPulse,uMood,uStorm;in vec2 vP;out vec4 o;
void main(){vec4 f=uInv*vec4(vP,1.,1.);vec3 d=normalize(f.xyz/f.w-uEye),s=normalize(uSunAt-uEye);float y=d.y;float ang=acos(clamp(dot(d,s),-1.,1.));vec3 c;float a=0.;
 vec3 sx=normalize(cross(vec3(0,1,0),s)),sy=cross(s,sx);vec2 q=vec2(dot(d,sx),dot(d,sy));float th=atan(q.y,q.x);
 if(uSky==0){c=mix(vec3(1.,.62,.45),vec3(1.,.32,.58),smoothstep(-.02,.14,y));c=mix(c,vec3(.58,.20,.80),smoothstep(.10,.32,y));c=mix(c,vec3(.22,.16,.78),smoothstep(.26,.62,y));
  float ray=smoothstep(.35,.9,sin(th*14.+uTime*.12)*.5+.5);c+=vec3(1.,.55,.45)*ray*.20*exp(-ang*2.2);
  float cl=noise(vec2(d.x*5.+uTime*.012,y*17.))*.6+noise(vec2(d.x*11.-uTime*.02,y*34.))*.4;c=mix(c,vec3(1.,.80,.72),smoothstep(.56,.80,cl)*smoothstep(.04,.14,y)*smoothstep(.52,.22,y)*.55);
  float R=.150+uPulse*.003;float disc=smoothstep(R,R-.004,ang);c+=vec3(1.,.50,.30)*exp(-max(ang-R,0.)*7.)*.42;c=mix(c,mix(vec3(1.,.74,.36),vec3(1.,.96,.72),smoothstep(-.12,.12,q.y)),disc);a=disc*.42+exp(-max(ang-R,0.)*9.)*.10;}
 else if(uSky==1){c=mix(vec3(.95,.25,.72),vec3(.46,.14,.78),smoothstep(-.05,.16,y));c=mix(c,vec3(.13,.07,.46),smoothstep(.12,.55,y));
  vec2 g=vec2(atan(d.x,-d.z),y)*46.;vec2 i=floor(g);float h=hash(i);float st=smoothstep(.10,.0,length(fract(g)-.5-(vec2(hash(i+1.),hash(i+2.))-.5)*.6))*step(.80,h)*(.5+.5*sin(uTime*2.+h*60.));c+=st*smoothstep(.1,.3,y);a+=st*.4;
  float R=.115;float disc=smoothstep(R,R-.004,ang);float cr=noise(q*34.)*.5+noise(q*80.)*.25;c+=vec3(1.,.5,.95)*exp(-max(ang-R,0.)*9.)*.42;c=mix(c,mix(vec3(1.,.78,.95),vec3(1.,.95,.98),smoothstep(.2,.6,cr)),disc);a+=disc*.35;
  float cl=noise(vec2(d.x*6.+uTime*.02,y*22.));c=mix(c,vec3(1.,.42,.85),smoothstep(.55,.9,cl)*smoothstep(.02,.10,y)*smoothstep(.36,.16,y)*.45);}
 else if(uSky==3){ // painted storm that turns into dawn (uMood)
  vec3 n0=mix(vec3(.86,.36,.62),vec3(.36,.16,.62),smoothstep(-.02,.24,y));n0=mix(n0,vec3(.09,.05,.28),smoothstep(.16,.60,y));
  vec3 n1=mix(vec3(1.,.80,.52),vec3(.98,.55,.62),smoothstep(-.02,.20,y));n1=mix(n1,vec3(.30,.52,.96),smoothstep(.14,.60,y));c=mix(n0,n1,uMood);
  float w=th+ang*3.4-uTime*.05*(1.+uStorm);float cl=noise(vec2(w*2.2,ang*6.-uTime*.05))*.62+noise(vec2(w*5.+3.,ang*15.))*.38;float edge=smoothstep(.10,.34,ang);
  float k1=smoothstep(.45,.47,cl),k2=smoothstep(.56,.58,cl),k3=smoothstep(.66,.68,cl);
  vec3 a1=mix(vec3(.26,.12,.52),vec3(1.,.72,.66),uMood),a2=mix(vec3(.44,.20,.66),vec3(1.,.86,.74),uMood),a3=mix(vec3(.72,.36,.80),vec3(1.,.97,.88),uMood);
  c=mix(c,a1,k1*edge*.85);c=mix(c,a2,k2*edge*.85);c=mix(c,a3,k3*edge*.85);
  float R=.125;float disc=smoothstep(R,R-.004,ang)*uMood;c+=vec3(1.,.70,.38)*exp(-max(ang-R,0.)*5.)*.55*uMood;c=mix(c,vec3(1.,.97,.80),disc);a=disc*.6+exp(-ang*6.)*.10*uMood;
  float fl=step(.985,hash(vec2(floor(uTime*5.),7.)))*uStorm*(1.-uMood);c+=vec3(.35,.3,.6)*fl*k2;}
 else{c=mix(vec3(.98,.26,.42),vec3(.52,.10,.62),smoothstep(-.1,.18,y));c=mix(c,vec3(.10,.04,.34),smoothstep(.14,.62,y));
  float n=noise(vec2(th*2.+ang*3.,ang*7.-uTime*.10))*.6+noise(vec2(th*5.,ang*15.-uTime*.2))*.4;c+=mix(vec3(1.,.35,.2),vec3(.3,.5,1.),smoothstep(.2,.9,ang))*smoothstep(.45,.85,n)*.38;
  float seg=floor(th*34.);float sp=hash(vec2(seg,3.));float t=fract(ang*1.1-uTime*(.12+.25*sp)-sp*7.);float w=abs(fract(th*34.)-.5);float str=smoothstep(.12,.0,w)*smoothstep(.94,1.,t)*smoothstep(.15,.5,ang);c+=str*vec3(.8,.9,1.);a+=str*.6;
  float R=.175;float disc=smoothstep(R,R-.004,ang);float band=sin((q.y+q.x*.25)*70.+noise(q*16.)*2.4);vec3 pl=mix(vec3(1.,.52,.22),vec3(1.,.86,.48),band*.5+.5);pl*=.62+.55*smoothstep(-.16,.16,q.y*.7-q.x*.5+.04);c+=vec3(1.,.42,.3)*exp(-max(ang-R,0.)*8.)*.5;c=mix(c,pl,disc);a+=disc*.18;
  vec2 e=vec2(q.x*cos(.32)+q.y*sin(.32),(q.y*cos(.32)-q.x*sin(.32))*4.2);float rr=length(e);float ring=smoothstep(.235,.242,rr)*smoothstep(.375,.365,rr)*(.55+.35*sin(rr*210.));float front=step(e.y,0.);ring*=max(front,1.-disc);c=mix(c,vec3(1.,.62,.80),ring*.80);a+=ring*.28;}
 o=vec4(c,clamp(a,0.,1.));}`],
 floor:[`uniform mat4 uVP;out vec3 vW;void main(){vec2 p=vec2(gl_VertexID%2==0?-1.:1.,gl_VertexID<2?-1.:1.);vW=vec3(p.x*40.,0.,p.y>0.?9.:-36.);gl_Position=uVP*vec4(vW,1.);}`,NOISE+`
uniform sampler2D uReflect;uniform vec2 uRes;uniform vec3 uEye,uFog,uFeet[3],uTints[3];uniform int uFloor;uniform float uBeat,uPulse,uTime,uFar,uHits[3],uMirror,uCracks[3],uMood;in vec3 vW;out vec4 o;
vec2 cells(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);vec2 q=g+vec2(hash(i+g),hash(i+g+37.))*.86-f;float d=dot(q,q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(sqrt(a),sqrt(b));}
void main(){vec2 p=vW.xz;float dist=length(uEye-vW);vec3 c;float a=0.,gl=0.;float aa=clamp(dist*.012,.004,.5);
 if(uFloor==0){float r=length(p*vec2(.86,1.)-vec2(0.,-.3));
  vec3 sand=mix(vec3(1.,.50,.56),vec3(.94,.30,.60),noise(p*vec2(.35,1.3)))+.07*sin(p.y*9.+noise(p*2.)*5.+p.x*.8)*smoothstep(26.,4.,dist);
  float pl=p.x/.46;float id=floor(pl);float seam=smoothstep(.04+aa,.0,abs(fract(pl)-.5)-.5+.03);float g=noise(vec2(p.x*9.,p.y*1.1+id*7.));vec3 wood=mix(vec3(.80,.28,.62),vec3(1.,.48,.60),hash(vec2(id,2.)))*(.86+.24*g);wood*=1.-.45*smoothstep(.46-aa,.5,abs(fract(pl)-.5));
  float edge=smoothstep(3.95,3.85,r);c=mix(sand,wood,edge);float ri=smoothstep(.10,.06,abs(r-3.9));c=mix(c,vec3(1.,.80,.30),ri);float an=atan(p.y+.3,p.x);float bulb=smoothstep(.30,.12,length(vec2(fract(an*11.)-.5,(r-3.9)*5.)));float ch=.4+.6*step(.5,fract(floor(an*11.)*.5+floor(uBeat)*.5));c=mix(c,vec3(1.,.97,.75),bulb*ch);a=bulb*ch*.8;gl=.30*edge;
  float med=abs(r-2.5);c=mix(c,vec3(1.,.72,.36),smoothstep(.05+aa,.02,med)*edge*.8);float st=smoothstep(-.02,.02,sin(an*12.+.0)*.5+.5-(r-2.6)*1.1)*step(2.6,r)*step(r,3.5);c=mix(c,vec3(.55,.18,.72),st*.40);
  float sunp=exp(-abs(p.x)*.35)*smoothstep(6.,-12.,p.y);c+=vec3(1.,.62,.42)*sunp*.42;}
 else if(uFloor==1){vec2 t=p/1.02+.5;vec2 i=floor(t),f=abs(fract(t)-.5);float in1=smoothstep(.5,.5-.05-aa,max(f.x,f.y));float inside=step(abs(i.x),4.)*step(-6.,i.y)*step(i.y,3.);
  float pat=mod(floor(uBeat*.0625),3.);float b=floor(uBeat);float v=pat<1.?hash(i+b*1.7):pat<2.?fract((i.x+i.y+b)*.25):fract(length(i)*.33-uBeat*.25);vec3 hue=.55+.45*cos(6.28318*(v*.55+vec3(.78,.42,.10)+uBeat*.012));hue=mix(hue,vec3(1.,.25,.85),.28);float lev=(.30+.70*pow(1.-fract(uBeat),1.5))*step(.34,v)+.14;
  vec3 tile=hue*lev*(1.-.45*smoothstep(.1,.5,max(f.x,f.y)))+vec3(.10,.05,.28);c=mix(vec3(.62,.42,1.),tile,in1);a=in1*lev*.26*inside+(1.-in1)*.18*inside;vec3 out1=vec3(.16,.08,.42)+.05*noise(p*3.);c=mix(out1,c,inside);gl=.42;
  float sp=0.;for(int k=0;k<3;k++){float w=uTime*.35+float(k)*2.1;vec2 z=p*1.1+vec2(sin(w)*2.,cos(w*.8)*1.5);z=mat2(cos(w*.2),-sin(w*.2),sin(w*.2),cos(w*.2))*z;vec2 e=abs(fract(z)-.5);sp+=smoothstep(.13,.07,max(e.x,e.y))*step(.72,hash(floor(z)+float(k)));}c+=vec3(1.,.9,1.)*sp*.22*smoothstep(16.,4.,dist);}
 else if(uFloor==3){float n=noise(p*vec2(.7,1.5))*.6+noise(p*vec2(2.2,4.6))*.4;float l=floor(n*4.99)/4.;c=mix(vec3(.46,.20,.46),vec3(.96,.52,.42),l*.85);c*=mix(vec3(.86,.80,1.),vec3(1.12,1.05,.95),uMood);
  vec2 v=cells(p*vec2(1.6,2.1)+noise(p*3.)*.5);float gap=v.y-v.x;for(int k=0;k<3;k++){float r=length((p-uFeet[k].xy)*vec2(1.,1.25));float L=uCracks[k];float reach=.35+L*1.05;float on=smoothstep(reach,reach*.55,r)*step(.02,L);float wd=(.03+.055*L)*(1.2-r/reach);
   float ink1=smoothstep(wd*2.2,wd*1.5,gap)*on,lit=smoothstep(wd*1.2,wd*.2,gap)*on;c=mix(c,vec3(.14,.04,.18),ink1*.9);float beatv=.65+.35*sin(uBeat*6.283-r*5.);c=mix(c,mix(uTints[k],vec3(1.),.45*lit),lit);a=max(a,lit*.85*beatv);
   c+=uTints[k]*smoothstep(1.5+L*.4,.0,r)*.16*L;a=max(a,smoothstep(1.2,.0,r)*.05*L);}}
 else{vec2 q=p*1.15;vec2 s=vec2(1.,1.732);vec2 h=mod(q,s)-s*.5,j=mod(q+s*.5,s)-s*.5;vec2 g=dot(h,h)<dot(j,j)?h:j;vec2 id=q-g;float e=.5-max(abs(g.x),dot(abs(g),normalize(s)));float ln=smoothstep(.028+aa,.008,e);
  float r=length(id-vec2(0.,-.4));float wave=pow(max(0.,1.-abs(fract(uBeat*.5)*9.-r)*.55),2.);vec3 hue=mix(vec3(1.,.30,.35),mix(vec3(1.,.78,.2),vec3(.2,.85,1.),step(.5,hash(id*3.1))),step(.4,hash(id)));c=mix(vec3(.20,.06,.36),vec3(.34,.09,.44),hash(id+5.));c+=hue*wave*.95;c=mix(c,vec3(1.,.42,.55),ln*.9);a=wave*.32+ln*.22;gl=.40;c+=vec3(.9,.25,.2)*smoothstep(3.,-14.,p.y)*.35;}
 vec3 pads=vec3(0);for(int k=0;k<3;k++){float r=length((p-uFeet[k].xy)*vec2(1.,1.));float R=.60+.05*uPulse;float ring=uFloor==3?0.:smoothstep(.030+aa,.0,abs(r-R)-.012);float rp=uHits[k];float w=smoothstep(.10,.0,abs(r-R-(1.-rp)*1.5))*rp;c=mix(c,uTints[k],ring*.95);c+=uTints[k]*(smoothstep(R,.0,r)*(uFloor==3?0.:.22)*(.6+.4*uPulse)+w*.9);a=max(a,max(ring*.75,w*.8));
  float sh=smoothstep(.52,.05,length((p-uFeet[k].xy)*vec2(1.,1.5)))*step(-50.,uFeet[k].x);c*=1.-sh*.42;}
 vec2 uv=gl_FragCoord.xy/uRes;vec2 wob=(vec2(noise(p*14.),noise(p*14.+9.))-.5)*.010;vec4 rf=texture(uReflect,uv+wob);c=mix(c,rf.rgb,rf.a*gl*uMirror*1.25);a=max(a,rf.a*.10*uMirror);
 float f=pow(clamp((dist-9.)/uFar,0.,1.),1.1);c=mix(c,uFog,f*.9);o=vec4(c,clamp(a,0.,1.)*(1.-f));}`],
 glow:[`uniform mat4 uVP;layout(location=0)in vec3 aPos;layout(location=1)in vec4 aCol;layout(location=2)in vec2 aUV;out vec4 vC;out vec2 vU;void main(){vC=aCol;vU=aUV;gl_Position=uVP*vec4(aPos,1.);}`,`in vec4 vC;in vec2 vU;out vec4 o;void main(){float s=1.-abs(vU.x*2.-1.);float a=vC.a*s*s*(3.-2.*s);o=vec4(vC.rgb*a,a*vU.y);}`],
 part:[`uniform mat4 uVP;uniform vec2 uAspect;layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;layout(location=2)in vec3 aS;out vec2 vQ;out vec4 vC;flat out float vS;
void main(){vec2 q=vec2(gl_VertexID%2==0?-1.:1.,gl_VertexID<2?-1.:1.);vQ=q;vC=aC;vS=aS.y;float a=aS.x;vec2 r=q;if(aS.y<.5)r*=vec2(.55,abs(cos(a*1.7+aP.x*9.))*.9+.12);r=mat2(cos(a),sin(a),-sin(a),cos(a))*r;gl_Position=uVP*vec4(aP.xyz,1.);gl_Position.xy+=r*aP.w*uAspect;}`,`in vec2 vQ;in vec4 vC;flat in float vS;out vec4 o;
void main(){float a=1.;float r=length(vQ);if(vS>2.5)a=pow(max(0.,1.-r),2.);else if(vS>1.5)a=max(0.,1.-(abs(vQ.x)*abs(vQ.y)*42.+r*.95));else if(vS>.5){float k=6.28318/5.;float t=mod(atan(vQ.x,vQ.y)+k*.5,k)-k*.5;vec2 z=r*vec2(cos(t),abs(sin(t)));a=smoothstep(.02,-.03,dot(z,normalize(vec2(.62,.78)))-.50);}
 if(a*vC.a<.01)discard;float add=step(1.5,vS);o=vec4(vC.rgb*a*vC.a,mix(a*vC.a,a*vC.a*.0,add));}`],
 down:['',`uniform sampler2D uT;uniform vec2 uPx;uniform float uFirst;in vec2 vP;out vec4 o;vec3 g(vec2 u){vec4 t=texture(uT,u);if(uFirst<.5)return t.rgb;float l=max(t.r,max(t.g,t.b));return t.rgb*t.a;}
void main(){vec2 u=vP*.5+.5;o=vec4((g(u)*4.+g(u+uPx)+g(u-uPx)+g(u+uPx*vec2(1,-1))+g(u+uPx*vec2(-1,1)))/8.,1.);}`],
 up:['',`uniform sampler2D uT,uB;uniform vec2 uPx;uniform float uMixB;in vec2 vP;out vec4 o;void main(){vec2 u=vP*.5+.5,p=uPx;vec3 s=texture(uT,u+vec2(-2,0)*p).rgb+texture(uT,u+vec2(2,0)*p).rgb+texture(uT,u+vec2(0,2)*p).rgb+texture(uT,u+vec2(0,-2)*p).rgb+2.*(texture(uT,u+p).rgb+texture(uT,u-p).rgb+texture(uT,u+p*vec2(1,-1)).rgb+texture(uT,u+p*vec2(-1,1)).rgb);o=vec4(s/12.+texture(uB,u).rgb*uMixB,1.);}`],
 final:['',NOISE+`uniform sampler2D uT,uB,uW;uniform vec2 uSunUV;uniform float uRays,uSpeed,uTime,uDim,uAspect2,uFade,uImpact,uWhite;uniform vec3 uTint,uSpeedCol;in vec2 vP;out vec4 o;
void main(){vec2 u=vP*.5+.5;vec3 c=texture(uT,u).rgb;vec3 b=texture(uB,u).rgb;
 vec3 r=vec3(0);vec2 d=(uSunUV-u)/9.;vec2 p=u;float w=1.;for(int i=0;i<8;i++){p+=d;r+=texture(uW,p).rgb*w;w*=.86;}
 c=c+b*.55*(1.15-.6*max(c.r,max(c.g,c.b)))+r*.028*uRays;
 if(uSpeed>.01){vec2 q=vP*vec2(uAspect2,1.);float a=atan(q.y+.05,q.x),l=length(q);float n=noise(vec2(a*16.,uTime*9.))*.6+noise(vec2(a*41.,uTime*14.))*.4;float s=smoothstep(.56,.80,n)*smoothstep(.62,1.55,l);c=mix(c,mix(uSpeedCol,vec3(1.),.55),s*uSpeed*.85);}
 if(uImpact>.01){float l=dot(c,vec3(.35,.5,.15));vec3 inkc=mix(vec3(.10,.02,.22),vec3(1.,.97,.90),smoothstep(.40,.46,l));c=mix(c,inkc,uImpact);} // ink frame, as in a manga panel
 c*=uTint;float g=dot(c,vec3(.3,.55,.15));c=mix(vec3(g),c,1.14);c=c/(1.+max(c-.86,0.)*.55);
 float v=length(vP*vec2(.78,.85));c*=1.-.42*smoothstep(.62,1.35,v);c*=uDim;c+=(hash(gl_FragCoord.xy+fract(uTime))-.5)*.012;o=vec4(mix(c,vec3(1.,.98,.94),uWhite)*uFade,1.);}`]
};

// ---------- renderer
const mat4={
 mul:(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o},
 view:(e,t,roll=0)=>{const z=V3.norm(V3.sub(e,t)),x=V3.norm(V3.cross([Math.sin(roll),Math.cos(roll),0],z)),y=V3.cross(z,x);return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V3.dot(x,e),-V3.dot(y,e),-V3.dot(z,e),1]},
 proj:(f,a,n,r)=>{const t=1/Math.tan(f/2);return [t/a,0,0,0,0,t,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0]},
 inv:m=>{ // general inverse
  const a=[...m],o=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
  for(let i=0;i<4;i++){let p=i;for(let r=i+1;r<4;r++)if(Math.abs(a[i*4+r])>Math.abs(a[i*4+p]))p=r;for(let c=0;c<4;c++){[a[c*4+i],a[c*4+p]]=[a[c*4+p],a[c*4+i]];[o[c*4+i],o[c*4+p]]=[o[c*4+p],o[c*4+i]]}
   const d=a[i*4+i];for(let c=0;c<4;c++){a[c*4+i]/=d;o[c*4+i]/=d}for(let r=0;r<4;r++)if(r!==i){const f=a[i*4+r];for(let c=0;c<4;c++){a[c*4+r]-=f*a[c*4+i];o[c*4+r]-=f*o[c*4+i]}}}
  return new Float32Array(o)}
};
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const palette=look=>{const mats=new Float32Array(48*4);for(const [slot,[a,b,p=0,s=0,gl=0,w=0]] of Object.entries(look.mats)){mats.set(hex(a),slot*12);mats.set(hex(b),slot*12+4);mats.set([p,s,gl,w],slot*12+8)}return {mats,line:hex(look.line)}};
class Stage{
 constructor(canvas){
  this.canvas=canvas;this.gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'high-performance'});
  if(!this.gl)throw Error('WebGL2');
  this.heights=[1080,900,720,600,480];this.level=2;this.generation=0;this.slow=this.fast=0;this.mirror=true;
  this.dancers=DANCER_DATA.map((d,i)=>new Dancer(d,i));this.coach=new Dancer(COACH_DATA,1);this.coached=false;this.mood=0;this.storm=0;this.cracks=[0,0,0];this.impact=0;this.white=0;this.particles=[];this.trails=[0,1,2,3,4,5].map(()=>[]);
  this.hits=[0,0,0];this.flash=[0,0,0,0];this.speed=0;this.cam={eye:[0,1.12,5.3],at:[0,.88,0],fov:32};this.dim=1;this.fade=0;
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true});
  canvas.addEventListener('webglcontextrestored',()=>{this.lost=false;this.init();this.setWorld(this.world)});
  this.init()
 }
 init(){
  const g=this.gl;this.programs={};this.targets=null;this.generation++;
  for(const [name,src] of Object.entries(SHADER))this.compile(name,src);
  const buffer=(target,data,use=g.STATIC_DRAW)=>{const b=g.createBuffer();g.bindBuffer(target,b);g.bufferData(target,data,use);return b};
  const skinnedMesh=(d,look)=>{
   const vao=g.createVertexArray(),tris=bytes(d.tris);g.bindVertexArray(vao);buffer(g.ARRAY_BUFFER,bytes(d.verts));
   for(let k=0;k<4;k++)g.enableVertexAttribArray(k);
   // position and baked occlusion share a 16-bit attribute; occlusion is halved to fit
   g.vertexAttribPointer(0,4,g.SHORT,true,20,0);g.vertexAttribPointer(1,4,g.BYTE,true,20,8);g.vertexAttribIPointer(2,4,g.UNSIGNED_BYTE,20,12);g.vertexAttribPointer(3,4,g.UNSIGNED_BYTE,true,20,16);
   buffer(g.ELEMENT_ARRAY_BUFFER,tris);return {vao,n:tris.length/2,...palette(look)}
  };
  this.meshes=DANCER_DATA.map((d,i)=>skinnedMesh(d,WARDROBE[i]));
  this.coachMesh=skinnedMesh(COACH_DATA,COACH);
  this.empty=g.createVertexArray();
  this.glowMesh={vao:g.createVertexArray(),data:new Float32Array(9*6*400)};g.bindVertexArray(this.glowMesh.vao);this.glowMesh.buf=buffer(g.ARRAY_BUFFER,this.glowMesh.data.byteLength,g.DYNAMIC_DRAW);
  [[0,3,0],[1,4,12],[2,2,28]].forEach(([l,n,o])=>{g.enableVertexAttribArray(l);g.vertexAttribPointer(l,n,g.FLOAT,false,36,o)});
  this.partMesh={vao:g.createVertexArray(),data:new Float32Array(11*600)};g.bindVertexArray(this.partMesh.vao);this.partMesh.buf=buffer(g.ARRAY_BUFFER,this.partMesh.data.byteLength,g.DYNAMIC_DRAW);
  [[0,4,0],[1,4,16],[2,3,32]].forEach(([l,n,o])=>{g.enableVertexAttribArray(l);g.vertexAttribPointer(l,n,g.FLOAT,false,44,o);g.vertexAttribDivisor(l,1)});
  g.bindVertexArray(null);this.scenery={}
 }
 /** Builds a program and lists its uniforms. An empty vertex shader means a full-screen pass. */
 compile(name,[vs,fs]){
  const g=this.gl;
  const p=g.createProgram();for(const [t,src] of [[g.VERTEX_SHADER,vs||SHADER.sky[0]],[g.FRAGMENT_SHADER,fs]]){const s=g.createShader(t);g.shaderSource(s,GLSL+src);g.compileShader(s);if(!g.getShaderParameter(s,g.COMPILE_STATUS))throw Error(name+': '+g.getShaderInfoLog(s));g.attachShader(p,s)}
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(name+': '+g.getProgramInfoLog(p));
  const u={};for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){const n=g.getActiveUniform(p,i).name;u[n.replace('[0]','')]=g.getUniformLocation(p,n)}
  this.programs[name]={p,u}
 }
 setWorld(n){
  this.world=n;const g=this.gl;if(this.scenery[n])return;
  const m=buildWorld(n),vao=g.createVertexArray();g.bindVertexArray(vao);
  for(const [t,d] of [[g.ARRAY_BUFFER,new Float32Array(m.v)],[g.ELEMENT_ARRAY_BUFFER,new Uint32Array(m.i)]]){g.bindBuffer(t,g.createBuffer());g.bufferData(t,d,g.STATIC_DRAW)}
  [[0,3,0],[1,3,12],[2,4,24],[3,4,40]].forEach(([l,k,o])=>{g.enableVertexAttribArray(l);g.vertexAttribPointer(l,k,g.FLOAT,false,56,o)});
  g.bindVertexArray(null);this.scenery[n]={vao,n:m.i.length}
 }
 resize(){
  const g=this.gl,c=this.canvas,r=c.getBoundingClientRect(),aspect=Math.max(.5,r.width/Math.max(1,r.height)),h=Math.round(Math.min(this.heights[this.level],r.height*(window.devicePixelRatio||1))/2)*2||720,w=Math.round(h*aspect/2)*2;
  if(this.targets&&this.w===w&&this.h===h)return;
  // While the show is filmed the picture keeps its size, only the inner rendering changes
  this.w=w;this.h=h;if(!this.locked){c.width=w;c.height=h}
  if(this.targets){for(const t of this.targets.all){g.deleteFramebuffer(t.f);t.t&&g.deleteTexture(t.t);(t.r||[]).forEach(x=>g.deleteRenderbuffer(x))}}
  const all=[],texture=(W,H,depth)=>{
   const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texStorage2D(g.TEXTURE_2D,1,g.RGBA8,W,H);for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.LINEAR);for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);
   const f=g.createFramebuffer(),o={f,t,w:W,h:H,r:[]};g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);
   if(depth){const d=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,d);g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,W,H);g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,d);o.r.push(d)}all.push(o);return o};
  const f=g.createFramebuffer(),main={f,w,h,r:[]};g.bindFramebuffer(g.FRAMEBUFFER,f);const samples=Math.min(4,g.getParameter(g.MAX_SAMPLES));
  for(const [fmt,at] of [[g.RGBA8,g.COLOR_ATTACHMENT0],[g.DEPTH24_STENCIL8,g.DEPTH_STENCIL_ATTACHMENT]]){const b=g.createRenderbuffer();g.bindRenderbuffer(g.RENDERBUFFER,b);g.renderbufferStorageMultisample(g.RENDERBUFFER,samples,fmt,w,h);g.framebufferRenderbuffer(g.FRAMEBUFFER,at,g.RENDERBUFFER,b);main.r.push(b)}all.push(main);
  const down=[2,4,8,16,32].map(k=>texture(Math.max(2,w/k|0),Math.max(2,h/k|0))),up=[2,4,8,16].map(k=>texture(Math.max(2,w/k|0),Math.max(2,h/k|0)));
  this.targets={all,main,scene:texture(w,h),reflect:texture(w/3|0,h/3|0,true),down,up}
 }
 /** Drops the resolution when frames are late, raises it when the phone has room. */
 pace(dt,resting){

  if(dt>.2)return;this.slow=dt>.0215?this.slow+1:Math.max(0,this.slow-.35);this.fast=dt<.0178?this.fast+1:0;
  if(this.slow>45){this.slow=0;this.cap=true;if(this.level<this.heights.length-1)this.level++;else this.mirror=false}
  else if(resting&&this.fast>240&&!this.cap&&this.level>1){this.fast=0;this.level--}
 }
 use(name,set){const g=this.gl,{p,u}=this.programs[name];g.useProgram(p);for(const [k,v] of Object.entries(set))this.set(u,k,v);return u}
 set(u,k,v){
  const g=this.gl,l=u[k];if(l==null)return;
  if(typeof v==='number')g.uniform1f(l,v);else if(v.int!==undefined)g.uniform1i(l,v.int);else if(k==='uVP'||k==='uInv')g.uniformMatrix4fv(l,false,v);
  else if(k==='uBones'||k==='uMat')g.uniform4fv(l,v);else if(k==='uHits'||k==='uCracks')g.uniform1fv(l,v);else if(k==='uFeet'||k==='uTints')g.uniform3fv(l,v);else v.length===2?g.uniform2fv(l,v):v.length===4?g.uniform4fv(l,v):g.uniform3fv(l,v)
 }
 bind(unit,t){const g=this.gl;g.activeTexture(g.TEXTURE0+unit);g.bindTexture(g.TEXTURE_2D,t.t);return {int:unit}}
 emit(p){if(this.particles.length<560)this.particles.push({v:[0,0,0],g:0,life:1,age:0,rot:Math.random()*6,spin:0,shape:0,drag:0,...p})}
 /** A successful move: light on the dancer, wave on the floor, confetti. */
 celebrate(lane,power,all=false){
  this.hits[lane]=1;this.flash[lane]=power;const d=this.dancers[lane].home,col=[this.meshes[lane].line,[1,1,1],[1,.92,.35]];
  for(let k=0;k<10+power*22;k++){const a=Math.random()*6.28,s=1+Math.random()*2.6;this.emit({p:[d[0]+Math.cos(a)*.3,.5+Math.random()*1.3,d[2]+.1],v:[Math.cos(a)*s,1.4+Math.random()*2.6,Math.sin(a)*s*.5],g:-4.4,life:1.1+Math.random()*.7,size:.03+Math.random()*.035,c:col[k%3],shape:k%3===0?1:0,spin:(Math.random()-.5)*14,drag:1.1})}
  if(all){this.speed=1;this.burst()}
 }
 burst(){const cs=['#ff4fc6','#27f3ff','#ffd23a','#ffffff','#8f5cff'].map(hex);for(let k=0;k<170;k++){const s=k%2?1:-1;this.emit({p:[s*4.4,.4+Math.random()*.6,.6],v:[-s*(1.5+Math.random()*5),4.5+Math.random()*4.5,(Math.random()-.5)*2],g:-5.2,life:2.6+Math.random()*1.3,size:.034+Math.random()*.03,c:cs[k%5],shape:k%6?0:1,spin:(Math.random()-.5)*12,drag:.9})}}
 ambience(dt,beat,playing){
  const w=this.world,r=Math.random;this.tick=(this.tick||0)+dt;
  while(this.tick>.09){this.tick-=.09;
   if(w===0)this.emit({p:[(r()-.5)*14,r()*.6,-7+r()*8],v:[.25+r()*.3,.25+r()*.4,0],life:3.5,size:.028+r()*.03,c:[1,.85,.55],shape:3});
   else if(w===1)this.emit({p:[(r()-.5)*12,1+r()*4,-6+r()*6],v:[0,-.12,0],life:2.4,size:.05+r()*.07,c:[1,.85,1],shape:2});
   else if(w===3)this.emit({p:[(r()-.5)*13,r()*.2,-6+r()*6.5],v:[(r()-.5)*.3,.5+r()*1.1,0],life:2.6,size:.022+r()*.03,c:V3.mix([.85,.65,1],[1,.86,.5],this.mood),shape:3});
   else this.emit({p:[(r()-.5)*12,r()*.3,-7+r()*7],v:[(r()-.5)*.5,1+r()*1.2,0],life:2.2,size:.025+r()*.025,c:[1,.55,.25],shape:3})}
  const bar=Math.floor(beat/ (w===2?4:8));
  if(playing&&bar!==this.bar){this.bar=bar;if(w===2)this.fire=1;else if(beat>1&&w!==3)this.sparks=.9}
  if(this.fire>0){this.fire-=dt*1.4;for(const [x,z] of [[-2.75,-3.2],[2.75,-3.2],[-4.75,-.6],[4.75,-.6]])for(let k=0;k<2;k++)this.emit({p:[x+(r()-.5)*.2,.4,z],v:[(r()-.5)*.8,4.2+r()*2.6,(r()-.5)*.5],g:-1,life:.55+r()*.25,size:.15+r()*.13,c:r()<.35?[.62,.40,.08]:[.55,.14,.04],shape:3,drag:1.4,shrink:1})}
  if(this.sparks>0){this.sparks-=dt;for(const s of [-1,1])for(let k=0;k<3;k++)this.emit({p:[s*4.7,.2,-1.2],v:[(r()-.5)*1.7-s*.3,5+r()*3,(r()-.5)*1.4],g:-7.5,life:1.1+r()*.4,size:.026+r()*.025,c:k?[1,.86,.45]:[1,.5,.85],shape:3})}
 }
 /** Moves the simulation: dancers, trails, particles. */
 step(dt,show){
  this.dancers.forEach((d,i)=>{
   d.home=show.homes[i];d.update(show.keys,show.beat,dt,{groove:show.groove??1,bpm:show.bpm});
   for(const j of [0,1]){const hand=d.p[BONE[j?'handR':'handL']],t=this.trails[i*2+j],v=V3.len(d.handVel[j]);t.push([hand[0],hand[1],hand[2],clamp((v-1.6)/3.4)]);while(t.length>Math.max(6,Math.min(16,.24/Math.max(dt,.008))))t.shift()}
   this.hits[i]=Math.max(0,this.hits[i]-dt*1.5);this.flash[i]=Math.max(0,this.flash[i]-dt*2.2)
  });
  this.speed=Math.max(0,this.speed-dt*.75);
  this.ambience(dt,show.beat,show.playing);
  const list=this.particles;let n=0;
  for(const p of list){p.age+=dt;if(p.age>=p.life)continue;const k=Math.exp(-p.drag*dt);for(let i=0;i<3;i++)p.v[i]*=k;p.v[1]+=p.g*dt;p.p=V3.mad(p.p,p.v,dt);p.rot+=p.spin*dt;if(p.p[1]<.01&&p.g){p.p[1]=.01;p.v=[0,0,0];p.spin=0}list[n++]=p}
  list.length=n
 }
 /** 3D characters on stage: the dancers, unless players are filmed, and the coach beside them. */
 get cast(){return [...(this.absent?[]:this.dancers.map((d,i)=>({d,m:this.meshes[i],i}))),...(this.coached?[{d:this.coach,m:this.coachMesh,i:3}]:[])]}
 drawDancers(mode,shared){
  const g=this.gl,u=this.use('dancer',{...shared,uMode:{int:mode}});
  for(const {d,m,i} of this.cast){this.set(u,'uBones',d.matrices);if(mode===0||mode===3)this.set(u,'uMat',m.mats);this.set(u,'uGi',i<3?shared.uGi:0);this.set(u,'uGold',i===3?(this.coachGold||0):-1);this.set(u,'uLineCol',m.line);this.set(u,'uFlash',this.flash[i]);if(mode<2)g.stencilFunc(mode?g.NOTEQUAL:g.ALWAYS,i+1,255);g.bindVertexArray(m.vao);g.drawElements(g.TRIANGLES,m.n,g.UNSIGNED_SHORT,0)}
 }
 lights(w,beat,pulse,eye){
  const o=this.glowMesh.data;let n=0;const put=(p,c,a,u,g)=>{o.set([p[0],p[1],p[2],c[0],c[1],c[2],a,u,g],n);n+=9},quad=(a,b,c,d,col,a0,a1,g=.5)=>{if(n>o.length-60)return;put(a,col,a0,0,g);put(b,col,a0,1,g);put(c,col,a1,1,g);put(a,col,a0,0,g);put(c,col,a1,1,g);put(d,col,a1,0,g)};
  // Moving beams
  const cols=w.beams.map(hex);
  for(let k=0;k<8&&!w.quiet;k++){
   const s=k%2?1:-1,row=k>>1,top=w.sky===0,x=s*(2.2+row*1.75),z=-4.4-row*.8,a=Math.sin(beat*Math.PI/8+k*1.7)*.62+s*(top?-.10:.20),from=top?[x,.1,z]:[x,6.3,z],dir=[Math.sin(a),top?Math.cos(a):-Math.cos(a),.22*Math.sin(beat*.4+k)],to=V3.mad(from,dir,top?9:8.4),side=V3.norm(V3.cross(dir,V3.sub(eye,from))),q=1.0;
   quad(V3.mad(from,side,-.07),V3.mad(from,side,.07),V3.mad(to,side,q),V3.mad(to,side,-q),cols[k%3],(.20+.20*pulse)*(top?.35:1),0,.25)}
  // Light behind the hands
  if(!this.absent)this.trails.forEach((t,k)=>{
   if(t.length<3)return;const col=V3.mix(this.meshes[k>>1].line,[1,1,1],.25),L=t.length-1;let prev=null;
   t.forEach((p,j)=>{const nx=t[Math.min(L,j+1)],pv=t[Math.max(0,j-1)],d=V3.sub(nx,pv),side=V3.norm(V3.cross(d,V3.sub(eye,p))),f=j/L,w0=.015+.085*f,a=p[3]*f*f*1.05,l=V3.mad(p,side,-w0),r=V3.mad(p,side,w0);if(prev&&V3.len(d)>1e-4)quad(prev[0],prev[1],r,l,col,prev[2],a,.6);prev=[l,r,a]})
  });
  return n/9
 }
 render(now,show){
  if(this.lost)return;this.resize();
  const g=this.gl,T=this.targets,w=WORLDS[this.world],layer=show.layer,beat=show.beat,pulse=Math.pow(.5+.5*Math.cos(beat*2*Math.PI),2),time=now/1000,A=this.w/this.h;
  const c=this.cam,shake=this.speed*.012,eye=V3.add(c.eye,[Math.sin(time*31)*shake,Math.sin(time*37)*shake,0]),V=mat4.view(eye,c.at,c.roll||0),P=mat4.proj(c.fov*RAD,A,.2,120),VP=mat4.mul(P,V),sun=V3.norm(w.sky===0?[-.35,.75,.75]:w.sun);
  const world={uVP:VP,uEye:eye,uSun:sun,uLight:hex(w.light),uShade:hex(w.shade),uFog:w.quiet?V3.mix(hex(w.fog),hex('#ffc3a0'),this.mood):hex(w.fog),uMood:this.mood,uStorm:this.storm,uCracks:this.cracks,uRim:hex(w.rim),uFar:w.far,uBeat:beat,uTime:time,uPulse:pulse,uFlash:this.speed};
  const dancer={...world,uGi:this.world===3?1:0,uBeat:pulse,uRes:[this.w,this.h],uLine:this.h*.0052};
  g.disable(g.BLEND);g.enable(g.DEPTH_TEST);g.depthMask(true);g.disable(g.STENCIL_TEST);g.enable(g.CULL_FACE);
  g.bindFramebuffer(g.FRAMEBUFFER,T.reflect.f);g.viewport(0,0,T.reflect.w,T.reflect.h);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
  if(this.mirror){g.frontFace(g.CW);g.colorMask(true,true,true,true);this.drawDancers(3,dancer);g.frontFace(g.CCW)}
  g.bindFramebuffer(g.FRAMEBUFFER,T.main.f);g.viewport(0,0,this.w,this.h);g.clearStencil(0);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT|g.STENCIL_BUFFER_BIT);
  // Dancers first: they hide most of the scenery and save fill rate
  g.enable(g.STENCIL_TEST);g.stencilOp(g.KEEP,g.KEEP,g.REPLACE);g.stencilMask(255);this.drawDancers(0,dancer);
  g.stencilMask(0);g.disable(g.CULL_FACE);this.drawDancers(1,dancer);g.disable(g.STENCIL_TEST);g.stencilMask(255);
  const S=this.scenery[this.world];this.use('world',world);g.bindVertexArray(S.vao);g.drawElements(g.TRIANGLES,S.n,g.UNSIGNED_INT,0);
  const feet=layer?.feet||this.dancers.flatMap(d=>[d.p[0][0]*.75+d.home[0]*.25,d.home[2]+.02,0]);
  this.use('floor',{...world,uReflect:this.bind(0,T.reflect),uRes:[this.w,this.h],uFloor:{int:w.floor},uFeet:feet,uTints:this.meshes.flatMap(m=>m.line),uHits:this.hits,uMirror:this.mirror?1:0});g.bindVertexArray(this.empty);g.drawArrays(g.TRIANGLE_STRIP,0,4);
  g.depthFunc(g.LEQUAL);this.use('sky',{uInv:mat4.inv(VP),uEye:eye,uSunAt:w.sunAt,uSky:{int:w.sky},uTime:time,uBeat:beat,uPulse:pulse,uMood:this.mood,uStorm:this.storm});g.drawArrays(g.TRIANGLES,0,3);
  // Cast shadows once per pixel
  g.enable(g.BLEND);g.depthMask(false);g.enable(g.STENCIL_TEST);g.stencilFunc(g.EQUAL,0,255);g.stencilOp(g.KEEP,g.KEEP,g.INCR);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ZERO,g.ONE);
  this.drawDancers(2,dancer);
  g.disable(g.STENCIL_TEST);
  layer?.draw({VP,eye,time,beat,pulse,dancer});
  const n=this.lights(w,beat,pulse,eye);g.bindVertexArray(this.glowMesh.vao);g.bindBuffer(g.ARRAY_BUFFER,this.glowMesh.buf);g.bufferSubData(g.ARRAY_BUFFER,0,this.glowMesh.data,0,n*9);g.blendFuncSeparate(g.ONE,g.ONE,g.ONE,g.ONE);this.use('glow',{uVP:VP});g.drawArrays(g.TRIANGLES,0,n);
  const pd=this.partMesh.data,ps=this.particles;ps.forEach((p,i)=>{const f=1-p.age/p.life;pd.set([...p.p,p.size*2*(p.shrink?.4+.6*f:1),...p.c,Math.min(1,f*3)*Math.min(1,p.age*8+.2),p.rot,p.shape,0],i*11)});
  g.bindVertexArray(this.partMesh.vao);g.bindBuffer(g.ARRAY_BUFFER,this.partMesh.buf);g.bufferSubData(g.ARRAY_BUFFER,0,pd,0,ps.length*11);g.blendFuncSeparate(g.ONE,g.ONE_MINUS_SRC_ALPHA,g.ZERO,g.ONE);
  const t=1/Math.tan(c.fov*RAD/2);this.use('part',{uVP:VP,uAspect:[t/A,t]});g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,ps.length);
  // Resolve, bloom, final grade
  g.disable(g.BLEND);g.disable(g.DEPTH_TEST);g.depthMask(true);g.bindFramebuffer(g.READ_FRAMEBUFFER,T.main.f);g.bindFramebuffer(g.DRAW_FRAMEBUFFER,T.scene.f);g.blitFramebuffer(0,0,this.w,this.h,0,0,this.w,this.h,g.COLOR_BUFFER_BIT,g.NEAREST);
  g.bindFramebuffer(g.READ_FRAMEBUFFER,T.main.f);g.invalidateFramebuffer(g.READ_FRAMEBUFFER,[g.COLOR_ATTACHMENT0,g.DEPTH_STENCIL_ATTACHMENT]);
  g.bindVertexArray(this.empty);const pass=(name,to,set)=>{g.bindFramebuffer(g.FRAMEBUFFER,to?to.f:null);g.viewport(0,0,to?to.w:this.canvas.width,to?to.h:this.canvas.height);this.use(name,set);g.drawArrays(g.TRIANGLES,0,3)};
  let src=T.scene;T.down.forEach((d,i)=>{pass('down',d,{uT:this.bind(0,src),uPx:[1/src.w,1/src.h],uFirst:i?0:1});src=d});
  for(let i=3;i>=0;i--){pass('up',T.up[i],{uT:this.bind(0,src),uB:this.bind(1,T.down[i]),uPx:[.5/src.w,.5/src.h],uMixB:[.75,.65,.6,.6][i]});src=T.up[i]}
  const sp=[0,1,2,3].map(r=>VP[r]*w.sunAt[0]+VP[4+r]*w.sunAt[1]+VP[8+r]*w.sunAt[2]+VP[12+r]);
  pass('final',null,{uT:this.bind(0,T.scene),uB:this.bind(1,T.up[0]),uW:this.bind(2,T.up[2]),uSunUV:[sp[0]/sp[3]*.5+.5,sp[1]/sp[3]*.5+.5],uRays:w.sky===0?1.1:.55,uSpeed:this.speed,uTime:time,uDim:this.dim,uAspect2:A,uFade:1,uImpact:this.impact,uWhite:this.white,uTint:w.tint,uSpeedCol:hex(w.rim)})
 }
}
