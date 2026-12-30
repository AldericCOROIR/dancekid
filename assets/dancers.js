'use strict';
// Dancers: skeleton, inverse kinematics, choreography and pictograms. Rendering lives in stage.js.

// ---------- small vector and quaternion kit (plain arrays)
const V3={
 add:(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul:(a,s)=>[a[0]*s,a[1]*s,a[2]*s],
 mad:(a,b,s)=>[a[0]+b[0]*s,a[1]+b[1]*s,a[2]+b[2]*s],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len:a=>Math.hypot(a[0],a[1],a[2]),
 cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l]},
 mix:(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
};
const Q={
 mul:(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
 axis:(x,y,z,t)=>{const s=Math.sin(t/2);return [x*s,y*s,z*s,Math.cos(t/2)]},
 // yaw, then pitch, then roll, in radians
 euler:(p,y,r)=>Q.mul(Q.mul(Q.axis(0,1,0,y),Q.axis(1,0,0,p)),Q.axis(0,0,1,r)),
 rot:(q,v)=>{const u=[q[0],q[1],q[2]],t=V3.mul(V3.cross(u,v),2);return V3.add(V3.mad(v,t,q[3]),V3.cross(u,t))},
 arc:(a,b)=>{const d=V3.dot(a,b);if(d<-.9999)return [0,0,1,0];const c=V3.cross(a,b),q=[c[0],c[1],c[2],1+d],l=Math.hypot(...q);return q.map(v=>v/l)},
 // rotation that maps the orthonormal frame (a,b) onto (c,d)
 frame:(a,b,c,d)=>{
  const e=V3.cross(a,b),f=V3.cross(c,d),m=(i,j)=>c[i]*a[j]+d[i]*b[j]+f[i]*e[j],t=m(0,0)+m(1,1)+m(2,2);let q;
  if(t>0){const s=Math.sqrt(t+1)*2;q=[(m(2,1)-m(1,2))/s,(m(0,2)-m(2,0))/s,(m(1,0)-m(0,1))/s,s/4]}
  else if(m(0,0)>m(1,1)&&m(0,0)>m(2,2)){const s=Math.sqrt(1+m(0,0)-m(1,1)-m(2,2))*2;q=[s/4,(m(0,1)+m(1,0))/s,(m(0,2)+m(2,0))/s,(m(2,1)-m(1,2))/s]}
  else if(m(1,1)>m(2,2)){const s=Math.sqrt(1+m(1,1)-m(0,0)-m(2,2))*2;q=[(m(0,1)+m(1,0))/s,s/4,(m(1,2)+m(2,1))/s,(m(0,2)-m(2,0))/s]}
  else{const s=Math.sqrt(1+m(2,2)-m(0,0)-m(1,1))*2;q=[(m(0,2)+m(2,0))/s,(m(1,2)+m(2,1))/s,s/4,(m(1,0)-m(0,1))/s]}
  return q}
};
const RAD=Math.PI/180,clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};

