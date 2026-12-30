'use strict';
// Kata: the filmed players become energy guardians. Script, body anchors, costumes and powers.
// The three guardians (Foudre, Comète, Volcan), their energy and their powers are original DanceKid designs.

const SCRIPT=[[0,'garde'],[4,'garde-'],[8,'charge'],[12,'charge'],[16,'bloc'],[20,'poing'],[22,'poing-'],[24,'poing'],[26,'poing-'],[28,'charge'],[32,'eveil'],
 [36,'garde'],[40,'pied'],[44,'pied-'],[48,'poing'],[50,'poing-'],[52,'poing'],[54,'poing-'],[56,'bloc'],[60,'charge'],[64,'eveil'],
 [68,'garde-'],[72,'pied'],[76,'pied-'],[80,'charge'],[84,'charge'],[88,'eveil'],
 [92,'orbe'],[104,'vague'],[116,'ciel'],[120,'ciel'],[124,'ciel'],[128,'ciel'],[132,'ciel'],[136,'lancer'],[140,'eveil'],[144,'victoire'],[148,'victoire-'],[152,'victoire']];
const AWAKE=[32,64,88],WAVE=[104,115],GATHER=[116,136],IMPACT=140,END=157;
const HEROES=[
 {name:'Foudre',col:'#38d6ff',deep:'#2a36d8',light:'#e6fbff',trim:'#5184df',scarf:['#122f85','#2051b4']},
 {name:'Comète',col:'#ff5ad2',deep:'#8a1fc4',light:'#fff0fb',trim:'#5184df',scarf:['#122f85','#2051b4']},
 {name:'Volcan',col:'#ff5426',deep:'#8f1030',light:'#ffd09a',trim:'#5184df',scarf:['#122f85','#2051b4']}
];
const METEOR=[0,7.0,-20];

