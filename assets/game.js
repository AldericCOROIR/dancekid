'use strict';
const $=id=>document.getElementById(id), ctx=$('screenGame').getContext('2d'),audio=$('audio'),cam=$('cam');
const colors=['#48f6ef','#ff68c7','#ffcf49'], ink='#171335',white='#fffcff',pi=Math.PI;
const tracks=[['Soleil funk',112,'2.mp3','#ffad35','#c72d64','Facile'],['Minuit club',120,'0.mp3','#f44aab','#531d9f','Disco house'],['Turbo étoile',128,'1.mp3','#25cbcd','#2431a4','Euro disco']];
// Each phrase has four gestures. Right and left are in screen coordinates.
const phrases={
 sun:[0,1,0,2],bounce:[3,8,3,8],kick:[5,0,6,0],power:[4,3,4,7],
 wave:[9,10,9,10],party:[1,6,2,5],jump:[8,3,7,3],slide:[11,12,11,12],
 hands:[4,1,4,2],final:[1,2,8,3]
};
const steps=[
 'sun sun power bounce wave wave kick kick hands power slide final',
 'power sun wave kick bounce slide party party jump final',
 'jump wave slide kick hands party bounce power slide party jump final'
].map(seq=>seq.split(' ').flatMap(k=>phrases[k]));
// Shoulder, forearm, lateral weight, raised knee, crouch, jump.
const poses=[
 [90,90,90,90,0,0,0,0],[32,145,24,160,-1,0,0,0],[145,32,160,24,1,0,0,0],
 [32,32,28,28,0,0,0,1],[93,93,0,0,0,0,0,0],[90,155,90,145,-1,1,0,0],
 [155,90,145,90,1,-1,0,0],[140,140,147,147,0,0,0,0],[132,132,88,88,0,0,1,0],
 [78,97,11,166,-1,0,0,0],[97,78,166,11,1,0,0,0],
 [90,170,80,254,-1,0,.45,0],[170,90,254,80,1,0,.45,0]
];
const names=['Avion','Disco gauche','Disco droite','Étoile','Muscles','Genou droit','Genou gauche','Bras en bas','Tout en bas','Vague gauche','Vague droite','Pas à gauche','Pas à droite'];
let state='home',track=0,bpm=112,lag=0,front=true,stream=null,epoch=0,background=null,mask=null,deadline=0,count=0,playing=false,paused=false,score=0,streak=0,stars=0,effect=null,best,lastStep,mode=false,url,taps=[];
function show(s){state=s;for(const e of document.querySelectorAll('section'))e.hidden=e.id!==s}
function stop(){epoch++;if(stream)stream.getTracks().forEach(t=>t.stop());stream=cam.srcObject=null;mask=background=null}
function home(){stop();playing=paused=false;audio.pause();show('home')}
document.querySelectorAll('.back').forEach(b=>b.onclick=home);
function select(i){
 track=i;audio.pause();audio.src=i===3?url:tracks[i][2];$('custom').hidden=i!==3;$('info').hidden=i===3;
 [...$('list').children].forEach((el,j)=>el.classList.toggle('selected',j===i));
}
tracks.forEach(([name,b,file,a,z,style],i)=>{
 const btn=document.createElement('button');btn.style.setProperty('--light',a);btn.style.setProperty('--dark',z);
 btn.innerHTML='<i></i><em>0'+(i+1)+'</em><b>'+name+'</b><small>'+style+' · '+b+' BPM</small>';
 btn.onclick=()=>{if(track===i&&!audio.paused)audio.pause();else{select(i);listen()}};$('list').append(btn)
});
function listen(){audio.play().catch(e=>{if(e.name!=='AbortError'){home();$('info').hidden=false;$('info').textContent='Lecture impossible. Essaie un fichier MP3.'}})}
select(0);
$('music').onchange=e=>{const f=e.target.files[0];if(!f)return;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(f);$('chosen').textContent=f.name;select(3);listen();taps=[]};
$('tap').onclick=()=>{let t=performance.now();if(t-taps.at(-1)>1400)taps=[];taps.push(t);if(taps.length>9)taps.shift();if(taps.length>1)$('tempo').value=Math.round(60000*(taps.length-1)/(t-taps[0]))};
$('lag').onclick=()=>{lag=(lag+50)%1050;$('lag').textContent='Retard TV · '+lag+' ms'};
$('next').onclick=()=>{audio.pause();audio.currentTime=0;bpm=track===3?Math.max(60,Math.min(200,+$('tempo').value||120)):tracks[track][1];setup()};
$('flip').onclick=()=>{front=!front;setup()};
function guide(s){$('guide').textContent=s}
async function setup(){
 stop();show('setup');count=0;$('start').hidden=$('reset').hidden=true;guide('Autorise la caméra pour compter les points.');
 const id=epoch;
 try{
  const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:front?'user':'environment'},width:{ideal:960},aspectRatio:{ideal:16/9}},audio:false});
  if(epoch!==id){s.getTracks().forEach(t=>t.stop());return}
  stream=cam.srcObject=s;await cam.play();if(epoch!==id)return;
  s.getVideoTracks()[0].onended=()=>{if(id===epoch){home();$('info').textContent='Caméra déconnectée. Relance le cadrage.'}};
  reset()
 }catch(e){if(epoch===id){stop();guide('Caméra indisponible. Vérifie les autorisations ou joue sans score.')}}
}
function reset(){background=mask=null;count=0;$('reset').hidden=true;$('start').hidden=false;$('start').textContent='Calibrer dans 5 s';guide('Téléphone fixe • Sortez tous du cadre pendant les 5 secondes.')}
$('reset').onclick=reset;
$('start').onclick=()=>{if(background)return begin(true);count=5;deadline=performance.now()+5000;$('start').hidden=true;guide('Sortez du cadre pour enregistrer le fond vide.')};
$('free').onclick=()=>{stop();begin(false)};
$('again').onclick=()=>mode?setup():begin(false);
function begin(use){
 mode=use;show('hud');playing=false;paused=false;deadline=performance.now()+5500;
 score=streak=stars=0;effect=null;best=[0,0,0];lastStep=-1;audio.currentTime=0;
}
function pause(){if(state!=='hud')return;paused=performance.now();audio.pause();show('hold')}
$('pause').onclick=pause;
$('resume').onclick=()=>{show('hud');deadline+=performance.now()-paused;paused=false;if(playing)listen()};
document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.pause();if(state==='hud')pause()}});
function finish(){
 if(state!=='hud')return;
 if(mode&&lastStep>=0)award();stop();show('end');$('titleEnd').textContent=mode?'Bravo l’équipe !':'Bien dansé !';
 $('totals').textContent=mode?('★'.repeat(stars)+'☆'.repeat(5)+'   •   '+score+' points ensemble'):'Danse libre • sans score'
}
function disc(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,2*pi);c.fillStyle=color;c.fill()}
function line(c,a,b,w,col){c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()}
const sin=Math.sin,cos=Math.cos,clamp=x=>Math.min(1,Math.max(0,x));
const coats=[['#64fff7','#05aace','#302384'],['#ff99dc','#fe408b','#90157d'],['#ffdf67','#ff842d','#9f2345']];
function word(t,x,y,size,color=white,edge=0){
 ctx.font='italic 900 '+size+'px "DejaVu Sans",Arial,sans-serif';ctx.textAlign='center';ctx.lineJoin='round';
 if(edge){ctx.strokeStyle='#200d48';ctx.lineWidth=edge;ctx.strokeText(t,x,y+2)}
 ctx.fillStyle=color;ctx.fillText(t,x,y)
}
function shape(c,fill,edge,width=4){c.fillStyle=fill;c.fill();if(edge){c.lineWidth=width;c.strokeStyle=edge;c.lineJoin='round';c.stroke()}}
function oval(c,x,y,rx,ry,col,edge,w){c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*pi);shape(c,col,edge,w)}
function poly(c,points,col,edge,w){c.beginPath();points.forEach(([x,y])=>c.lineTo(x,y));c.closePath();shape(c,col,edge,w)}
function grad(c,x,y,X,Y,...stops){let g=c.createLinearGradient(x,y,X,Y);stops.forEach((v,j)=>g.addColorStop(j/(stops.length-1),v));return g}
function star(c,x,y,r,color,n=5,ratio=.51){
 let a=[];for(let j=0;j<n*2;j++){let t=j*pi/n,r1=j%2?r*ratio:r;a.push([x+r1*sin(t),y-r1*cos(t)])}poly(c,a,color)
}
function glow(c,x,y,r,col){
 let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');disc(c,x,y,r,g)
}
function face(c,i,b){
 const [light,main,shade]=coats[i];
 for(let s of [-1,1]){
  c.save();c.scale(s,1);
  if(i===0){
   poly(c,[[12,-35],[49,-61],[50,-5]],light,white,6);poly(c,[[23,-31],[44,-50],[44,-12]],'#5945bb')
  }else if(i===1){
   c.translate(25,-35);c.rotate(.32+.18*sin(pi*b));
   oval(c,0,-23,15,37,light,white,6);oval(c,0,-26,8,25,main)
  }else{disc(c,38,-33,24,white);disc(c,38,-33,20,light);disc(c,38,-33,12,shade)}
  c.restore()
 }
 oval(c,0,0,55,47,grad(c,0,-34,0,49,light,main,shade),white,5);
 oval(c,0,13,44,31,'#fff7e9');
 for(let s of [-1,1]){
  c.save();c.scale(s,1);
  if(b%7<.15){line(c,[14,3],[22,-1],5,ink);line(c,[22,-1],[29,3],5,ink)}
  else{oval(c,21,0,9,13,ink);disc(c,18,-5,3.8,white);disc(c,24,4,2,light)}
  oval(c,32,15,8,4,'#ff879e');
  if(i===0){line(c,[39,9],[57,4],3,ink);line(c,[39,14],[57,18],3,ink)}
  c.restore()
 }
 oval(c,0,9,6,4,ink);c.beginPath();c.moveTo(-14,16);c.quadraticCurveTo(0,20,14,16);c.bezierCurveTo(10,38,-10,38,-14,16);shape(c,ink);oval(c,0,26,7,4,'#ff617f');
 if(i===0){
  c.save();c.rotate(-.16);line(c,[-44,-23],[44,-23],14,'#6135bf');line(c,[-42,-26],[43,-26],4,'#ffd749');star(c,0,-24,13,'#fff375');c.restore()
 }else if(i===1){
  poly(c,[[-25,-40],[-31,-65],[-10,-54],[0,-75],[11,-54],[31,-65],[23,-40]],'#ffdd46',white,3);
  star(c,0,-52,8,'#ff5679')
 }else{
  c.beginPath();c.arc(0,-5,52,pi,2*pi);c.lineWidth=8;c.strokeStyle=ink;c.stroke();
  for(let s of [-1,1]){oval(c,s*52,0,12,21,ink,white,4);oval(c,s*54,-2,7,14,'#9166ff')}
 }
}
function dancer(c,x,y,scale,p,i,flat=false,b=0){
 c.save();c.translate(x,y);c.scale(scale,scale);
 const [light,main,shade]=coats[i], bounce=flat?0:(1-cos(2*pi*b))*.5,sw=flat?0:sin(pi*b),
 lean=p[4],dip=p[6],jump=flat?0:p[7]*Math.pow(1-bounce,3)*27,
 hx=lean*21+sw*11,hy=10+dip*60+bounce*14-jump,
 tx=hx+lean*18+sw*5,ty=hy-78+dip*10;
 function bone(a,d,w,col){
  if(!flat){line(c,a,d,w+8,white);line(c,a,d,w+4,ink)}
  line(c,a,d,w,flat?white:col)
 }
 for(let s of [-1,1]){
  const lift=Math.max(0,p[5]*s),leg=[hx+13*s,hy],
  shoe=[s*(53+dip*27+lift*16)+sw*lift*9,145-lift*75-jump],
  knee=[s*(36+lift*43+dip*37+bounce*9)+hx*.54,75+bounce*5+dip*23-lift*74-jump];
  bone(leg,knee,35,shade);bone(knee,shoe,28,ink);
  if(!flat){
   let on=t=>[knee[0]*(1-t)+shoe[0]*t,knee[1]*(1-t)+shoe[1]*t];
   line(c,on(.37),on(.48),28,main);line(c,on(.52),on(.55),26,light)
  }
  bone(shoe,[shoe[0]+s*19,shoe[1]+1],23,light);
  if(!flat){line(c,[shoe[0]-s*9,shoe[1]+8],[shoe[0]+s*28,shoe[1]+8],6,white);line(c,shoe,[shoe[0]+s*8,shoe[1]-3],5,shade)}
 }
 bone([hx,hy],[tx,ty],64,main);
 if(!flat){
  c.save();c.translate(hx,hy);c.rotate(Math.atan2(tx-hx,hy-ty));
  c.beginPath();c.moveTo(-35,-73);c.quadraticCurveTo(0,-102,35,-73);c.lineTo(42,1);c.quadraticCurveTo(0,17,-42,1);c.closePath();
  shape(c,grad(c,-37,-20,36,-20,shade,main,light,main),white,4);
  line(c,[-34,2],[34,2],10,ink);line(c,[-34,-3],[34,-3],3,light);
  poly(c,[[-22,-78],[0,-21],[22,-78]],ink);
  star(c,0,-36,18,'#fff265');star(c,-3,-40,6,white,4);
  for(let s of [-1,1])line(c,[25*s,-56],[17*s,-29],3,white);
  c.restore()
 }
 for(let j=0;j<2;j++){
  const s=j*2-1,a=[tx+s*31,ty+7-s*lean*6],reach=(v,d,r)=>[v[0]+s*r*sin(d*pi/180),v[1]-r*cos(d*pi/180)];
  const elbow=reach(a,p[j]+sw*6,56),hand=reach(elbow,p[j+2]+sw*8,57);
  bone(a,elbow,28,main);bone(elbow,hand,22,shade);
  if(!flat){
   line(c,a,[(a[0]+elbow[0])/2,(a[1]+elbow[1])/2],26,light);
   line(c,elbow,[(elbow[0]+hand[0])/2,(elbow[1]+hand[1])/2],19,main);
   disc(c,...hand,20,white);disc(c,...hand,16,light);disc(c,hand[0]-4,hand[1]-5,6,white)
  }else disc(c,...hand,15,white)
 }
 c.translate(tx+lean*5,ty-55+2*bounce);c.rotate(.14*lean+.09*sw);
 if(flat)disc(c,0,0,38,white);else face(c,i,b+i*.6);
 c.restore()
}
function surface(w,h){let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:true})}
const frame=surface(192,108),stamp=surface(80,90);
function bounds(points){
 let l=999,r=0,t=999,b=0;
 for(let [x,y] of points){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)}
 return [l,t,r-l+1,b-t+1]
}
function normalize(points){
 const [l,t,w,h]=bounds(points),grid=new Uint8Array(48*40);
 for(let [x,y] of points){
  let a=Math.floor(24+(x-l-w/2)*36/h),b=Math.floor(2+(y-t)*36/h);
  if(a<1||a>46)continue;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)grid[(b+dy)*48+a+dx]=1
 }
 return grid
}
const models=poses.map(p=>{
 stamp.clearRect(0,0,80,90);dancer(stamp,40,44,.22,p,0,true);
 let data=stamp.getImageData(0,0,80,90).data,points=[];
 for(let n=0;n<7200;n++)if(data[4*n+3]>100)points.push([n%80,n/80|0]);
 return normalize(points)
});
function compare(points,target){
 const [,,w,h]=bounds(points);
 if(h<32||w<8||w>h*1.35||points.length<w*h*.08||points.length>w*h*.82)return 0;
 let g=normalize(points);
 const fit=models.map(m=>{
  let intersection=0,total=0;
  for(let n=0;n<g.length;n++){intersection+=g[n]&m[n];total+=g[n]+m[n]}
  return 2*intersection/total
 });
 return fit[target]>=Math.max(...fit)-.035?fit[target]:0
}
function detect(data,bg){
 const labels=new Uint8Array(192*108),groups=[[],[],[]];
 for(let n=0;n<labels.length;n++){
  let a=4*n;
  labels[n]=Math.abs(data[a]-bg[a])+Math.abs(data[a+1]-bg[a+1])+Math.abs(data[a+2]-bg[a+2])>108?1:0
 }
 // Keep the largest connected component inside each lane to discard speckles.
 for(let n=0;n<labels.length;n++)if(labels[n]){
  const lane=Math.floor(n%192/64),queue=[n],pts=[];labels[n]=0;
  for(let k=0;k<queue.length;k++){
   let at=queue[k],x=at%64;pts.push([x,at/192|0]);
   for(let b of [at-192,at+192,x?at-1:-1,x<63?at+1:-1])if(labels[b]){labels[b]=0;queue.push(b)}
  }
  if(pts.length>groups[lane].length)groups[lane]=pts
 }
 return groups
}
let captured=-1;
function sample(now){
 if(!stream||cam.readyState<2||now-captured<76)return false;
 captured=now;frame.setTransform(-1,0,0,1,192,0);frame.drawImage(cam,0,0,192,108);
 const data=frame.getImageData(0,0,192,108).data;
 if(count&&now>=deadline){
  background=data;count=0;$('reset').hidden=$('start').hidden=false;$('start').textContent='Danser !';
  guide('Un joueur par couleur • Vérifiez que vos bras et vos pieds sont visibles.')
 }
 if(background)mask=detect(data,background);return true
}
function preview(now){
 sample(now);
 if(stream&&cam.readyState>=2){
  ctx.save();ctx.translate(1056,123);ctx.scale(-1,1);ctx.drawImage(cam,0,0,832,468);ctx.restore();
  colors.forEach((col,i)=>{
   let x=224+i*832/3;ctx.strokeStyle=col;ctx.lineWidth=5;ctx.strokeRect(x,123,832/3,468);
   ctx.fillStyle=col+'80';if(mask)for(let [a,b] of mask[i])ctx.fillRect(x+832*a/192,123+468*b/108,4.5,4.5);
   ctx.fillStyle=ink;ctx.fillRect(x+8,131,62,38);word('J'+(i+1),x+39,159,27,col)
  });
  if(count)word(Math.max(0,Math.ceil((deadline-now)/1000)),640,415,150)
 }
}
const move=n=>{let seq=steps[track%3];return seq[(n%seq.length+seq.length)%seq.length]};
function award(){
 const hits=best.filter(v=>v>=.55).length;
 let earned=best.reduce((sum,v)=>sum+(v>=.76?100:v>=.65?70:v>=.55?40:0),0);
 streak=hits?streak+1:0;
 if(hits){
  earned+=Math.min(streak-1,5)*10;
  score+=earned;
  const length=Number.isFinite(audio.duration)?audio.duration:45;
  stars=Math.min(5,1+Math.floor(score/(Math.max(1,length*bpm/120)*43)));
  effect={at:audio.currentTime,text:hits===3?'MAGIQUE !':hits===2?'GÉNIAL !':'BRAVO !',earned,hits}
 }
 best.fill(0)
}
const themes=[['#201058','#8037cb','#ff617e','#ffdf61','#ff42ac'],['#080946','#2734ae','#b752ff','#8dffff','#ff6fd3'],['#240751','#ae1c9a','#ff6248','#ffe955','#57f5ff']];
let setKey='',scenery;
function backdrop(c,pal){
 let [sky,mid,sea,sun,neon]=pal;
 c.fillStyle=grad(c,0,0,0,465,sky,mid,sea);c.fillRect(0,0,1280,720);
 glow(c,640,280,407,sun+'83');
 c.save();c.beginPath();c.arc(640,307,218,0,2*pi);c.clip();c.fillStyle=grad(c,0,92,0,455,'#fff8b6',sun,sea);
 c.fillRect(400,82,480,165);
 for(let j=0;j<11;j++)c.fillRect(400,249+j*21,480,18-j*1.35);c.restore();
 for(let j=0;j<175;j++)disc(c,j*371%1280,j*j*11%365,j%4*.59,'#ffffff95');
 for(let s of [-1,1]){
  c.save();c.translate(640,0);c.scale(s,1);
  for(let i=0;i<24;i++){
   let x=i*29,h=31+Math.floor((i*73)%119)*(i/24+.25);
   c.fillStyle='#422376';c.fillRect(x,425-h,28,h+2);
   for(let j=0;j<h-10;j+=10)for(let k=0;k<3;k++)if((j+i*k)%3)c.fillStyle=(j+i)%2?neon+'84':sun+'70',c.fillRect(x+4+k*8,428-h+j,4,5)
  }
  for(let [x,y,z] of [[585,150,1],[418,287,.46]]){
   c.save();c.translate(x,y);c.scale(z,z);
   c.beginPath();c.moveTo(44,352);c.quadraticCurveTo(10,94,0,0);c.quadraticCurveTo(54,116,79,352);shape(c,'#211045');
   for(let j=0;j<8;j++){
    c.save();c.rotate(-1.06+j*.54);c.scale(.74+.26*(j%2),1);
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-107,-97,-200,28);
    for(let k=9;k>=0;k--){let a=k/10;c.lineTo(-200*a,30*a-83*sin(a*pi));c.lineTo(-200*a+9,30*a-83*sin(a*pi)+17)}
    shape(c,'#211045');c.restore()
   }
   c.restore()
  }
  c.restore()
 }
 c.fillStyle=grad(c,0,419,0,607,'#31136b','#100f47','#270a56');c.fillRect(0,419,1280,310);
 for(let j=-15;j<=15;j++)line(c,[640+j*43,419],[640+j*140,600],2,neon+'77');
 for(let j=0;j<10;j++)line(c,[0,419+j*j*2.15],[1280,419+j*j*2.15],2,neon+'77');
 for(let x=0;x<1280;x+=27){disc(c,x,418,6,neon);disc(c,x,418,3,white)}
}
function concert(b){
 let pal=themes[track%3],pulse=(.5+.5*cos(b*2*pi))**3;
 if(setKey!==pal){setKey=pal;scenery=surface(1280,720);backdrop(scenery,pal)}
 ctx.drawImage(scenery.canvas,0,0);
 ctx.save();ctx.globalCompositeOperation='lighter';
 for(let i=0;i<6;i++){
  const x=75+i*226,y=425,d=x+sin(b*pi/8+i*2)*400;
  poly(ctx,[[x-10,y],[x+10,y],[d+130,-5],[d-130,-5]],grad(ctx,x,0,x,y,'#ffffff00',colors[i%3]+'24',colors[i%3]+'79'));
  glow(ctx,x,y,53+pulse*23,colors[i%3]+'ab')
 }
 for(let j=0;j<48;j++){
  const h=7+(1+sin(j*3+b*2))*17+10*pulse;
  ctx.fillStyle=pal[4]+'77';ctx.fillRect(27*j,410-h,17,h)
 }
 for(let j=0;j<32;j++){
  let t=b*.5+j*7.9;
  star(ctx,((j*317+sin(t)*19)+1280)%1280,396-((j*113+b*13)%382),3+4*(1+sin(t)),white,4,.21)
 }
 ctx.restore()
}
function celebration(b){
 if(!effect)return;
 let t=audio.currentTime-effect.at;
 if(t<0||t>1.45)return;
 ctx.save();ctx.globalAlpha=clamp((1.45-t)*2.1);
 for(let j=0;j<effect.hits*24;j++){
  let dir=j%2?1:-1,x=640+dir*(590-t*(117+j*67%431)),y=475-t*(690+j*113%515)+t*t*550;
  ctx.save();ctx.translate(x,y);ctx.rotate(j+6*t);
  if(j%4===0)star(ctx,0,0,12,'#fff781');else{ctx.fillStyle=[...colors,white][j%4];ctx.fillRect(-6,-9,6,17)}
  ctx.restore()
 }
 ctx.globalAlpha*=clamp((1.16-t)*4);
 let scale=.84+.16*clamp(t*9)+.15*sin(t*16)*Math.exp(-t*3);
 ctx.translate(640,117);ctx.rotate(-.05);ctx.scale(scale,scale);
 word(effect.text,0,0,58,'#fff649',10);word('+'+effect.earned,0,34,32,white,7);
 for(let s of [-1,1]){star(ctx,s*197,-20,20,'#fff67e',4);star(ctx,s*215,-46,10,white,4)}
 ctx.restore()
}
function ribbon(n,f,span,b){
 ctx.fillStyle=grad(ctx,0,562,0,720,'#23134bee','#10092d','#10092d');ctx.fillRect(0,568,1280,152);
 ctx.fillStyle='#ffffff3d';ctx.fillRect(0,567,1280,4);ctx.fillStyle='#ffec66';ctx.fillRect(0,566,1280*(audio.currentTime/(audio.duration||1)),6);
 word('À VOUS !',150,622,23,'#75fff2');word(names[move(n)],150,671,33);
 ctx.save();ctx.beginPath();ctx.rect(286,571,994,149);ctx.clip();
 const hot=374;
 glow(ctx,hot,646,98,'#a74dfccf');
 oval(ctx,hot,646,66,66,'#42297a','#ffe963',4);
 ctx.beginPath();ctx.arc(hot,646,71,-pi/2,-pi/2+f*2*pi);ctx.strokeStyle=white;ctx.lineWidth=4;ctx.stroke();
 for(let j=6;j>=1;j--){
  if((n+j)*span*60/bpm>=audio.duration)continue;
  const x=hot+160*(j-f)+90*(1-f**6);
  ctx.globalAlpha=clamp((1280-x)/135)*clamp((x-hot-65)/55)*.87;
  dancer(ctx,x,650,.31,poses[move(n+j)],0,true);
  line(ctx,[x-35,709],[x+35,709],4,colors[(n+j)%3])
 }
 ctx.globalAlpha=1;dancer(ctx,hot,650,.35,poses[move(n)],0,true);
 ctx.restore()
}
function topbar(b){
 ctx.fillStyle='#160c3ece';ctx.fillRect(0,0,1280,65);
 word('DANCE',82,43,33);word('KID',186,43,33,'#f9ed54');
 if(mode){
  word('ÉQUIPE',491,41,23,'#71fff7');word(String(score),619,46,40);
  for(let i=0;i<5;i++){if(i<stars)glow(ctx,707+i*41,31,34,'#ffa63399');star(ctx,707+i*41,31,18,i<stars?'#ffeb5d':'#77659d')}
  if(streak>1)word('SÉRIE ×'+streak,1060,43,27,'#fff16c')
 }else word('DANSE LIBRE',640,43,30)
}
function stage(now){
 const fresh=mode&&sample(now);
 if(!playing&&now>=deadline){playing=true;listen()}
 const time=playing?audio.currentTime:0,beat=time*bpm/60,span=2,phase=beat/span,n=Math.floor(phase),pose=move(n);
 const delayed=(time-lag/1000)*bpm/60/span,k=Math.floor(delayed);
 if(mode&&playing&&k>=0){
  if(k!==lastStep){if(lastStep>=0)award();lastStep=k}
  if(fresh&&mask&&delayed-k>.08)mask.forEach((pts,i)=>best[i]=Math.max(best[i],compare(pts,move(k))))
 }
 const b=playing?beat:now/570;
 concert(b);
 for(let i of [0,2,1]){
  const center=i===1,scale=center?1.09:1.0,
   x=640+(i-1)*(380+23*sin(b*pi/8))+sin(b*pi/2)*15,
   floor=center?538:509,y=floor-155*scale;
  oval(ctx,x,floor,169,25,colors[i]+'42',colors[i],3);
  oval(ctx,x,floor,116,16,'#180941ad');
  let u=clamp((phase-n-.52)/.48);u=u*u*(3-2*u);
  const p=poses[pose].map((v,j)=>v+(poses[move(n+1)][j]-v)*u);
  const swing=sin(pi*u);
  p[0]+=23*swing;p[1]+=23*swing;p[2]-=36*swing;p[3]-=36*swing;
  p[6]+=swing*.2;
  dancer(ctx,x,y,scale,p,i,false,b)
 }
 topbar(b);ribbon(n,phase-n,span,b);celebration(b);
 if(!playing){ctx.fillStyle='#100929b9';ctx.fillRect(0,230,1280,135);word('En place !   '+Math.ceil((deadline-now)/1000),640,325,83)}
}
function draw(now){
 if(state==='hud')stage(now);
 else{
  concert(now/650);
  ctx.fillStyle='#11093185';ctx.fillRect(0,0,1280,720);
  if(state==='setup')preview(now);
  if(state==='end'){colors.forEach((_,i)=>dancer(ctx,225+415*i,355,.91,poses[3],i,false,now/550))}
 }
 requestAnimationFrame(draw)
}

// Start the loop on page load. Menu, camera and game use the same clock.
audio.onended=finish;
audio.onerror=()=>{home();$('info').hidden=false;$('info').textContent='Musique illisible. Choisis un autre titre ou un fichier MP3.'};
requestAnimationFrame(draw);