// ---------- moves
// Hands are given from their own shoulder: [outward, up, forward] in metres (an arm is .46 long).
const HANDS={
 down:[.12,-.42,.06],hip:[.075,-.335,.06],up:[.13,.44,.04],vee:[.29,.35,.04],side:[.46,.02,.03],low:[.31,-.32,.05],
 flex:[.235,.215,.03],drop:[.235,-.225,.05],cross:[-.20,-.13,.24],fist:[.03,-.09,.30],clap:[-.145,-.06,.35],
 roof:[-.115,.40,.05],halo:[-.02,.375,.0],over:[-.26,.335,.12],overLow:[-.36,-.25,.20],punch:[.44,.11,.10],knees:[.04,-.36,.27],guard:[.02,.03,.24]
};
// One move lasts four beats. Accents (pictograms) fall on beats 0 and 2, the other keys are travel.
// b hips offset, h hips, c chest, d head (pitch, yaw, roll in degrees), l/r hands, fl/fr feet [outward, forward, lift, yaw], y whole turn, j jump
const MOVES={
 disco:{name:'Disco',hits:[0,2],keys:[
  [0,{b:[.10,-.03,0],h:[0,-8,7],c:[-4,-12,7],d:[-8,-24,6],r:'vee',l:'hip',fl:[.17,.02],fr:[.24,.05,0,30]}],
  [1,{b:[-.04,-.09,0],h:[4,14,-4],c:[12,22,-6],d:[8,16,0],r:'overLow',l:'hip',fl:[.17,.02],fr:[.24,.05,0,20]}],
  [2,{b:[.10,-.03,0],h:[0,-8,7],c:[-4,-12,7],d:[-8,-24,6],r:'vee',l:'hip',fl:[.17,.02],fr:[.24,.05,0,30]}],
  [3,{b:[0,-.10,0],h:[4,8,0],c:[10,10,0],r:'overLow',l:'low'}]]},
 wave:{name:'Vagues',hits:[0,2],keys:[
  [0,{b:[.12,-.05,0],h:[0,0,8],c:[0,8,-20],d:[-4,8,-12],l:[.30,.35,.04],r:[-.17,.41,.06],fl:[.23,0,0,25],fr:[.17,0]}],
  [1,{b:[0,-.09,0],c:[4,0,0],d:[-10,0,0],l:'up',r:'up',fl:[.23,0],fr:[.23,0,.03]}],
  [2,{b:[-.12,-.05,0],h:[0,0,-8],c:[0,-8,20],d:[-4,-8,12],r:[.30,.35,.04],l:[-.17,.41,.06],fl:[.17,0],fr:[.23,0,0,25]}],
  [3,{b:[0,-.09,0],c:[4,0,0],d:[-10,0,0],l:'up',r:'up',fl:[.23,0,.03],fr:[.20,0]}]]},
 star:{name:'Étoile',hits:[0,2],keys:[
  [-.45,{b:[0,.02,0],j:.17,l:'side',r:'side',fl:[.24,0,.10],fr:[.24,0,.10],c:[-8,0,0]}],
  [0,{b:[0,-.10,0],c:[-9,0,0],d:[-14,0,0],l:'vee',r:'vee',fl:[.36,0,0,28],fr:[.36,0,0,28]}],
  [1,{b:[0,-.17,-.03],h:[8,0,0],c:[20,0,0],d:[-2,0,0],l:'cross',r:'cross',fl:[.15,0],fr:[.15,0]}],
  [1.55,{b:[0,.02,0],j:.17,l:'side',r:'side',fl:[.24,0,.10],fr:[.24,0,.10],c:[-8,0,0]}],
  [2,{b:[0,-.10,0],c:[-9,0,0],d:[-14,0,0],l:'vee',r:'vee',fl:[.36,0,0,28],fr:[.36,0,0,28]}],
  [3,{b:[0,-.17,-.03],h:[8,0,0],c:[20,0,0],l:'cross',r:'cross',fl:[.15,0],fr:[.15,0]}]]},
 flex:{name:'Muscles',hits:[0,2],keys:[
  [0,{b:[0,-.07,0],c:[-6,0,0],d:[-6,0,0],l:'flex',r:'flex',fl:[.27,0,0,20],fr:[.27,0,0,20]}],
  [1,{b:[.07,-.04,0],c:[4,14,0],l:'fist',r:'fist',fl:[.27,0],fr:[.27,0,.05]}],
  [2,{b:[-.07,-.09,0],h:[0,0,-6],c:[0,-10,7],d:[-4,-22,0],r:'flex',l:'drop',fl:[.27,0,0,20],fr:[.27,0,0,20]}],
  [3,{b:[0,-.05,0],c:[4,0,0],l:'fist',r:'fist',fl:[.27,0,.05],fr:[.27,0]}]]},
 knees:{name:'Genoux hauts',hits:[0,2],keys:[
  [0,{b:[.09,.0,0],h:[-6,-10,5],c:[6,-20,0],d:[-4,0,0],l:'vee',r:'flex',fr:[.13,.20,.44,12],fl:[.10,0]}],
  [1,{b:[0,-.09,0],c:[8,0,0],l:'fist',r:'fist',fl:[.13,0],fr:[.16,0]}],
  [2,{b:[-.09,.0,0],h:[-6,10,-5],c:[6,20,0],d:[-4,0,0],r:'vee',l:'flex',fl:[.13,.20,.44,12],fr:[.10,0]}],
  [3,{b:[0,-.09,0],c:[8,0,0],l:'fist',r:'fist',fl:[.16,0],fr:[.13,0]}]]},
 sun:{name:'Soleil',hits:[0,2],keys:[
  [0,{b:[0,-.02,0],c:[-6,0,0],d:[-10,0,0],l:'halo',r:'halo',fl:[.20,0],fr:[.20,0]}],
  [1,{b:[.05,-.10,0],c:[2,10,-6],l:[.34,.28,.05],r:[.34,.28,.05],fl:[.32,0,.06],fr:[.20,0]}],
  [2,{b:[0,-.15,0],c:[-4,0,0],d:[-6,0,0],l:'side',r:'side',fl:[.36,0,0,35],fr:[.32,0,0,35]}],
  [3,{b:[-.03,-.09,0],c:[10,0,0],l:[-.05,-.30,.24],r:[-.05,-.30,.24],fl:[.24,0,.05],fr:[.22,0]}]]},
 dab:{name:'Dab',hits:[0,2],keys:[
  [0,{b:[-.05,-.12,0],h:[2,12,0],c:[14,24,-8],d:[26,26,-14],l:[.36,.29,.0],r:[-.36,.20,.20],fl:[.30,.04,0,25],fr:[.24,-.02,0,20]}],
  [1,{b:[0,-.03,0],c:[-6,0,0],d:[-8,0,0],l:'fist',r:'fist',fl:[.26,0],fr:[.26,0]}],
  [2,{b:[.05,-.12,0],h:[2,-12,0],c:[14,-24,8],d:[26,-26,14],r:[.36,.29,.0],l:[-.36,.20,.20],fr:[.30,.04,0,25],fl:[.24,-.02,0,20]}],
  [3,{b:[0,-.03,0],c:[-6,0,0],d:[-8,0,0],l:'low',r:'low',fl:[.22,0],fr:[.22,0]}]]},
 hips:{name:'Déhanché',hits:[0,2],keys:[
  [0,{b:[.15,-.05,0],h:[0,6,15],c:[0,-6,-14],d:[-4,14,-6],l:'hip',r:'hip',fl:[.18,0],fr:[.20,0,0,20]}],
  [.5,{b:[.07,-.08,.02],l:'hip',r:'hip',fl:[.18,0],fr:[.20,0]}],
  [1,{b:[.15,-.04,0],h:[0,6,15],c:[0,-6,-14],d:[-4,14,-6],l:'hip',r:'hip',fl:[.18,0],fr:[.20,0,0,20]}],
  [2,{b:[-.15,-.05,0],h:[0,-6,-15],c:[0,6,14],d:[-4,-14,6],l:'hip',r:'hip',fl:[.20,0,0,20],fr:[.18,0]}],
  [2.5,{b:[-.07,-.08,.02],l:'hip',r:'hip',fl:[.20,0],fr:[.18,0]}],
  [3,{b:[-.15,-.04,0],h:[0,-6,-15],c:[0,6,14],d:[-4,-14,6],l:'hip',r:'hip',fl:[.20,0,0,20],fr:[.18,0]}]]},
 surf:{name:'Surf',hits:[0,2],keys:[
  [0,{b:[.10,-.25,0],h:[6,30,0],c:[4,16,-10],d:[-4,20,4],l:[.44,.13,.06],r:[.42,-.14,-.03],fl:[.42,0,0,60],fr:[.36,0,0,15]}],
  [1,{b:[0,-.16,0],h:[4,0,0],c:[8,0,0],l:'side',r:'side',fl:[.42,0],fr:[.36,0]}],
  [2,{b:[-.10,-.25,0],h:[6,-30,0],c:[4,-16,10],d:[-4,-20,-4],r:[.44,.13,.06],l:[.42,-.14,-.03],fl:[.42,0,0,15],fr:[.36,0,0,60]}],
  [3,{b:[0,-.14,0],h:[4,0,0],c:[10,0,0],l:'low',r:'low',fl:[.30,0,.05],fr:[.30,0]}]]},
 lunge:{name:'Fente',hits:[0,2],keys:[
  [0,{b:[.19,-.17,0],h:[0,10,4],c:[2,16,-12],d:[-2,34,0],l:'punch',r:'hip',fl:[.40,.03,0,45],fr:[.30,0,0,5]}],
  [1,{b:[0,-.04,0],c:[4,0,0],l:'guard',r:'guard',fl:[.18,0],fr:[.22,0]}],
  [2,{b:[-.19,-.17,0],h:[0,-10,-4],c:[2,-16,12],d:[-2,-34,0],r:'punch',l:'hip',fr:[.40,.03,0,45],fl:[.30,0,0,5]}],
  [3,{b:[0,-.04,0],c:[4,0,0],l:'guard',r:'guard',fl:[.20,0],fr:[.18,0]}]]},
 roll:{name:'Moulinet',hits:[2],keys:[
  [0,{b:[-.08,-.14,0],h:[4,-10,0],c:[14,-10,6],l:[-.10,-.20,.30],r:[-.06,-.06,.22]}],
  [.5,{b:[-.04,-.16,0],h:[4,-6,0],c:[14,-4,4],l:[-.10,-.05,.21],r:[-.06,-.18,.32]}],
  [1,{b:[0,-.12,0],c:[10,4,0],l:[-.10,-.10,.32],r:[-.06,.05,.24]}],
  [1.5,{b:[.05,-.08,0],c:[4,8,-4],l:[-.08,.10,.22],r:[-.06,-.04,.32]}],
  [2,{b:[.12,-.05,0],h:[0,8,8],c:[-6,16,-8],d:[-10,28,-6],l:'vee',r:'low',fl:[.28,.03,0,30],fr:[.20,0]}],
  [3,{b:[0,-.12,0],c:[10,0,0],l:'fist',r:'fist',fl:[.24,0],fr:[.20,0]}]]},
 spin:{name:'Tour',hits:[2],keys:[
  [0,{b:[0,-.11,0],c:[6,-26,0],l:'cross',r:'low',fl:[.20,.04],fr:[.20,0]}],
  [.55,{b:[0,-.02,0],l:'cross',r:'cross',y:120,fl:[.10,0,.02],fr:[.10,0,.06]}],
  [1.1,{b:[0,0,0],l:'cross',r:'cross',y:260,fl:[.10,0,.06],fr:[.10,0,.02]}],
  [2,{b:[.09,-.12,0],h:[0,0,6],c:[-8,0,-4],d:[-8,14,0],l:'vee',r:'side',y:360,fl:[.34,.02,0,30],fr:[.30,0,0,30]}],
  [3,{b:[0,-.08,0],c:[4,0,0],l:'low',r:'low',y:360,fl:[.22,0],fr:[.22,0]}]]},
 jump:{name:'Saut',hits:[0,2],keys:[
  [-.5,{b:[0,-.14,0],h:[10,0,0],c:[12,0,0],l:'low',r:'low',fl:[.18,0],fr:[.18,0]}],
  [0,{b:[0,.02,0],j:.24,c:[-8,0,0],d:[-14,0,0],l:'up',r:'up',fl:[.19,-.03,.12],fr:[.19,-.03,.12]}],
  [.8,{b:[0,-.24,-.05],h:[16,0,0],c:[20,0,0],d:[-10,0,0],l:'knees',r:'knees',fl:[.24,0],fr:[.24,0]}],
  [2,{b:[0,-.30,-.08],h:[18,0,0],c:[16,0,0],d:[-22,0,0],l:[.14,-.33,.18],r:[.14,-.33,.18],fl:[.33,0,0,38],fr:[.33,0,0,38]}],
  [3,{b:[0,-.10,0],c:[6,0,0],l:'fist',r:'fist',fl:[.24,0],fr:[.24,0]}]]},
 clap:{name:'Clap',hits:[0,2],keys:[
  [0,{b:[.08,-.07,0],h:[0,0,6],c:[-4,8,-5],d:[-4,10,0],l:'side',r:'side',fl:[.27,0,0,25],fr:[.20,0]}],
  [1,{b:[-.02,-.10,0],c:[8,0,0],l:'clap',r:'clap',fl:[.27,0],fr:[.13,0,.03]}],
  [2,{b:[-.06,-.02,0],c:[-6,-6,4],d:[-14,0,0],l:'roof',r:'roof',fl:[.17,0],fr:[.22,0]}],
  [3,{b:[0,-.10,0],c:[6,0,0],l:'low',r:'low',fl:[.14,0,.03],fr:[.22,0]}]]},
 guitar:{name:'Guitare',hits:[0,2],keys:[
  [0,{b:[.05,-.15,.05],h:[-8,-12,0],c:[-10,-14,10],d:[-6,-10,10],l:[.38,.08,.18],r:[-.02,-.33,.20],fl:[.32,.05,0,35],fr:[.30,0,0,25]}],
  [.5,{b:[.05,-.13,.05],h:[-8,-12,0],c:[-8,-12,9],l:[.38,.08,.18],r:[.05,-.24,.24],fl:[.32,.05],fr:[.30,0]}],
  [1,{b:[.05,-.17,.05],h:[-8,-12,0],c:[-10,-14,10],d:[6,-10,8],l:[.36,.10,.18],r:[-.02,-.36,.20],fl:[.32,.05],fr:[.30,0]}],
  [2,{b:[0,-.13,.03],h:[-6,-14,0],c:[-14,-20,6],d:[-14,-16,6],l:[.38,.05,.18],r:[.16,.42,.05],fl:[.32,.05,0,35],fr:[.30,0,0,25]}],
  [2.6,{b:[0,-.15,.03],h:[-4,-12,0],c:[0,-10,6],l:[.38,.05,.18],r:[-.04,-.32,.24],fl:[.32,.05],fr:[.30,0]}],
  [3.2,{b:[0,-.12,0],c:[6,0,0],l:'drop',r:'low',fl:[.28,0],fr:[.26,0]}]]},
 swim:{name:'Balancier',hits:[0,2],keys:[
  [0,{b:[.10,-.10,0],h:[0,14,-4],c:[2,10,-12],d:[-2,16,0],l:[.40,-.20,.0],r:[-.34,-.26,.20],fl:[.22,0],fr:[.22,0,0,25]}],
  [1,{b:[-.10,-.10,0],h:[0,-14,4],c:[2,-10,12],d:[-2,-16,0],r:[.40,-.20,.0],l:[-.34,-.26,.20],fl:[.22,0,0,25],fr:[.22,0]}],
  [2,{b:[.10,-.10,0],h:[0,14,-4],c:[2,10,-12],d:[-2,16,0],l:[.40,-.20,.0],r:[-.34,-.26,.20],fl:[.22,0],fr:[.22,0,0,25]}],
  [2.5,{b:[-.08,-.12,0],h:[0,-14,4],c:[2,-10,12],r:[.38,-.22,.0],l:[-.32,-.26,.20],fl:[.22,0],fr:[.22,0]}],
  [3,{b:[.08,-.12,0],h:[0,14,-4],c:[2,10,-12],l:[.38,-.22,.0],r:[-.32,-.26,.20],fl:[.22,0],fr:[.22,0]}]]}
};
// Kata: long, strong stances. `say` is the order shown to the players.
const wide={fl:[.33,0,0,32],fr:[.33,0,0,32]};
const KATA={
 garde:{name:'Garde',say:'En garde !',hits:[0],keys:[[0,{b:[-.06,-.18,0],h:[0,-18,0],c:[4,-14,0],d:[0,22,0],l:[.26,.10,.26],r:[-.02,-.10,.24],fl:[.32,.10,0,40],fr:[.28,-.08,0,20]}],[2.4,{b:[-.04,-.22,0],h:[0,-18,0],c:[5,-14,0],d:[0,22,0],l:[.27,.12,.26],r:[-.02,-.08,.24],fl:[.32,.10,0,40],fr:[.28,-.08,0,20]}]]},
 charge:{name:'Concentration',say:'Serre les poings !',hits:[0],keys:[[0,{b:[0,-.24,0],h:[6,0,0],c:[8,0,0],d:[-4,0,0],l:[.27,-.24,.12],r:[.27,-.24,.12],...wide}],[2.6,{b:[0,-.30,0],h:[8,0,0],c:[12,0,0],d:[4,0,0],l:[.25,-.20,.14],r:[.25,-.20,.14],...wide}]]},
 eveil:{name:'Éveil',say:'Crie de toutes tes forces !',hits:[0],keys:[[-1,{b:[0,-.34,0],h:[14,0,0],c:[24,0,0],d:[16,0,0],l:'cross',r:'cross',...wide}],[0,{b:[0,-.10,0],h:[-4,0,0],c:[-16,0,0],d:[-22,0,0],l:[.40,-.20,.02],r:[.40,-.20,.02],fl:[.38,0,0,32],fr:[.38,0,0,32]}],[2.8,{b:[0,-.13,0],h:[-4,0,0],c:[-18,0,0],d:[-26,0,0],l:[.42,-.14,.02],r:[.42,-.14,.02],fl:[.38,0,0,32],fr:[.38,0,0,32]}]]},
 poing:{name:'Poing',say:'Coup de poing !',hits:[0],keys:[[0,{b:[.17,-.19,0],h:[0,14,0],c:[2,26,-8],d:[0,30,0],l:[.46,.08,.06],r:[-.02,-.12,.20],fl:[.40,.03,0,50],fr:[.30,0,0,8]}],[1.2,{b:[.02,-.14,0],l:'guard',r:'guard',fl:[.32,0],fr:[.30,0]}]]},
 pied:{name:'Pied',say:'Coup de pied !',hits:[0],keys:[[-1,{b:[-.10,-.08,0],c:[4,0,4],l:'guard',r:'guard',fl:[.14,.16,.40],fr:[.10,0]}],[0,{b:[-.16,.02,0],h:[0,0,-16],c:[0,-8,20],d:[0,26,-4],l:[.20,-.02,.16],r:[.10,-.05,.22],fl:[.66,.02,.50,60],fr:[.06,0,0,25]}],[1.4,{b:[-.06,-.10,0],c:[4,0,4],l:'guard',r:'guard',fl:[.22,.10,.10],fr:[.10,0]}],[2.4,{b:[0,-.16,0],c:[5,0,0],l:'guard',r:'guard',...wide}]]},
 bloc:{name:'Bouclier',say:'Bouclier ! Croise les bras !',hits:[0],keys:[[0,{b:[0,-.22,0],h:[4,0,0],c:[6,0,0],d:[-8,0,0],l:[-.20,.30,.18],r:[-.20,.30,.22],...wide}],[2.4,{b:[0,-.26,0],h:[4,0,0],c:[8,0,0],d:[-8,0,0],l:[-.20,.29,.18],r:[-.20,.29,.22],...wide}]]},
 orbe:{name:'Kaméhaméha',say:'Mains en coupe à la hanche !',hits:[0,4,8],keys:[
   [-1.6,{...wide,b:[0,-.16,0],l:[-.09,-.09,.34],r:[-.09,-.09,.34]}],
   ...[0,2,4,6,8,10,11.1].map(t=>[t,{b:[-.08,-.27-.04*(t/11),0],h:[4,-22,-3],c:[6,-24,4],d:[0,31,0],
    l:[-.33,-.18,.19],r:[.06,-.34,.14],fl:[.36,.14,0,26],fr:[.36,-.14,0,34],cup:1}])]},
 vague:{name:'Kaméhaméha !',say:'Pousse les deux mains devant toi !',hits:[0,4,8],keys:[
   ...[0,1.3,4,8,10.7].map(t=>[t,{b:[.08,-.18+(t===0?.04:0),.04],h:[4,28,2],c:[6,19,-3],d:[-8,20,0],
    l:[-.10,.03,.42],r:[-.10,.03,.42],fl:[.36,.14,0,26],fr:[.36,-.14,0,34],cup:1,thrust:1}])]},
 ciel:{name:'Nova',say:'Levez les bras ! Donnez votre énergie !',hits:[0],keys:[[0,{b:[0,-.08,0],c:[-8,0,0],d:[-22,0,0],l:[.20,.41,.04],r:[.20,.41,.04],fl:[.28,0,0,24],fr:[.28,0,0,24]}],[2,{b:[0,-.13,0],c:[-10,0,0],d:[-26,0,0],l:[.24,.38,.05],r:[.24,.38,.05],fl:[.28,0,0,24],fr:[.28,0,0,24]}]]},
 lancer:{name:'Nova des héros',say:'Lancez la Nova !',hits:[0],keys:[[-.7,{b:[0,-.04,-.05],h:[-6,0,0],c:[-16,0,0],l:[.12,.44,-.05],r:[.12,.44,-.05],...wide}],[0,{b:[0,-.26,.05],h:[10,0,0],c:[18,0,0],d:[-14,0,0],l:[.12,-.05,.42],r:[.12,-.05,.42],fl:[.34,.10,0,35],fr:[.32,-.12,0,20]}],[2.6,{b:[0,-.20,.05],h:[8,0,0],c:[12,0,0],d:[-14,0,0],l:[.14,.04,.42],r:[.14,.04,.42],fl:[.34,.10,0,35],fr:[.32,-.12,0,20]}]]},
 victoire:{name:'Victoire',say:'Vous avez sauvé le monde !',hits:[0],keys:[[0,{b:[.07,-.06,0],h:[0,0,5],c:[-10,-8,5],d:[-16,-14,0],r:[.12,.44,.03],l:'hip',fl:[.26,.03,0,30],fr:[.26,0,0,25]}],[2.4,{b:[.07,-.09,0],h:[0,0,5],c:[-12,-8,5],d:[-18,-14,0],r:[.13,.43,.03],l:'hip',fl:[.26,.03,0,30],fr:[.26,0,0,25]}]]}
};
// A dash mirrors the move. Each phrase is eight bars or fewer, with a refrain that returns.
const ROUTINES=[
 'hips disco disco- clap wave lunge sun roll star flex dab spin hips- disco disco- clap surf knees guitar roll- star flex dab spin'.split(' '),
 'clap wave disco disco- knees lunge roll sun spin star dab flex clap- wave- guitar surf roll- jump star dab'.split(' '),
 'jump knees lunge flex star dab surf spin roll roll- guitar guitar- jump swim swim- clap star dab surf spin- knees lunge flex star'.split(' ')
];
const NEUTRAL={b:[0,-.05,0],h:[0,0,0],c:[2,0,0],d:[0,0,0],l:'down',r:'down',fl:[.16,0],fr:[.16,0],y:0,j:0};
// 32 numbers: b3 h3 c3 d3 l3 r3 fl4 fr4 y j (+ hand radii, computed)
function encode(k,flip){
 const g=n=>k[n]??NEUTRAL[n],hand=n=>typeof g(n)==='string'?HANDS[g(n)]:g(n),f=n=>{const v=g(n);return [v[0],v[1],v[2]||0,(v[3]??12)]};
 const s=flip?-1:1,b=g('b'),r3=n=>{const v=g(n);return [v[0]*RAD,v[1]*RAD*s,v[2]*RAD*s]};
 return [b[0]*s,b[1]<0?b[1]*(.55-b[1]*.6):b[1],b[2],...r3('h'),...r3('c'),...r3('d'),...hand(flip?'r':'l'),...hand(flip?'l':'r'),...f(flip?'fr':'fl'),...f(flip?'fl':'fr'),g('y')*RAD*s,g('j'),k.cup||0,k.thrust||0]
}
const YAW=26,JUMP=27,FEET=18,CUP=28,THRUST=29,WIDTH=30;
/** Lays a routine on a timeline: spline keys for the body, pictograms for the players. */
function choreograph(routine,beats){
 return arrange(Array.from({length:Math.max(1,Math.floor((beats-3)/4))},(_,n)=>[4*n,routine[n%routine.length]]),MOVES,Math.max(1,Math.floor((beats-3)/4))*4)
}
/** script: [beat, move id with an optional dash]. `end` is the beat of the closing pose. */
function arrange(script,moves,end,last=true){
 const keys=[[-6,encode({})],[-1.2,encode({b:[0,-.10,0],l:'low',r:'low'})]],hits=[];let turned=0;
 for(const [start,code] of script){
  const [,id,flip]=/^(\w+)(-?)$/.exec(code),move=moves[id];
  for(const [at,k] of move.keys){
   if(at>0&&script.some(([b])=>b>start&&b<start+at+.3))continue; // cut short by the next move
   const v=encode(k,flip);v[YAW]+=turned;
   while(keys.length&&keys.at(-1)[0]>start+at-.3)keys.pop(); // a move that anticipates replaces the end of the previous one
   keys.push([start+at,v])
  }
  turned+=move.keys.at(-1)[1].y?(flip?-1:1)*2*Math.PI:0;
  move.hits.forEach(h=>hits.push({beat:start+h,pose:id+(flip||'')+h,name:move.name,say:move.say}))
 }
 const pose=encode({b:[.06,-.10,0],c:[-8,0,-4],d:[-12,0,0],l:'vee',r:'vee',fl:[.32,0,0,30],fr:[.30,0,0,30]});pose[YAW]=turned;
 if(last){keys.push([end,pose],[end+90,pose]);hits.push({beat:end,pose:'star0',name:'Final !'})}else keys.push([end+90,keys.at(-1)[1]]);
 return {keys,hits}
}
/** Hermite interpolation with softened tangents. Feet move in the middle of a segment and lift on the way. */
function samplePose(keys,beat,out){
 let i=out.i||0;if(i>=keys.length-1||keys[i][0]>beat)i=0;while(i<keys.length-2&&keys[i+1][0]<=beat)i++;out.i=i;
 const [ta,a]=keys[i],[tb,b]=keys[i+1],[tz,z]=keys[Math.max(0,i-1)],[tc,c]=keys[Math.min(keys.length-1,i+2)],len=tb-ta,u=clamp((beat-ta)/len);
 // Accents: leave gently, arrive early, then settle
 const w=u<1?1-Math.pow(1-u,1.35):1,w2=w*w,w3=w2*w,h1=2*w3-3*w2+1,h2=w3-2*w2+w,h3=1-h1,h4=w3-w2,T=.42;
 for(let n=0;n<WIDTH;n++){
  const ma=(b[n]-z[n])/Math.max(.4,tb-tz)*len*T,mb=(c[n]-a[n])/Math.max(.4,tc-ta)*len*T;
  out[n]=a[n]*h1+ma*h2+b[n]*h3+mb*h4
 }
 // Hands travel on arcs around the shoulder instead of cutting through the body
 for(const o of [12,15]){
  const R=k=>Math.hypot(k[o],k[o+1],k[o+2]),want=R(a)*h1+R(b)*h3,l=Math.hypot(out[o],out[o+1],out[o+2])||1,s=1+(want/l-1)*.75;
  for(let n=o;n<o+3;n++)out[n]*=Math.min(s,2.2)
 }
 for(const [o,from,to] of [[FEET,.0,.62],[FEET+4,.12,.78]]){
  const v=ease((u-from)/(to-from)),far=Math.hypot(b[o]-a[o],b[o+1]-a[o+1])+Math.abs(b[YAW]-a[YAW])*.05;
  for(let n=o;n<o+4;n++)out[n]=a[n]+(b[n]-a[n])*v;
  out[o+2]+=Math.sin(Math.PI*v)*Math.min(.09,far*.5)
 }
 out[JUMP]=Math.max(0,out[JUMP]);return out
}