const QUAD=`uniform mat4 uVP;uniform vec3 uAt;uniform vec2 uHalf;uniform float uRot;out vec2 vQ;void main(){vec2 q=vec2(gl_VertexID%2==0?-1.:1.,gl_VertexID<2?-1.:1.);vQ=q;vec2 h=q*uHalf;float c=cos(uRot),s=sin(uRot);gl_Position=uVP*vec4(uAt+vec3(h.x*c-h.y*s,h.x*s+h.y*c,0.),1.);}`;
const FBM=NOISE+'float fbm(vec2 p){return noise(p)*.54+noise(p*2.1+7.)*.29+noise(p*4.3+3.)*.17;}\n';
const POWER={
 // The player, cut out of the room: coarse mask from the worker, sharp edge from the empty-room picture
 hero:[QUAD,`uniform sampler2D uVid,uStill,uMask;uniform vec3 uAt;uniform vec2 uHalf,uHead;uniform vec4 uBody,uHands;uniform float uWidth;uniform vec4 uRect;uniform vec3 uCol;uniform float uLevel,uFlash;uniform int uLane;in vec2 vQ;out vec4 o;
void main(){vec2 m=mix(uRect.xy,uRect.zw,vec2(vQ.x*.5+.5,.5-vQ.y*.5));vec4 k=texture(uMask,m);float wide=k[uLane],in1=k.a*step(.02,wide);if(wide<.03)discard;
 vec2 v=vec2(1.-m.x,m.y);vec3 c=texture(uVid,v).rgb;float d=length(c-texture(uStill,v).rgb);
 float a=mix(smoothstep(.10,.22,d),1.,smoothstep(.72,.98,in1))*smoothstep(.10,.42,in1);
 float g=dot(c,vec3(.3,.55,.15));c=mix(vec3(g),c,1.22);c=(c-.5)*1.10+.54;
 // Recolour inside the existing high-resolution cutout. Keep real faces and hands.
 vec2 pos=uAt.xy+vQ*uHalf;
 vec2 axis=uBody.xy-uBody.zw;
 float height=max(.10,length(axis));
 vec2 up=axis/height;
 vec2 local=pos-uBody.zw;
 float y=dot(local,up)/height;
 float x=dot(local,vec2(up.y,-up.x))/uWidth;
 float side=abs(x);
 float boots=1.-smoothstep(.15,.19,pos.y);
 float folds=sin(side*13.+y*4.)+.4*cos(y*23.-side*4.);
 float tone=clamp(.24+g*.77+folds*.12,.0,1.);
 vec3 orange=mix(vec3(.69,.13,.025),vec3(1.,.51,.045),smoothstep(.18,.49,tone));
 orange+=vec3(.0,.19,.09)*smoothstep(.68,.76,tone);
 vec3 navy=mix(vec3(.025,.055,.23),vec3(.09,.30,.71),tone);
 float cuff=min(distance(pos,uHands.xy),distance(pos,uHands.zw))/uWidth;
 float wrist=smoothstep(.15,.20,cuff)*(1.-smoothstep(.29,.34,cuff));
 float torso=1.-smoothstep(.54,.68,side);
 float shirt=torso*(1.-smoothstep(.95,1.05,y));
 float pants=1.-smoothstep(.01,.17,y);
 float belt=(1.-smoothstep(.055,.095,abs(y-.035)))*torso;
 vec3 fabric=mix(orange,navy,max(max(boots,belt),wrist));
 float face=smoothstep(.40,.49,length((pos-uHead)/vec2(uWidth,uWidth*1.10)));
 float coverage=max(max(shirt,pants),wrist)*smoothstep(.11,.16,cuff)*face;
 c=mix(c,fabric,coverage);
 float edge=1.-smoothstep(.45,.92,wide);c+=uCol*(edge*(.30+.35*uLevel)+uFlash*.35);
 o=vec4(clamp(c,0.,1.15)*a,a);}`],
 // Flames that rise from the silhouette, in flat manga bands
 aura:[QUAD,FBM+`uniform sampler2D uMask;uniform vec4 uRect;uniform vec3 uCol,uDeep,uLight;uniform float uPower,uTime,uSeed,uFront;uniform int uLane;in vec2 vQ;out vec4 o;
void main(){vec2 q=vec2(vQ.x*.5+.5,.5-vQ.y*.5);vec2 m=mix(uRect.xy,uRect.zw,q);vec2 sz=uRect.zw-uRect.xy;float f=0.;float t=uTime*1.7+uSeed;
 int N=uFront>.5?4:8;for(int i=0;i<=N;i++){float h=float(i)/float(N);vec2 w=vec2((noise(vec2(q.x*7.+uSeed,q.y*5.+t*2.2+h*2.))-.5)*.16*h*(.5+uPower),h*(.05+.16*uPower));f=max(f,texture(uMask,m+w*vec2(sz.x,sz.y))[uLane]*(1.-h*.72));}
 float n=fbm(vec2(q.x*9.+uSeed,q.y*7.+t*2.6));float v=f*(.55+.85*n)*(.62+.38*uPower);
 float b0=smoothstep(.20,.24,v),b1=smoothstep(.34,.38,v),b2=smoothstep(.52,.56,v);vec3 c=mix(mix(uDeep,uCol,b1),mix(uCol,uLight,.40),b2);float a=b0*(.50+.30*b1);
 a*=mix(1.,smoothstep(.50,.24,f)*.34,uFront);a*=smoothstep(1.,.86,abs(vQ.x))*smoothstep(1.,.9,vQ.y);o=vec4(c*a,a*mix(.10,.05,uFront));}`],
 // kind: 0 energy ball, 1 shock ring, 2 dark meteor, 3 hero star, 4 explosion
 burst:[QUAD,FBM+`uniform int uKind;uniform vec3 uCol,uDeep,uLight,uCols[3];uniform float uPower,uTime,uSeed;in vec2 vQ;out vec4 o;
void main(){vec2 q=vQ;float r=length(q),an=atan(q.y,q.x),t=uTime;vec3 c=vec3(0);float a=0.,g=0.;
 if(uKind==0){float n=fbm(vec2(an*2.+r*5.-t*5.,r*4.+t*2.));float core=smoothstep(.44,.38,r),halo=pow(max(0.,1.-r),2.2);float arcs=smoothstep(.62,.70,noise(vec2(an*4.+t*7.,r*9.-t*6.)))*smoothstep(.95,.45,r);c=uCol*halo*.85+uLight*core*.85+mix(uCol,uLight,.4)*arcs*.5;c+=uDeep*smoothstep(.45,.8,n)*halo*.6;g=halo*.22+core*.22;a=core*.85;}
 else if(uKind==1){float R=mix(.15,.95,uPower);float w=.16*(1.-uPower)+.02;float ring=smoothstep(w,.0,abs(r-R))*(.6+.6*noise(vec2(an*9.,uSeed)));c=mix(uCol,uLight,.30)*ring*(1.-uPower)*1.05;g=ring*(1.-uPower)*.28;}
 else if(uKind==2){float fl=fbm(vec2(an*3.,r*4.-t*1.1));float corona=smoothstep(1.,.50,r+fl*.36-.12);c=mix(vec3(.20,.03,.34),vec3(.62,.12,.72),smoothstep(.35,.62,fl))*corona;a=corona*.92;g=corona*.08;
  float R=.60;if(r<R){vec2 p=q/R;float z=sqrt(1.-dot(p,p));vec2 s=p/(1.+z)*3.2+vec2(t*.05,t*.02);float n=fbm(s*1.6);float li=clamp(dot(vec3(p,z),normalize(vec3(-.5,.6,.55))),0.,1.);float lv=floor((li*.8+n*.5)*4.)/4.;c=mix(vec3(.13,.06,.20),vec3(.46,.27,.46),lv);
   float cr=abs(noise(s*2.3+5.)-.5)+abs(noise(s*5.+9.)-.5)*.45;float w=.03+.17*uPower;float lava=smoothstep(w,w*.35,cr);c=mix(c,mix(vec3(1.,.20,.30),mix(uCol,vec3(1.),.4),uPower),lava);g=lava*(.35+.5*uPower);
   vec2 e=vec2(abs(p.x)-.34,p.y-.08+abs(p.x)*-.38);float eye=smoothstep(.055,.03,abs(e.y+.10)+max(0.,abs(e.x)-.10)*.6);c=mix(c,vec3(1.,.86,.40),eye*(1.-uPower*.7));g=max(g,eye*.6*(1.-uPower));a=1.;}}
 else if(uKind==3){float n=fbm(vec2(an*2.5-t*1.2+r*3.,r*5.-t*2.));float k=fract(an/6.2832+t*.10+r*.35)*3.;vec3 mixc=mix(mix(uCols[0],uCols[1],smoothstep(.0,1.,k)),mix(uCols[2],uCols[0],smoothstep(2.,3.,k)),smoothstep(.9,2.,k));float body=smoothstep(.56,.53,r);float rays=pow(.5+.5*sin(an*10.+t*.9),6.)*.6+pow(.5+.5*sin(an*7.-t*1.3),8.)*.5;
  float halo=pow(max(0.,1.-r),1.8);c=mixc*halo*(.8+rays*.8);vec3 in1=mix(mixc,vec3(1.,.99,.92),smoothstep(.62,1.0,n+(.42-r)));c=mix(c,in1*1.12,body);float sp=max(0.,1.-abs(q.x)*abs(q.y)*70.-r);c+=sp*sp*vec3(1.,.96,.85);g=halo*.12+body*.12;a=body*.95;}
 else{float R=pow(uPower,.42)*1.02;float n=fbm(vec2(an*4.+uSeed,r*5.-t*1.5));float e=R-r+(n-.5)*.34;float b0=smoothstep(.0,.03,e),b1=smoothstep(.13,.16,e),b2=smoothstep(.30,.34,e);float fade=1.-smoothstep(.45,1.,uPower);c=mix(mix(uCols[1],uCols[2],b1),vec3(1.,.98,.86),b2);a=b0*fade;c*=a;float rays=pow(.5+.5*sin(an*13.+n*2.),5.)*smoothstep(1.,.1,r)*fade;c+=mix(vec3(1.,.9,.6),uCols[0],.3)*rays*.8;g=a*.35+rays*.25;}
 a*=smoothstep(1.,.95,r);o=vec4(c*smoothstep(1.,.95,r),a);o.a=a;if(a<.001&&g<.001&&dot(c,c)<1e-5)discard;}`],
 // Energy beams: u along, v across
 beam:[`uniform mat4 uVP;layout(location=0)in vec3 aPos;layout(location=1)in vec4 aCol;layout(location=2)in vec2 aUV;out vec4 vC;out vec2 vU;void main(){vC=aCol;vU=aUV;gl_Position=uVP*vec4(aPos,1.);}`,FBM+`uniform float uTime;in vec4 vC;in vec2 vU;out vec4 o;void main(){float s=abs(vU.y*2.-1.);float n=fbm(vec2(vU.x*7.-uTime*9.,vU.y*3.));float e=s+(n-.5)*.42;float core=smoothstep(.42,.34,e),mid=smoothstep(.74,.68,e),out1=smoothstep(1.,.55,s);vec3 c=vC.rgb*out1*.45+vC.rgb*mid*.60+vec3(1.)*core*.62;o=vec4(c*vC.a,mid*.34*vC.a);}`],
 // Sashes in flat colours with an ink border
 cloth:[`uniform mat4 uVP;layout(location=0)in vec3 aPos;layout(location=1)in vec4 aCol;layout(location=2)in vec2 aUV;out vec4 vC;out vec2 vU;void main(){vC=aCol;vU=aUV;gl_Position=uVP*vec4(aPos,1.);}`,`uniform vec3 uTrim;in vec4 vC;in vec2 vU;out vec4 o;void main(){float e=min(vU.y,1.-vU.y);vec3 c=vC.rgb;c=mix(uTrim,c,step(.17,e));c=mix(c*.24,c,smoothstep(.045,.075,e));float tip=smoothstep(1.,.985,vU.x+abs(vU.y-.5)*.10);o=vec4(c*tip*vC.a,tip*vC.a);}`],
 // The three cells contain the gi and the two stages of the hair filter.
 costume:[QUAD,`uniform sampler2D uArt;uniform float uHair,uGold;in vec2 vQ;out vec4 o;
 void main(){
  vec2 q=vec2(vQ.x*.5+.5,.5-vQ.y*.5);
  vec2 uv=vec2((q.x+uHair)/3.,q.y);
  vec4 base=texture(uArt,uv);
  vec4 gold=texture(uArt,uv+vec2(1./3.,0.));
  o=mix(base,gold,uGold);
 }`],
 rock:[`uniform mat4 uVP;layout(location=0)in vec3 aPos;layout(location=1)in vec3 aNor;layout(location=2)in vec4 aAt;layout(location=3)in vec4 aQ;layout(location=4)in vec4 aS;out vec3 vN,vW;flat out float vT;vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}void main(){vec3 p=rot(aQ,aPos*aS.xyz)+aAt.xyz;vN=rot(aQ,normalize(aNor/aS.xyz));vW=p;vT=aAt.w;gl_Position=uVP*vec4(p,1.);}`,NOISE+`uniform vec3 uCols[3],uLift;in vec3 vN,vW;flat in float vT;out vec4 o;void main(){vec3 n=normalize(vN);float l=floor(clamp(dot(n,normalize(vec3(-.4,.75,.6)))*.5+.55,0.,.99)*3.)/2.;vec3 c=mix(vec3(.30,.11,.34),vec3(.98,.58,.44),l);c*=.86+.22*step(.5,noise(vec2(vW.x*7.+vT*9.,vW.y*11.)));int k=int(vT);float under=smoothstep(.2,-.9,n.y);c=mix(c,uCols[k],under*.75);o=vec4(c,under*.35);}`]
};

/** Reads a body out of one lane of the 192 x 108 mask. All lengths in mask pixels. */
function readBody(points,lane,old){
 if(!points||points.length<150)return null;
 let top=999,floor=0;const xs=new Uint16Array(64),rows=new Uint8Array(192*108);
 for(const n of points){const y=n/192|0;xs[n%192-lane*64]++;rows[n]=1;if(y<top)top=y;if(y>floor)floor=y}
 let half=points.length/2,cx=0;while(cx<63&&(half-=xs[cx])>0)cx++;cx+=lane*64;
 // Head: climb from the trunk through connected pixels, close to the axis of the body
 const mid=Math.round(floor-(old?old.H:floor-top)*.5);let head=mid;
 for(let x=Math.max(lane*64,cx-4);x<=Math.min(lane*64+63,cx+4);x++){let y=mid,miss=0;while(y>top&&miss<3){y--;miss=rows[y*192+x]?0:miss+1}y+=miss;if(y<head)head=y}
 let H=old?.H||floor-head;const now=floor-head;if(now<12||H<12)return null;H+=(now-H)*(now>H?(now>H*1.3?.02:.10):.004); // tall poses teach the height, crouching does not
 head=Math.max(head,floor-H*1.05);
 const span=floor-head,hx=(()=>{let s=0,c=0;for(let y=head;y<head+span*.14;y++)for(let x=Math.max(lane*64,cx-9);x<Math.min(lane*64+64,cx+10);x++)if(rows[y*192+x]){s+=x;c++}return c?s/c:cx})();
 const hands=[-1,1].map(s=>{const sx=hx+s*H*.10,sy=head+span*.24;let best=0,at=[hx+s*H*.17,floor-H*.44];for(const n of points){const x=n%192,y=n/192|0;if((x-hx)*s<H*.11||y>floor-span*.46)continue;const d=Math.hypot(x-sx,(y-sy)*1.05);if(d>best){best=d;at=[x,y]}}return at});
 return {cx,hx,head,floor,H,span,hands}
}