// ---------- skeleton solver
const BONE={};DANCER_DATA[0].bones.slice(0,21).forEach((n,i)=>BONE[n]=i);
const REST=DANCER_DATA[0].rest,restOf=n=>REST[BONE[n]],segment=(a,b)=>V3.len(V3.sub(restOf(a),restOf(b)));
const UPPER=segment('armL','foreL'),FORE=segment('foreL','handL'),THIGH=segment('thighL','shinL'),SHIN=segment('shinL','footL');
// Spring response per channel group: [frequency Hz, damping]. The body leads, hands and head follow through.
const RESPONSE=[...Array(3).fill([5.2,.86]),...Array(3).fill([5,.8]),...Array(3).fill([4.6,.7]),...Array(3).fill([3.6,.62]),...Array(6).fill([5.6,.66])];
class Dancer{
 constructor(data,index){
  this.data=data;this.index=index;this.count=data.bones.length;
  this.q=data.bones.map(()=>[0,0,0,1]);this.p=data.rest.map(r=>[...r]);this.matrices=new Float32Array(this.count*12);
  this.springs=data.springs.map(s=>{const i=data.bones.indexOf(s.name);return {...s,i,parent:data.parents[i],rest:V3.sub(s.tip,data.rest[i]),length:V3.len(V3.sub(s.tip,data.rest[i])),pos:null,vel:[0,0,0]}});
  this.pose=new Float32Array(WIDTH);this.x=new Float32Array(18);this.v=new Float32Array(18);this.fresh=true;this.home=[0,0,0];this.handVel=[[0,0,0],[0,0,0]];this.handAt=[null,null]
 }
 /** Advances to a beat. `groove` is the bounce that never stops, `dt` drives the springs. */
 update(keys,beat,dt,{groove=1,bpm=120,still=false}={}){
  const lead=still?0:.052*bpm/60,p=samplePose(keys,beat+lead+(this.index-1)*(still?0:.018),this.pose),x=this.x,v=this.v;
  if(this.fresh||still){for(let n=0;n<18;n++){x[n]=p[n];v[n]=0}}
  else for(let left=Math.min(dt,.1);left>1e-5;){
   const h=Math.min(left,1/120);left-=h;
   for(let n=0;n<18;n++){const [f,z]=RESPONSE[n],w=2*Math.PI*f;v[n]+=h*(w*w*(p[n]-x[n])-2*z*w*v[n]);x[n]+=h*v[n]}
  }
  this.solve(x,p,beat,dt,groove,still);this.fresh=false
 }
 solve(x,p,beat,dt,groove,still){
  const q=this.q,w=this.p,B=BONE,tau=2*Math.PI,air=p[JUMP],g=groove*(1-clamp(air*8)),down=.5+.5*Math.cos(tau*beat),half=Math.sin(Math.PI*beat);
  const own=1+(this.index-1)*.06,dy=-g*own*(.030*Math.pow(down,1.5)),sway=g*.016*half;
  const root=Q.axis(0,1,0,p[YAW]),place=v=>V3.add(this.home,Q.rot(root,v));
  // Free hands pull the chest and shoulders with them
  const reach=(x[13]-x[16])*.20,twist=(x[17]-x[14])*.22;
  const hipsPos=[x[0]+sway,restOf('hips')[1]+x[1]+dy+air,x[2]];
  q[B.hips]=Q.mul(root,Q.euler(x[3]+g*.03*down,x[4],x[5]+sway*2.4));w[B.hips]=place(hipsPos);
  const chest=[x[6]+g*(.055*down-.02),x[7]+twist+g*.05*half,x[8]+reach-sway*3];
  const attach=(n,parent,local)=>{q[B[n]]=Q.mul(q[B[parent]],local);w[B[n]]=V3.add(w[B[parent]],Q.rot(q[B[parent]],V3.sub(restOf(n),restOf(parent))))};
  attach('spine','hips',Q.euler(chest[0]*.42,chest[1]*.4,chest[2]*.45));
  attach('chest','spine',Q.euler(chest[0]*.58,chest[1]*.6,chest[2]*.55));
  const nod=g*.10*Math.pow(down,2);
  // The neck cancels part of the chest motion so the face keeps looking at the players
  const look=[x[9]-chest[0]*.55-x[3]*.5+nod,x[10]-chest[1]*.62-x[4]*.6,x[11]-chest[2]*.5-x[5]*.5-sway*2];
  attach('neck','chest',Q.euler(look[0]*.45,look[1]*.45,look[2]*.45));attach('head','neck',Q.euler(look[0]*.55,look[1]*.55,look[2]*.55));
  const facing=Q.mul(root,Q.euler(chest[0]*.4+x[3]*.4,chest[1]*.55+x[4]*.5,chest[2]*.6+x[5]*.4));
  [['L',1,12],['R',-1,15]].forEach(([k,s,o],j)=>{
   const h=[x[o]*s,x[o+1],x[o+2]],lift=clamp((x[o+1]+.1)/.55,-.2,1),clav='clav'+k,arm='arm'+k,fore='fore'+k,hand='hand'+k;
   attach(clav,'chest',Q.euler(0,-s*clamp(x[o+2],-.2,.4)*.45,s*(lift*.42+g*.05*down)));
   w[B[arm]]=V3.add(w[B[clav]],Q.rot(q[B[clav]],V3.sub(restOf(arm),restOf(clav))));
   // The two wrists share a moving target, independent of shoulder rotation.
   const S=w[B[arm]],cup=clamp(p[CUP]),thrust=clamp(p[THRUST]);
   const load=[-.228+.016*s,-.218+.099*s,.178],fire=[.312+.04*s,.042+.065*s,.344];
   const aimAt=V3.add(w[B.chest],V3.mix(load,fire,thrust));
   const to=V3.mix(Q.rot(facing,h),V3.sub(aimAt,S),cup),len=clamp(V3.len(to),.10,UPPER+FORE-.004),axis=V3.norm(to);
   // Elbow direction: out and down, further back when the hand comes close to the body
   const inward=clamp(-x[o]*3+.3),raised=clamp(x[o+1]*2.4);
   let pole=Q.rot(facing,[s*(.75+.35*raised),-.75+.35*raised,-.55+.25*raised-.35*inward*(1-raised)]);
   pole=V3.norm(V3.mad(pole,axis,-V3.dot(pole,axis)));
   const a=(len*len+UPPER*UPPER-FORE*FORE)/(2*len),e=V3.mad(V3.mad(S,axis,a),pole,Math.sqrt(Math.max(0,UPPER*UPPER-a*a))),W=V3.mad(S,axis,len);
   const n=V3.norm(V3.cross(pole,axis)),d0=[s,0,0],n0=[0,-s,0],du=V3.norm(V3.sub(e,S)),df=V3.norm(V3.sub(W,e));
   q[B[arm]]=Q.frame(d0,n0,du,n);w[B[fore]]=e;q[B[fore]]=Q.frame(d0,n0,df,n);w[B[hand]]=W;
   // Loose wrists: the hand trails behind its own speed
   const vel=this.handVel[j],prev=this.handAt[j];
   if(prev&&dt>1e-4&&!still){const f=1-Math.exp(-dt*22);for(let i=0;i<3;i++)vel[i]+=((W[i]-prev[i])/dt-vel[i])*f}else vel.fill(0);
   this.handAt[j]=W;
   const speed=V3.len(vel),aim=V3.norm(V3.mad(df,vel,-.13/Math.max(1,speed*.28)));
   q[B[hand]]=Q.mul(Q.arc(df,aim),q[B[fore]]);
   if(cup>.01){
    // Roll the palms inward around the orb and flatten them during release.
    const tip=V3.norm(V3.mix([.80,-.30*s,.48],[.06,.96,.04*s],thrust));
    const inward=V3.mix([0,-s,0],[.65,0,.76],thrust);
    const normal=V3.norm(V3.cross(tip,V3.cross(inward,tip)));
    const hold=Q.frame(d0,[0,-1,0],tip,normal),start=q[B[hand]];
    const sign=hold.reduce((n,x,k)=>n+x*start[k],0)<0?-1:1;
    const blend=start.map((x,k)=>x*(1-cup)+hold[k]*sign*cup);
    const norm=Math.hypot(...blend);q[B[hand]]=blend.map(v=>v/norm)
   }
  });
  [['L',1,FEET],['R',-1,FEET+4]].forEach(([k,s,o])=>{
   const thigh='thigh'+k,shin='shin'+k,foot='foot'+k,toe='toe'+k,lift=p[o+2]+air,yaw=s*p[o+3]*RAD;
   w[B[thigh]]=V3.add(w[B.hips],Q.rot(q[B.hips],V3.sub(restOf(thigh),restOf('hips'))));
   const H=w[B[thigh]],dir=Q.mul(root,Q.axis(0,1,0,yaw)),ball=place([s*p[o],lift+.03,p[o+1]+.06]),max=THIGH+SHIN-.006;
   const ankle=t=>V3.add(ball,Q.rot(Q.mul(dir,Q.axis(1,0,0,t)),[0,.055,-.12]));
   // Heel comes off the floor when the leg is too short, or hangs when the foot is in the air
   let t=clamp(lift*1.7,0,.65);for(let i=0;i<14&&V3.len(V3.sub(ankle(t),H))>max&&t<1.15;i++)t+=.085;
   let A=ankle(t),to=V3.sub(A,H),len=V3.len(to);if(len>max){A=V3.mad(H,to,max/len);len=max}
   const axis=V3.mul(to,1/(V3.len(to)||1));let pole=V3.add(Q.rot(dir,[s*.10,0,1]),Q.rot(q[B.hips],[s*.12,0,.4]));pole=V3.norm(V3.mad(pole,axis,-V3.dot(pole,axis)));
   const a=(len*len+THIGH*THIGH-SHIN*SHIN)/(2*len),K=V3.mad(V3.mad(H,axis,a),pole,Math.sqrt(Math.max(0,THIGH*THIGH-a*a))),n=V3.norm(V3.cross(pole,axis));
   q[B[thigh]]=Q.frame([0,-1,0],[1,0,0],V3.norm(V3.sub(K,H)),n);w[B[shin]]=K;q[B[shin]]=Q.frame([0,-1,0],[1,0,0],V3.norm(V3.sub(A,K)),n);
   w[B[foot]]=A;q[B[foot]]=Q.mul(dir,Q.axis(1,0,0,t));
   w[B[toe]]=V3.add(A,Q.rot(q[B[foot]],V3.sub(restOf(toe),restOf(foot))));q[B[toe]]=Q.mul(dir,Q.axis(1,0,0,lift>.03?t*.8:0))
  });
  for(const s of this.springs)this.follow(s,dt,still);
  const m=this.matrices;
  for(let i=0;i<this.count;i++){
   const [a,b,c,d]=q[i],r=this.data.rest[i],t=w[i],o=i*12;
   const R=[1-2*(b*b+c*c),2*(a*b-c*d),2*(a*c+b*d),2*(a*b+c*d),1-2*(a*a+c*c),2*(b*c-a*d),2*(a*c-b*d),2*(b*c+a*d),1-2*(a*a+b*b)];
   for(let k=0;k<3;k++){m[o+4*k]=R[3*k];m[o+4*k+1]=R[3*k+1];m[o+4*k+2]=R[3*k+2];m[o+4*k+3]=t[k]-R[3*k]*r[0]-R[3*k+1]*r[1]-R[3*k+2]*r[2]}
  }
 }
 /** Hair, ears and skirt panels: a damped particle at the tip of each bone. */
 follow(s,dt,still){
  const q=this.q,w=this.p,rest=this.data.rest,at=V3.add(w[s.parent],Q.rot(q[s.parent],V3.sub(rest[s.i],rest[s.parent])));
  let goal=V3.add(at,Q.rot(q[s.parent],s.rest));
  if(s.leg){const t=BONE['thigh'+s.leg],b=V3.add(w[t],Q.rot(q[t],V3.sub(s.tip,rest[t])));goal=V3.mix(goal,b,.62)}
  if(!s.pos||still||V3.len(V3.sub(s.pos,goal))>1){s.pos=goal;s.vel=[0,0,0]}
  for(let left=Math.min(dt,.1);left>1e-5&&!still;){
   const h=Math.min(left,1/120);left-=h;
   for(let k=0;k<3;k++){s.vel[k]+=h*(s.k*(goal[k]-s.pos[k])-s.c*s.vel[k]-(k===1&&!s.leg?.9:0));s.pos[k]+=h*s.vel[k]}
   s.pos=V3.mad(at,V3.norm(V3.sub(s.pos,at)),s.length)
  }
  w[s.i]=at;const parent=q[s.parent];
  q[s.i]=Q.mul(Q.arc(V3.norm(Q.rot(parent,s.rest)),V3.norm(V3.sub(s.pos,at))),parent)
 }
}