const COACH_AT=[-2.45,0,.30];
class Kata{
 constructor(stage,camera){
  this.stage=stage;this.camera=camera;this.filmed=false;this.level=0;this.generation=-1;
  this.bodies=[null,null,null];this.anchors=[0,1,2].map(i=>this.rest(i));this.cloth=[0,1,2].map(()=>[]);this.shocks=[];this.bolts=[];this.boltAge=9;this.strikes=[];this.absence=[9,9,9];this.x=[-1.4,0,1.4];
  this.mask=new Uint8Array(192*108*4);this.board=document.createElement('canvas');this.board.width=192;this.board.height=108;this.pen=this.board.getContext('2d',{willReadFrequently:true});this.last=0;
  this.reset()
 }
 static play=arrange(SCRIPT,KATA,END-1,false);
 reset(){this.level=0;this.p=null;this.beat=-8;this.shocks.length=this.strikes.length=this.bolts.length=0;this.feet=[-99,0,0,-99,0,0,-99,0,0];this.done=new Set();this.stage.mood=0;this.stage.white=this.stage.impact=0}
 rest(i){const x=(i-1)*1.4;return {x,s:.0205,head:[x,1.62],neck:[x,1.34],hip:[x,.86],hands:[[x-.3,.8],[x+.3,.8]],floor:0,tilt:0,w:.36,vx:0,seen:false}}
 /** filmed: players from the camera. Otherwise the 3D dancers take the powers, in the menu or without a camera. */
 setFilmed(on){
  this.filmed=on;this.stage.absent=this.stage.coached=on;const c=this.camera;c.interval=on?33:66;this.bodies=[null,null,null];this.absence=[9,9,9];
  c.onframe=on?v=>this.grab(v):null;c.onsilhouette=on?l=>this.receive(l):null;this.pending=false;this.ready=false
 }
 // ---------- graphics resources
 prepare(){
  const st=this.stage,g=st.gl;if(this.generation===st.generation)return;this.generation=st.generation;
  for(const [n,src] of Object.entries(POWER))st.compile(n,src);
  const tex=()=>{const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);for(const k of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,g.LINEAR);for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));return {t}};
  this.video=[tex(),tex()];this.still=tex();this.maskTex=tex();this.art=tex();this.stillFrom=null;
  g.bindTexture(g.TEXTURE_2D,this.art.t);g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,Kata.paint());g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  const attr=(vao,buf,list,stride,div=0)=>{g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,buf);for(const [l,n,o] of list){g.enableVertexAttribArray(l);g.vertexAttribPointer(l,n,g.FLOAT,false,stride,o);g.vertexAttribDivisor(l,div)}};
  this.strip={vao:g.createVertexArray(),buf:g.createBuffer(),data:new Float32Array(9*12288)};g.bindBuffer(g.ARRAY_BUFFER,this.strip.buf);g.bufferData(g.ARRAY_BUFFER,this.strip.data.byteLength,g.DYNAMIC_DRAW);attr(this.strip.vao,this.strip.buf,[[0,3,0],[1,4,12],[2,2,28]],36);
  // One faceted stone, reused for every slab and boulder
  const m=[],P=[],rnd=(s=>()=>((s=Math.imul(s,1103515245)+12345&0x7fffffff)/0x7fffffff))(11);for(let a=0;a<=3;a++)for(let b=0;b<6;b++){const t=-Math.PI/2+Math.PI*a/3,u=(b+a*.5)/6*2*Math.PI,q=.78+rnd()*.34;P.push(a%3?[Math.cos(t)*Math.cos(u)*q,Math.sin(t)*q,Math.cos(t)*Math.sin(u)*q]:[0,Math.sin(t)*.9,0])}
  const face=(a,b,c)=>{const n=V3.norm(V3.cross(V3.sub(b,a),V3.sub(c,a))),o=V3.dot(n,a)<0?V3.mul(n,-1):n;for(const p of [a,b,c])m.push(...p,...o)};
  for(let a=0;a<3;a++)for(let b=0;b<6;b++){const p=P[a*6+b],q=P[a*6+(b+1)%6],r=P[a*6+6+b],s=P[a*6+6+(b+1)%6];if(a>0)face(p,q,s);if(a<2)face(p,s,r);else face(p,q,r)}
  this.rock={vao:g.createVertexArray(),n:m.length/6,inst:g.createBuffer(),data:new Float32Array(12*110)};const base=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,base);g.bufferData(g.ARRAY_BUFFER,new Float32Array(m),g.STATIC_DRAW);attr(this.rock.vao,base,[[0,3,0],[1,3,12]],24);
  g.bindBuffer(g.ARRAY_BUFFER,this.rock.inst);g.bufferData(g.ARRAY_BUFFER,this.rock.data.byteLength,g.DYNAMIC_DRAW);attr(this.rock.vao,this.rock.inst,[[2,4,0],[3,4,16],[4,4,32]],48,1);g.bindVertexArray(null);
  this.stones=[];const R=(s=>()=>((s=Math.imul(s,1103515245)+12345&0x7fffffff)/0x7fffffff))(5);
  for(let h=0;h<3;h++){for(let k=0;k<13;k++){const a=k/13*2*Math.PI+R()*.3;this.stones.push({h,slab:true,a,r:.52+R()*.30,size:[.13+R()*.10,.05+R()*.03,.15+R()*.13],lift:.6+R()*.6,yaw:R()*.8-.4})}for(let k=0;k<17;k++){const a=R()*2*Math.PI;this.stones.push({h,a,r:.55+R()*.75,size:(q=>[q,q*(.7+R()*.5),q])(.028+R()*R()*.11),lift:.25+R()*2.0,phase:R()*6.28,spin:R()*2-1,axis:V3.norm([R()-.5,R()-.5,R()-.5])})}}
 }
 // Atlas drawn once. The face is a transparent opening below the fringe.
 static paint(){
  const c=document.createElement('canvas'),S=384;c.width=S*3;c.height=S;
  const x=c.getContext('2d');x.scale(S/256,S/256);x.lineJoin='round';x.lineCap='round';
  function path(d,col,edge='',width=3){
   const p=new Path2D(d);
   if(col){x.fillStyle=col;x.fill(p)}
   if(edge){x.strokeStyle=edge;x.lineWidth=width;x.stroke(p)}
  }
  const line=(d,col,w=2)=>path(d,null,col,w);
  const ink='#241328',blue='#163d99',navy='#091e58',orange='#ff8315',rust='#c5380d';
  // Wrap-front gi, indigo undershirt, gathered folds and wide sash.
  path('M7 55 L26 19 83 7 Q128 39 173 7 L230 19 249 55 210 88 196 80 192 179 198 201 185 223 73 223 58 205 66 181 60 79 48 89Z',blue,ink,5);
  path('M58 25 Q130 63 198 22 L135 125Z',navy);
  path('M69 30 Q137 56 184 25 Q151 62 105 53Z','#4274e0');
  path('M13 44 L32 14 82 6 Q89 54 129 105 Q172 55 174 6 L224 14 244 44 205 81 193 73 199 132 190 165 199 194 188 214 66 214 56 193 65 166 57 133 63 73 51 82Z',orange,ink,4);
  path('M33 18 L50 73 56 39 64 108 95 150 66 137 83 174 125 202 63 193 71 166 58 124 64 74 52 79Z M220 18 L207 67 202 46 190 95 196 133 179 174 195 190 128 204 173 163 145 171 184 125 161 134 194 69 204 76Z',rust);
  path('M77 12 Q74 70 128 123 Q175 72 185 18 Q173 50 129 101 Q93 53 77 12Z','#e64c0c');
  path('M34 16 L72 10 54 24 48 51Z M187 12 L221 17 202 25 176 77Z M89 110 L121 133 163 100 122 149Z','#ffbc35');
  line('M80 9 Q86 55 128 104 Q171 51 174 8 M94 83 Q116 109 141 116 M108 187 L75 155 M159 189 L182 161', '#762009',2.4);
  path('M59 188 Q129 199 197 187 L191 225 Q129 237 64 225Z',navy,ink,4);
  path('M62 192 Q121 202 194 190 L191 200 104 215 190 207 190 219 Q134 210 65 223Z',blue);
  line('M69 197 Q126 207 187 194 M81 221 L170 214','#5184e2',3);
  path('M113 197 L136 193 147 209 133 228 115 223 107 209Z',blue,navy,4);
  path('M115 200 L134 197 119 212 135 224 115 220Z','#4775d1');
  // Turtle-school round patch, vector strokes so no CJK font is required.
  x.save();x.translate(166,114);x.rotate(-.16);
  x.beginPath();x.arc(0,0,22,0,Math.PI*2);x.fillStyle='#fff9db';x.fill();x.strokeStyle=ink;x.lineWidth=3.5;x.stroke();
  line('M-10 -7 L-4 -14 7 -14 2 -8 M-12 -7 H11 V6 H-12Z M-11 0 H10 M0 -8 V10 Q0 15 11 12 L13 9',ink,3.3);
  x.restore();
  x.translate(256,0);
  // Swept black locks.
  path('M82 220 Q58 204 19 209 L58 186 Q34 161 5 163 Q31 143 65 151 Q47 110 12 108 Q46 84 89 113 Q83 73 61 46 Q106 64 123 112 Q132 70 119 39 Q147 66 146 117 Q160 99 163 74 Q174 111 165 126 Q201 112 239 129 L201 149 Q228 143 252 155 L189 190 221 193 172 215 Q175 184 157 170 Q161 195 130 210 Q143 186 129 161 Q110 174 106 209 L91 182Z','#0a0c1b','#030514',4);
  path('M23 107 Q62 96 87 129 L65 119 81 139 Q57 116 23 107 M76 61 Q111 87 122 138 L96 103 107 116Z M176 145 Q202 129 225 130 L180 152 199 137Z M20 163 L65 162 89 179Z M182 175 L233 155 206 174Z','#293654');
  line('M88 166 Q98 142 122 151 M131 150 Q158 141 168 174 M137 110 L129 70','#47506b',2);
  x.translate(256,0);
  // Upward golden blades with amber shadow planes and warm highlights.
  const rim='#8c390b',gold='#ffdc1b';
  path('M80 220 L39 194 61 194 Q26 160 19 103 L54 136 Q30 85 43 48 L81 99 71 38 102 73 Q122 45 131 5 L150 76 185 26 179 90 Q202 74 225 46 L207 121 236 94 Q231 154 193 186 L220 180 173 218 Q176 180 144 168 L117 171 Q86 179 80 220Z',gold,rim,4);
  path('M24 113 L82 169 53 153 85 189 78 205 Q54 168 24 113 M47 63 L98 134 71 113 86 144Z M77 53 L104 88 114 139Z M132 14 L147 85 121 137 134 77 122 93Z M183 35 L172 110 141 142 159 99 148 107Z M220 62 L193 144 165 158 192 112 174 127Z M232 107 L194 181 171 192Z','#ff9410');
  path('M52 87 L80 120 67 114Z M128 28 L108 110 100 92Z M177 49 L145 111 150 88Z M213 72 L169 128 175 110Z M222 124 L181 171 188 152Z','#fffbc3');
  path('M127 159 Q107 125 83 146 Q60 169 64 202 L83 179 76 222 Q104 174 127 159Z M128 159 Q148 126 173 147 Q191 162 185 205 Q168 172 128 159Z','#ffe539',rim,3);
  path('M81 204 Q92 148 120 154 L104 165 110 165Z M143 154 Q169 144 179 185 L165 165Z','#ff9514');
  line('M72 180 Q86 143 109 148 M145 147 Q171 136 180 170','#fffbc3',5);
  return c
 }
 // ---------- camera pictures and silhouettes always travel in pairs, so the cut-out never trails
 grab(video){if(!this.video)return;const g=this.stage.gl;this.pending=true;g.bindTexture(g.TEXTURE_2D,this.video[1].t);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,video)}
 receive(lanes){
  if(!this.video)return;if(this.pending){this.video.reverse();this.pending=false;this.ready=true}
  lanes.forEach((l,i)=>{const b=readBody(l,i,this.bodies[i]);if(b){this.bodies[i]=b;this.absence[i]=0}});this.upload(lanes)
 }
 upload(lanes){
  this.prepare();
  const W=192,H=108,m=this.mask,a=this.sharp??=new Uint8Array(W*H),b=this.tmp??=new Float32Array(W*H),c=this.tmp2??=new Float32Array(W*H);m.fill(0);const all=new Float32Array(W*H);
  const blur=(src,r)=>{const k=1/(2*r+1);for(let y=0;y<H;y++){let s=0,o=y*W;for(let x=-r;x<=r;x++)s+=src[o+clamp(x,0,W-1)];for(let x=0;x<W;x++){b[o+x]=s*k;s+=src[o+Math.min(W-1,x+r+1)]-src[o+Math.max(0,x-r)]}}for(let x=0;x<W;x++){let s=0;for(let y=-r;y<=r;y++)s+=b[clamp(y,0,H-1)*W+x];for(let y=0;y<H;y++){c[y*W+x]=s*k;s+=b[Math.min(H-1,y+r+1)*W+x]-b[Math.max(0,y-r)*W+x]}}return c};
  lanes.forEach((l,i)=>{a.fill(0);for(const n of l)a[n]=1;const w=blur(a,4);const f=Float32Array.from(w);const w2=blur(f,3);for(let n=0;n<w2.length;n++)m[4*n+i]=Math.min(255,w2[n]*330);const s=blur(a,1);for(let n=0;n<s.length;n++)all[n]=Math.max(all[n],clamp((s[n]-.28)*2.4))});
  for(let n=0;n<all.length;n++)m[4*n+3]=all[n]*255;
  const g=this.stage.gl;g.bindTexture(g.TEXTURE_2D,this.maskTex.t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,W,H,0,g.RGBA,g.UNSIGNED_BYTE,m)
 }
 // ---------- one step of the show
 /** Where the script stands: strength of the transformation, energy ball, beam, hero star, explosion. */
 powers(b){
  const L=AWAKE.reduce((s,a)=>s+ease((b-a+.15)/.9),0)-ease((b-143)/8)*1.4,build=AWAKE.reduce((m,a)=>Math.max(m,b<a?ease((b-a+5)/5):0),0);
  return {level:L+build*.35,build,orb:b<93?0:b<WAVE[0]?ease((b-93)/11):Math.max(0,1-(b-WAVE[0])/1.5),beam:ease((b-WAVE[0]+.1)/.5)*(1-ease((b-WAVE[1])/.9)),nova:b<GATHER[0]?0:ease((b-GATHER[0])/20),fly:ease((b-GATHER[1])/3.7),boom:b<IMPACT?0:clamp((b-IMPACT)/7),hurt:clamp((b-WAVE[0])/14)*.62+(b>GATHER[1]+3?.4:0),near:clamp((b-4)/110)}
 }
 step(dt,beat){
  const st=this.stage,now=performance.now();if(beat<this.beat-1)this.reset();const from=this.beat;this.beat=beat;
  const cross=t=>from<t&&beat>=t&&beat-t<2,p=this.p=this.powers(beat);
  this.level+=(p.level-this.level)*(1-Math.exp(-dt*7));
  if(!this.filmed&&now-this.last>33){this.last=now;this.fromDancers()}
  this.follow(dt);
  // Great moments: few flashes, soft ones, spaced by several seconds
  AWAKE.forEach((t,k)=>{if(cross(t)){st.white=.30;st.impact=k===2?1:.8;st.speed=1;this.anchors.forEach((a,i)=>{if(a.seen){this.shock([a.x,.9,.15],2.3+k*.4,HEROES[i]);st.hits[i]=1;this.debris(i,18+k*10)}});this.onshout?.(['ÉVEIL DORÉ !','FOUDRE BLEUE !','PLEINE PUISSANCE !'][k])}});
  if(cross(WAVE[0])){st.speed=1;st.impact=.7;this.onshout?.('KAMÉHAMÉHA !')}
  if(cross(GATHER[1])){st.speed=1;st.impact=.8;this.onshout?.('NOVA DES HÉROS !')}
  if(cross(IMPACT)){st.white=.85;st.speed=1;this.onshout?.('BOUUUM !');st.burst();for(let k=0;k<3;k++)this.shocks.push({at:METEOR,size:9+k*4,age:-k*.18,life:1.3,h:HEROES[k]})}
  for(const [b,id] of SCRIPT)if(/^(poing|pied)/.test(id)&&cross(b)){const right=id.endsWith('-')?0:1;this.anchors.forEach((a,i)=>{if(!a.seen)return;const h=a.hands[right];this.shock([h[0],h[1],.2],.75,HEROES[i]);this.strikes.push({i,from:[h[0],h[1],.1],age:0,side:right?1:-1})})}
  st.impact=Math.max(0,st.impact-dt*5.5);st.white=Math.max(0,st.white-dt*(beat>IMPACT?.75:1.5));st.mood+=((beat>IMPACT+1?1:0)-st.mood)*(1-Math.exp(-dt*.9));st.storm=clamp(this.level/3);
  this.shocks=this.shocks.filter(s=>(s.age+=dt)<s.life);this.strikes=this.strikes.filter(s=>(s.age+=dt)<.75||(st.hits[s.i]=.35,false));
  this.anchors.forEach((a,i)=>{const on=a.seen?clamp(this.level/2.6):0;st.cracks[i]+=(on*1.0-st.cracks[i])*(1-Math.exp(-dt*4));this.feet.splice(i*3,3,a.seen?a.x:-99,.02,0);
   if(a.seen&&Math.random()<dt*(4+this.level*13))st.emit({p:[a.x+(Math.random()-.5)*1.0,Math.random()*.4,(Math.random()-.5)*.7],v:[0,1.1+Math.random()*(1+this.level),0],life:.9+Math.random()*.6,size:.02+Math.random()*.03,c:hex(HEROES[i].col),shape:3});
   // Energy flows from the raised hands to the hero star
   if(a.seen&&p.nova>0&&p.fly<=0&&Math.random()<dt*46){const h=a.hands[Math.random()*2|0],s=this.star(p);st.emit({p:[h[0],h[1],.05],v:V3.mul(V3.sub(s,[h[0],h[1],0]),1.25),life:.8,size:.055,c:hex(HEROES[i].light),shape:3})}
   if(a.seen&&p.orb>.02&&beat<WAVE[0]&&Math.random()<dt*60){const o=this.core(a),q=Math.random()*6.28,r=.5+Math.random()*.4;st.emit({p:[o[0]+Math.cos(q)*r,o[1]+Math.sin(q)*r,.25],v:[-Math.cos(q)*r*2,-Math.sin(q)*r*2,0],life:.48,size:.05,c:hex(HEROES[i].col),shape:3})}});
  // The coach stands on the left and powers up with the players
  st.coachGold=ease((this.level-.35)/.56);
  if(this.filmed)st.flash[3]=clamp(this.level/3)*.22;
  this.boltAge+=dt;if(this.boltAge>.115){this.boltAge=0;this.strikeLightning()}
  this.weave(dt)
 }
 shock(at,size,h){this.shocks.push({at,size,h,age:0,life:.62})}
 debris(i,n){const a=this.anchors[i];for(let k=0;k<n;k++){const q=Math.random()*6.28,s=1+Math.random()*2.4;this.stage.emit({p:[a.x+Math.cos(q)*.4,.05,Math.sin(q)*.4],v:[Math.cos(q)*s,2.2+Math.random()*3,Math.sin(q)*s*.6],g:-6.5,life:1.3,size:.03+Math.random()*.05,c:Math.random()<.5?[.85,.46,.42]:[.45,.2,.42],shape:0,spin:(Math.random()-.5)*14,drag:.5})}}
 star(p){const g=[0,2.98+.10*Math.sin(this.beat*Math.PI/2),-.35];if(p.fly<=0)return g;const t=p.fly*p.fly,m=[0,5.2,-6];return V3.mix(V3.mix(g,m,t),V3.mix(m,METEOR,t),t)}
 core(a){
  // The cutout cannot distinguish overlapping hands: use the hip as fallback.
  const k=ease((this.beat-103.1)/.9);
  return V3.mix([a.hip[0]-.218,a.hip[1]+.052,.23],[a.neck[0]+.28,a.neck[1]-.06,.32],k)
 }
 coachOrb(){
  const d=this.stage.coach;
  const palm=(n,s)=>V3.add(d.p[BONE[n]],Q.rot(d.q[BONE[n]],[.071*s,0,0]));
  const at=V3.mix(palm('handL',1),palm('handR',-1),.5);
  at[2]+=.05;return at
 }
 /** The 3D dancers play the guardians: silhouettes and anchors come from their skeletons. */
 fromDancers(){
  const c=this.pen,lanes=[],s=.0205;
  this.stage.dancers.forEach((d,i)=>{c.clearRect(0,0,192,108);const j=Object.fromEntries(Object.keys(BONE).map(n=>{const p=d.p[BONE[n]];return [n,[p[0]-d.home[0],p[1],p[2]]]}));drawPose(c,{joints:j},32+64*i,102-.86/s,1/s,'#fff',true);const px=c.getImageData(64*i,0,64,108).data,l=[];for(let n=0;n<6912;n++)if(px[4*n+3]>90)l.push((n/64|0)*192+64*i+n%64);lanes.push(l);
   const P=n=>d.p[BONE[n]],a=this.anchors[i],q=n=>[P(n)[0],P(n)[1]];a.goal={x:d.home[0],z:d.home[2],s,cx:32+64*i,floorPx:102,head:[P('head')[0],P('head')[1]+.13],neck:q('neck'),hip:q('hips'),hands:[q('handR'),q('handL')],w:.36};this.absence[i]=0});
  this.upload(lanes)
 }
 /** Smooths the anchors. Filmed players are scaled to hero size, with their feet on the ground line. */
 follow(dt){
  const seen=this.absence.map(t=>t<.8);this.absence=this.absence.map(t=>t+dt);
  if(this.filmed){const order=[0,1,2].filter(i=>seen[i]),X={1:[.55],2:[-.35,1.45],3:[-.95,.40,1.75]}[order.length]||[];order.forEach((i,k)=>this.x[i]+=(X[k]-this.x[i])*(1-Math.exp(-dt*2.5)))}
  this.anchors.forEach((a,i)=>{
   a.seen=seen[i];const b=this.bodies[i];
   if(this.filmed){
    if(!b||!a.seen)return;a.gx=a.gx===undefined?b.cx:a.gx+(b.cx-a.gx)*(1-Math.exp(-dt*.8));a.fy=a.fy===undefined?b.floor:Math.max(b.floor,a.fy+(b.floor-a.fy)*(1-Math.exp(-dt*.35)));a.gs=a.gs===undefined?1.62/b.H:a.gs+(1.62/b.H-a.gs)*(1-Math.exp(-dt*1.2));
    const s=a.gs,X=x=>this.x[i]+(x-a.gx)*s,Y=y=>(a.fy-y)*s;
    a.goal={x:this.x[i],s,cx:a.gx,floorPx:a.fy,head:[X(b.hx),Y(b.head+b.span*.085)],neck:[X(b.hx*.8+b.cx*.2),Y(b.head+b.span*.195)],hip:[X(b.cx),Y(b.floor-b.span*.50)],hands:b.hands.map(h=>[X(h[0]),Y(h[1])]),w:b.H*s*.215}
   }
   const o=a.goal;if(!o)return;const k=1-Math.exp(-dt*(this.filmed?20:40)),mix=(u,v)=>[u[0]+(v[0]-u[0])*k,u[1]+(v[1]-u[1])*k],hx=a.head[0];
   for(const n of ['head','neck','hip'])a[n]=mix(a[n],o[n]);a.hands=a.hands.map((h,j)=>mix(h,o.hands[j]));a.x=o.x;a.z=o.z||0;a.s=o.s;a.cx=o.cx;a.floorPx=o.floorPx;a.w+=(o.w-a.w)*k;
   a.vx+=((a.head[0]-hx)/Math.max(dt,.004)-a.vx)*(1-Math.exp(-dt*8));a.tilt=Math.atan2(a.hip[0]-a.neck[0],a.neck[1]-a.hip[1])
  })
 }
 /** Blue belt ends: chains of points in the wind. */
 weave(dt){
  const t=this.beat*.5;
  this.anchors.forEach((a,i)=>{
   const roots=[[a.hip[0]-.02,a.hip[1]+.01,.10,7,.060,-1],[a.hip[0]+.02,a.hip[1]+.01,.12,6,.053,1]];
   roots.forEach(([x,y,z,n,len,side],k)=>{
    const c=this.cloth[i][k]??=Array.from({length:n},(_,j)=>({p:[x+side*j*len*.6,y-j*len*.4,z],o:null}));if(Math.abs(c[0].p[0]-x)>1)c.forEach((q,j)=>{q.p=[x+side*j*len*.6,y-j*len*.4,z];q.o=null});
    const h=Math.min(dt,.04);c.forEach((q,j)=>{if(!j){q.p=[x,y,z];return}const o=q.o||q.p,gust=Math.sin(t*5.2-j*.62+i*2+k*1.3)*1.5+Math.sin(t*8.3-j*1.05+k*2)*.7,w=.42,lift=this.level;const acc=[side*(.6+lift*.28)*w+gust*1.2+(-a.vx*1.4),-3.8+w*(1.7+lift*.75)+gust*5.2*w,Math.sin(t*1.7+j*.5)*1.2-.6];const v=V3.mul(V3.sub(q.p,o),.965);q.o=q.p;q.p=V3.add(V3.add(q.p,v),V3.mul(acc,h*h))});
    for(let it=0;it<6;it++)for(let j=1;j<n;j++){const u=c[j-1],q=c[j],d=V3.sub(q.p,u.p),l=V3.len(d)||1,f=(l-len)/l;if(j===1)q.p=V3.mad(q.p,d,-f);else{q.p=V3.mad(q.p,d,-f*.5);u.p=V3.mad(u.p,d,f*.5)}}
   })
  })
 }
 strikeLightning(){
  this.bolts.length=0;if(this.level<1.53)return;const R=()=>Math.random()-.5,L=this.level;
  const bolt=(a,b,rough,w,col,bright,fork=0)=>{let p=[a,b];for(let k=0;k<4;k++){const q=[p[0]];for(let j=1;j<p.length;j++){const m=V3.mix(p[j-1],p[j],.5),d=V3.len(V3.sub(p[j],p[j-1]))*rough;q.push([m[0]+R()*d,m[1]+R()*d,m[2]+R()*d*.4],p[j])}p=q}this.bolts.push({p,w:w*1.5,col,bright},{p,w:w*.43,col:[.92,1,1],bright});if(fork&&Math.random()<fork){const s=p[p.length>>1];bolt(s,[s[0]+R()*.8,s[1]-Math.random()*.6,s[2]],rough,w*.6,col,bright*.8)}};
  this.anchors.forEach((a,i)=>{if(!a.seen)return;const col=[.035,.31,1];
   // Branches beside the shoulders and legs, with an ice-white inner stroke.
   for(const side of [-1,1]){
    const x=a.hip[0]+side*a.w*1.06, y=a.neck[1]+R()*.23;
    const knee=[x+side*(.08+Math.random()*.15),a.hip[1]+R()*.32,.12];
     bolt([x,y,.15],knee,.39,.027,col,.94,L>2.35?.65:.20);
     bolt(knee,[x+side*R()*.19,.14+Math.random()*.32,.14],.45,.025,col,.92,.35)
   }
   if(L>2.35&&Math.random()<.35)bolt([a.x+R()*.4,.05,.2],[a.x+R()*2.2,.02,R()*1.2],.5,.026,col,1.1,.6);
   if(L>2.3&&Math.random()<.055)bolt([a.x+R()*2.4,5.4,-1.2],[a.x+R()*1.2,.0,-.8],.42,.06,col,1.2,1);
   if(this.p.orb>.25){const o=this.core(a);for(const h of a.hands)if(Math.random()<.5)bolt([h[0],h[1],.2],o,.6,.02,col,1)}
   if(this.p.nova>.15&&this.p.fly<=0&&Math.random()<.5){const h=a.hands[Math.random()*2|0];bolt([h[0],h[1],.1],V3.add(this.star(this.p),[R()*.5,-.2,0]),.45,.026,col,1)}})
 }
 // ---------- drawing, called by the stage between the scenery and the lights
 draw({VP,eye,time,beat,pulse,dancer}){
  this.prepare();const st=this.stage,g=st.gl,p=this.p||this.powers(beat),cols=HEROES.flatMap(h=>hex(h.col)),ink=()=>g.blendFuncSeparate(g.ONE,g.ONE_MINUS_SRC_ALPHA,g.ZERO,g.ONE_MINUS_SRC_ALPHA),fire=()=>g.blendFuncSeparate(g.ONE,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE),light=()=>g.blendFuncSeparate(g.ONE,g.ONE,g.ONE,g.ONE);
  const quad=(name,at,half,set)=>{const u=st.use(name,{uVP:VP,uAt:at,uHalf:half,uRot:0,uTime:time,...set});if(u.uCols)g.uniform3fv(u.uCols,cols);g.bindVertexArray(st.empty);g.drawArrays(g.TRIANGLE_STRIP,0,4)};
  const L=this.level,gold=ease((L-.35)/.56);
  const look=i=>({uCol:V3.mix(hex(HEROES[i].col),[1,.76,.045],gold),
   uDeep:V3.mix(hex(HEROES[i].deep),[1,.24,.01],gold),uLight:V3.mix(hex(HEROES[i].light),[1,1,.75],gold)});
  g.enable(g.BLEND);g.depthMask(false);
  // The meteor comes closer, cracks, then blows up
  g.enable(g.DEPTH_TEST);const size=2.3+p.near*1.7;
  if(p.boom<.10){fire();const jolt=p.beam*.10+(p.fly>.9?.2:0);quad('burst',[METEOR[0]+Math.sin(time*43)*jolt,METEOR[1]+Math.sin(time*51)*jolt+Math.sin(time*.6)*.15,METEOR[2]],[size,size],{uKind:{int:2},uPower:p.hurt,uCol:[1,.7,.4]})}
  if(p.boom>0&&p.boom<1){fire();quad('burst',METEOR,[15,15],{uKind:{int:4},uPower:p.boom,uSeed:3})}
  this.stonesDraw(VP,cols,time);
  const lane=(i,ext)=>{const a=this.anchors[i],x0=64*i-ext,x1=64*i+64+ext,y0=-ext,y1=108;return {uRect:[x0/192,y0/108,x1/192,y1/108],at:[a.x+((x0+x1)/2-a.cx)*a.s,(a.floorPx-(y0+y1)/2)*a.s,0],half:[(x1-x0)/2*a.s,(y1-y0)/2*a.s]}};
  const who=[0,2,1].filter(i=>this.anchors[i].seen&&this.anchors[i].goal);
  const ready=!this.filmed||this.ready;
  if(this.filmed&&this.camera.still&&this.stillFrom!==this.camera.still){this.stillFrom=this.camera.still;g.bindTexture(g.TEXTURE_2D,this.still.t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,this.camera.still)}
  if(!this.filmed)g.disable(g.DEPTH_TEST);
  for(const i of ready?who:[]){
   const a=this.anchors[i],big=lane(i,26),own=lane(i,0),h=HEROES[i],power=clamp(.30+L*.27,0,1.15)+pulse*.05,behind=this.filmed?0:-.0;
   const mask={uMask:st.bind(0,this.maskTex),uLane:{int:i},uSeed:i*7.3};
   if(!this.filmed)g.enable(g.DEPTH_TEST);
   const zb=this.filmed?-.02:a.z-.40;fire();quad('aura',[big.at[0],big.at[1],zb],big.half,{...mask,...look(i),uRect:big.uRect,uPower:power*.85,uFront:0});
   if(this.filmed){ink();quad('hero',own.at,own.half,{uHead:a.head,uHands:[...a.hands[0],...a.hands[1]],uBody:[...a.neck,...a.hip],uWidth:a.w,uVid:st.bind(0,this.video[0]),uStill:st.bind(1,this.still),uMask:st.bind(2,this.maskTex),uRect:own.uRect,uLane:{int:i},uCol:hex(h.col),uLevel:clamp(L/3),uFlash:st.hits[i]*.6})}
   g.disable(g.DEPTH_TEST);
   this.costume(quad,ink,a,i,L,VP);
   fire();quad('aura',[big.at[0],big.at[1],.06],big.half,{...mask,uMask:st.bind(0,this.maskTex),...look(i),uRect:big.uRect,uPower:power*.9,uFront:1});
   // Hands glow, brighter for the third awakening
   light();const glow=.035+.030*clamp(L)+.02*pulse;if(L>.2)for(const q of a.hands)quad('burst',[q[0],q[1],.1],[glow*2.1,glow*2.1],{uKind:{int:0},uPower:1,...look(i)});
   if(p.orb>.01){fire();const o=this.core(a),r=(.07+.17*p.orb)*(1+.06*Math.sin(time*31));quad('burst',o,[r*1.55,r*1.55],{uKind:{int:0},uPower:1,...look(i)})}
  }
  if(this.filmed&&p.orb>.01){
   const o=this.coachOrb(),r=(.083+.076*p.orb)*(1+.045*Math.sin(time*18));
   fire();quad('burst',o,[r,r],{uKind:{int:0},uPower:1,uCol:[.02,.52,1],uDeep:[.05,.21,1],uLight:[.52,.98,1]})
  }
  g.enable(g.DEPTH_TEST);
  if(p.beam>.01)this.beams(VP,who,p,time);
  for(const s of this.strikes){const t=s.age/.75,q=V3.mix(s.from,METEOR,t*t);q[0]+=s.side*Math.sin(t*3.14)*1.1;light();quad('burst',q,[.26+t*.5,.26+t*.5],{uKind:{int:0},uPower:1,...look(s.i)})}
  g.disable(g.DEPTH_TEST);
  if(p.nova>0&&p.boom<=0){fire();const r=(.12+.78*p.nova)*(1+.03*pulse)*(1+p.fly*1.1);quad('burst',this.star(p),[r*1.9,r*1.9],{uKind:{int:3},uPower:1})}
  for(const s of this.shocks)if(s.age>0){light();quad('burst',s.at,[s.size,s.size],{uKind:{int:1},uPower:Math.pow(s.age/s.life,.6),uSeed:s.size*3,uCol:hex(s.h.col),uLight:hex(s.h.light),uDeep:hex(s.h.deep)})}
  // Lightning
  const d=this.strip.data;let n=0;for(const b of this.bolts)for(let j=1;j<b.p.length&&n<d.length-60;j++){const A=b.p[j-1],B=b.p[j],s=V3.norm(V3.cross(V3.sub(B,A),V3.sub(eye,A))),w=b.w*(1.25-j/b.p.length*.6);for(const [P,k,u] of [[A,-1,0],[A,1,1],[B,1,1],[A,-1,0],[B,1,1],[B,-1,0]]){d.set([P[0]+s[0]*k*w,P[1]+s[1]*k*w,P[2]+s[2]*k*w,...b.col,b.bright,u,.8],n);n+=9}}
  if(n){light();this.push(n);st.use('glow',{uVP:VP});g.drawArrays(g.TRIANGLES,0,n/9)}
  g.enable(g.DEPTH_TEST)
 }
 push(n){const g=this.stage.gl;g.bindVertexArray(this.strip.vao);g.bindBuffer(g.ARRAY_BUFFER,this.strip.buf);g.bufferSubData(g.ARRAY_BUFFER,0,this.strip.data,0,n)}
 // Each head and torso has its own tracked position, width and angle.
 costume(quad,ink,a,i,L,VP){
  const w=a.w, span=Math.max(.15,Math.hypot(a.neck[0]-a.hip[0],a.neck[1]-a.hip[1]));
  const centre=[(a.neck[0]+a.hip[0])*.5,(a.neck[1]+a.hip[1])*.5,.04];
  const gild=ease((L-.35)/.56);
  ink();
  this.ribbons(VP,i,[0,1],1);
  quad('costume',centre,[w*.88,span*.65],{uArt:this.stage.bind(0,this.art),uRot:a.tilt,uHair:0,uGold:0});
  const crown=this.filmed?clamp((a.head[1]-a.neck[1])/.17,.76,1.10):1;
  const angle=clamp(a.tilt*.45-a.vx*.035,-.26,.26);
  const lift=w*crown*(.648-.136*gild);
  quad('costume',[a.head[0]-Math.sin(angle)*lift,a.head[1]+Math.cos(angle)*lift,.12],
    [w*crown*(.89-.07*gild),w*crown*(.89+.10*gild)],
    {uArt:this.stage.bind(0,this.art),uRot:angle,uHair:1,uGold:gild})
 }
 ribbons(VP,i,which,alpha){
  const g=this.stage.gl,d=this.strip.data,h=HEROES[i];let n=0;
  for(const k of which){const c=this.cloth[i][k];if(!c)continue;const col=k%2?h.scarf[1]:h.scarf[0],A=hex(col),N=c.length-1,W=.038;let prev=null;
   c.forEach((q,j)=>{const a=c[Math.max(0,j-1)].p,b=c[Math.min(N,j+1)].p,t=V3.norm(V3.sub(b,a)),s=V3.norm([-t[1],t[0],0]),w=W*(.55+.75*Math.sin(Math.min(1,j/N*1.3)*Math.PI*.6)),sh=.78+.34*Math.sin(j*.9+this.beat*3+k),e=[V3.mad(q.p,s,-w),V3.mad(q.p,s,w),A.map(v=>Math.min(1,v*sh)),j/N];if(prev)for(const [P,S,V] of [[prev,0,0],[prev,1,1],[e,1,1],[prev,0,0],[e,1,1],[e,0,0]]){d.set([...P[S],...P[2],alpha,P[3],V],n);n+=9}prev=e})}
  this.push(n);this.stage.use('cloth',{uVP:VP,uTrim:hex(h.trim)});g.drawArrays(g.TRIANGLES,0,n/9)
 }
 /** Three beams rise from the hands, twist together and hit the meteor. */
 beams(VP,who,p,time){
  const g=this.stage.gl,d=this.strip.data;let n=0;const reach=clamp((this.beat-WAVE[0]+.1)/1.1);
  for(const i of this.filmed?[...who,3]:who){
   const o=i===3?this.coachOrb():this.core(this.anchors[i]),c=i===3?[.08,.67,1]:hex(HEROES[i].col),m=[i===3?o[0]+1.75:o[0]*1.35+(i-1)*.5,o[1]+1.5,-3.2],N=26;let prev=null;
   for(let j=0;j<=N;j++){const t=j/N*reach,q=V3.mix(V3.mix(o,m,t),V3.mix(m,METEOR,t),t),tw=Math.sin(t*3.14)*.42,an=t*9-time*5+i*2.09;q[0]+=Math.cos(an)*tw;q[1]+=Math.sin(an)*tw;const w=(.15+.62*t+.05*Math.sin(time*40+j))*p.beam;prev&&(()=>{const u=V3.norm(V3.cross(V3.sub(q,prev.q),[0,0,1])),L=[V3.mad(prev.q,prev.u||u,-prev.w),V3.mad(prev.q,prev.u||u,prev.w),V3.mad(q,u,w),V3.mad(q,u,-w)];for(const [k,x,v] of [[0,prev.t,0],[1,prev.t,1],[2,t,1],[0,prev.t,0],[2,t,1],[3,t,0]]){d.set([...L[k],...c,p.beam,x*4,v],n);n+=9}prev.next=u})();prev={q,w,t,u:prev?.next}}
  }
  this.push(n);g.blendFuncSeparate(g.ONE,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE);this.stage.use('beam',{uVP:VP,uTime:time});g.drawArrays(g.TRIANGLES,0,n/9);
  if(reach>=1){const u=this.stage.use('burst',{uVP:VP,uAt:METEOR,uHalf:[4.4,4.4],uRot:time*2,uTime:time,uKind:{int:0},uCol:[1,.85,.6],uDeep:[1,.4,.5],uLight:[1,1,1]});g.uniform3fv(u.uCols,HEROES.flatMap(h=>hex(h.col)));g.blendFunc(g.ONE,g.ONE);g.bindVertexArray(this.stage.empty);g.drawArrays(g.TRIANGLE_STRIP,0,4)}
 }
 /** The ground tears: slabs tilt outwards, boulders float around the guardians. */
 stonesDraw(VP,cols,time){
  const g=this.stage.gl,d=this.rock.data;let n=0;
  for(const s of this.stones){const a=this.anchors[s.h];if(!a.seen)continue;const L=this.level;
   const reach=1+L*.13,x=a.x+Math.cos(s.a)*s.r*reach,z=Math.sin(s.a)*s.r*reach*.85+.05;let y,q;
   if(s.slab){const e=ease((L-.15-s.lift*.35)/1.2);if(e<.01)continue;y=-.10+e*(.13+.05*L*s.lift);const t=e*(.55+.22*L);q=Q.mul(Q.axis(Math.sin(s.a),0,-Math.cos(s.a),-t),Q.axis(0,1,0,-s.a+s.yaw))}
   else{const e=ease((L-.55-s.lift*.35)/1.0);if(e<.01)continue;y=.03+e*(s.lift*(.35+.32*L)+.07*Math.sin(time*1.6+s.phase));q=Q.axis(...s.axis,time*s.spin*1.2+s.phase)}
   if(n>=110)break;d.set([x,y,z,s.h+.5,...q,...s.size,0],n*12);n++}
  if(!n)return;g.disable(g.BLEND);g.depthMask(true);g.bindBuffer(g.ARRAY_BUFFER,this.rock.inst);g.bufferSubData(g.ARRAY_BUFFER,0,d,0,n*12);const u=this.stage.use('rock',{uVP:VP});g.uniform3fv(u.uCols,cols);g.bindVertexArray(this.rock.vao);g.drawArraysInstanced(g.TRIANGLES,0,this.rock.n,n);g.enable(g.BLEND);g.depthMask(false)
 }
 // ---------- rules: taking part is what counts
 /** 1 for being there, 2 for moving, 3 for the right stance. */
 judge(pose){const c=this.camera,t=c.names.indexOf(pose);return c.results.map(r=>!r?0:r.fit[t]>=.62&&r.moved>.05?3:r.moved>.07?2:1)}
 /** The coach plays the script in 3D beside the filmed players. */
 teach(show,dt){if(this.filmed){const c=this.stage.coach;c.home=COACH_AT;c.update(show.keys,show.beat,dt,show)}}
 /** Camera of the show: [eye, target] */
 shot(beat,t,far){
  const p=this.p||this.powers(beat),up=p.nova*(1-ease((beat-141)/3));let eye=[Math.sin(t)*.35,1.0,6.1],at=[0,1.20,0];
  for(const a of AWAKE){const z=ease((beat-a+3.5)/3.2)*(1-ease((beat-a-.2)/1.6));eye[2]-=z*1.0;eye[1]-=z*.35}
  if(beat>WAVE[0]&&beat<WAVE[1]+1){eye=[Math.sin(t)*.3,.72,6.7];at=[0,1.62,0]}
  eye[2]+=up*1.7;eye[1]-=up*.25;at[1]+=up*.74;eye[2]*=far;return [eye,at]
 }
}
const KATA_WORDS=[null,'COURAGE !','PUISSANT !','LÉGENDAIRE !'];