// ---------- pictograms and scoring silhouettes, both drawn from the real pose
const POSES={};
{
 const solver=new Dancer(DANCER_DATA[0],1),shot=(key,flip)=>{solver.fresh=true;solver.update([[-1,encode(key,flip)],[1,encode(key,flip)]],0,0,{groove:0,still:true});return Object.fromEntries(Object.keys(BONE).map(n=>[n,[...solver.p[BONE[n]]]]))};
 for(const [kind,moves] of [['danse',MOVES],['kata',KATA]])for(const [id,move] of Object.entries(moves))for(const flip of ['','-'])for(const h of move.hits){
  const i=move.keys.findIndex(k=>k[0]===h),before=move.keys[i-1]||move.keys.at(-1),key={...move.keys[i][1],y:0};
  POSES[id+flip+h]={joints:shot(key,flip),from:shot({...before[1],y:0},flip),name:move.name,kind}
 }
}
/** Draws a front view. `flat` gives the bare silhouette the camera is compared with. */
function drawPose(c,pose,x,y,size,color,flat=false){
 const j=pose.joints,P=n=>{const v=Array.isArray(n)?n:j[n];return [x+v[0]*size,y-(v[1]-.86)*size]};
 const limb=(w,...pts)=>{c.lineWidth=w*size;c.beginPath();pts.forEach((p,i)=>{const [a,b]=P(p);i?c.lineTo(a,b):c.moveTo(a,b)});c.stroke()};
 const end=(a,b,k)=>j[b].map((v,i)=>v+(v-j[a][i])*k),head=j.head.map((v,i)=>v+(v-j.neck[i])*1.75),low=j.toeL[2]>j.toeR[2]?['R','L']:['L','R'];
 const body=grow=>{
  c.lineCap=c.lineJoin='round';
  for(const s of low){limb(.150+grow,'thigh'+s,'shin'+s);limb(.125+grow,'shin'+s,'foot'+s);limb(.10+grow,'foot'+s,'toe'+s)}
  limb(.24+grow,'hips','chest');limb(.17+grow,'armL','armR');limb(.15+grow,'chest','neck');
  for(const s of ['L','R']){limb(.115+grow,'arm'+s,'fore'+s,'hand'+s);limb(.13+grow,'hand'+s,end('fore'+s,'hand'+s,.22))}
  c.beginPath();c.ellipse(...P(head),(.128+grow/2)*size,(.150+grow/2)*size,0,0,7);c.fill()
 };
 if(flat){c.strokeStyle=c.fillStyle=color;body(0);return}
 c.save();c.shadowColor=color;c.shadowBlur=size*.16;c.strokeStyle=c.fillStyle=color;body(.085);c.restore();
 c.strokeStyle=c.fillStyle='#fff';body(0);
 // Arrow along the path of the hand that travels most
 const gone=s=>Math.hypot(j['hand'+s][0]-pose.from['hand'+s][0],j['hand'+s][1]-pose.from['hand'+s][1]);
 for(const s of ['L','R'])if(gone(s)>.42&&gone(s)>=gone(s==='L'?'R':'L')-.05){
  const a=P(V3.mix(pose.from['hand'+s],j['hand'+s],.25)),b=P(end('fore'+s,'hand'+s,.1)),o=(s==='L'?1:-1)*size*.30,m=[(a[0]+b[0])/2+o,(a[1]+b[1])/2],t=Math.atan2(b[1]-m[1],b[0]-m[0]),r=size*.13;
  const path=()=>{c.beginPath();c.moveTo(...a);c.quadraticCurveTo(...m,...b);c.stroke();c.beginPath();c.moveTo(b[0]+Math.cos(t-2.5)*r,b[1]+Math.sin(t-2.5)*r);c.lineTo(...b);c.lineTo(b[0]+Math.cos(t+2.5)*r,b[1]+Math.sin(t+2.5)*r);c.stroke()};
  c.strokeStyle='#1b0b45';c.lineWidth=size*.11;path();c.strokeStyle='#ffe94d';c.lineWidth=size*.055;path()
 }
}
