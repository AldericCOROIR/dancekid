'use strict';
const $=id=>document.getElementById(id), ctx=$('screenGame').getContext('2d'),audio=$('audio'),cam=$('cam');
const colors=['#48f6ef','#ff68c7','#ffcf49'], ink='#171335',white='#fffcff',pi=Math.PI;
const tracks=[['Soleil funk',112,'2.mp3','#ffad35','#c72d64','Facile'],['Minuit club',120,'0.mp3','#f44aab','#531d9f','Disco house'],['Turbo étoile',128,'1.mp3','#25cbcd','#2431a4','Euro disco']];
const steps=[[0,1,0,2,3,4,3,4,5,0,6,0,7,1,7,2],[1,2,3,0,4,3,0,7,5,6,5,6,1,2,0,7],[3,4,1,2,5,6,7,0,4,3,6,5,2,1,7,0]];
// Outward arm angles from vertical, forearm angles, side lean and lifted foot.
const poses=[[90,90,90,90,0,0],[32,145,24,160,-1,0],[145,32,160,24,1,0],[32,32,28,28,0,0],[93,93,0,0,0,0],[90,155,90,145,-1,1],[155,90,145,90,1,-1],[140,140,147,147,0,0]];
const names=['Avion','Disco gauche','Disco droite','Étoile','Muscles','Genou droit','Genou gauche','Bras en bas'];
let state='home',track=0,bpm=112,lag=0,front=true,stream=null,epoch=0,background=null,mask=null,deadline=0,count=0,playing=false,paused=false,score,feedback,best,lastStep,mode=false,url,taps=[];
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
function listen(){audio.play().catch(e=>{if(e.name!=='AbortError'){$('info').hidden=false;$('info').textContent='Lecture impossible. Essaie un fichier MP3.'}})}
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
 score=[0,0,0];feedback=['','',''];best=[0,0,0];lastStep=-1;audio.currentTime=0;
}
function pause(){if(state!=='hud')return;paused=performance.now();audio.pause();show('hold')}
$('pause').onclick=pause;
$('resume').onclick=()=>{show('hud');deadline+=performance.now()-paused;paused=false;if(playing)listen()};
document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.pause();if(state==='hud')pause()}});
function finish(){
 if(state!=='hud')return;
 if(mode&&lastStep>=0)award();stop();show('end');$('titleEnd').textContent=mode?'Bravo le trio !':'Bien dansé !';
 $('totals').innerHTML=mode?score.map((v,i)=>'<h2 style="color:'+colors[i]+'">J'+(i+1)+' · '+v+'</h2>').join(''):'Danse libre • sans score'
}
audio.onended=finish;
audio.onerror=()=>{if(state!=='home')home();$('info').hidden=false;$('info').textContent='Format non lisible. Essaie un autre fichier audio.'};
function disc(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,2*pi);c.fillStyle=color;c.fill()}
function line(c,a,b,w,col){c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()}
function word(t,x,y,size,color=white){ctx.fillStyle=color;ctx.font='900 '+size+'px Arial';ctx.textAlign='center';ctx.fillText(t,x,y)}
function limb(c,a,b,w,color,flat){if(!flat)line(c,a,b,w+8,ink);line(c,a,b,w,flat?white:color)}
function dancer(c,x,y,scale,p,i,flat=false,beat=0){
 c.save();c.translate(x,y);c.scale(scale,scale);
 const col=colors[i],sway=p[4]*25,groove=flat?0:Math.sin(beat*pi*2),down=flat?0:6*(1-Math.cos(beat*pi*2)),hip=[sway*.45,12+down],neck=[sway+groove*5,-68+down];
 for(let s of [-1,1]){
  let lift=Math.max(0,s*p[5]),k=[s*(38+lift*28)+sway*.24,77+down*.45-72*lift],foot=[s*(56+lift*8),145-78*lift];
  limb(c,hip,k,34,'#47428c',flat);limb(c,k,foot,27,col,flat);
  limb(c,foot,[foot[0]+s*19,foot[1]+1],23,white,flat)
 }
 limb(c,hip,neck,68,col,flat);
 for(let j=0;j<2;j++){
  const s=j*2-1,a=[neck[0]+s*30,neck[1]+6],reach=(v,d,r)=>[v[0]+s*r*Math.sin(d*pi/180),v[1]-r*Math.cos(d*pi/180)];
  const elbow=reach(a,p[j]+groove*4,55),hand=reach(elbow,p[j+2]+groove*6,56);
  limb(c,a,elbow,28,col,flat);limb(c,elbow,hand,22,white,flat);disc(c,...hand,flat?15:19,flat?white:ink);if(!flat)disc(c,...hand,15,col)
 }
 c.translate(...neck);c.rotate(.11*p[4]+groove*.06);
 if(flat){disc(c,0,-53,41,white);c.restore();return}
 line(c,[-23,58],[23,58],10,ink);disc(c,0,58,8,white);line(c,[-10,32],[9,16],8,white);
 if(i===1)for(let s of [-1,1]){disc(c,37*s,-87,23,ink);disc(c,37*s,-87,18,col)}
 if(i===2){line(c,[0,-85],[0,-112],6,ink);disc(c,0,-113,10,col)}
 disc(c,0,-51,49,ink);disc(c,0,-51,44,col);
 if(i===0){line(c,[-45,-80],[25,-80],13,ink);line(c,[-45,-83],[25,-83],9,white)}
 line(c,[-18,-50],[18,-50],42,ink);
 for(let s of [-1,1])line(c,[s*16,-56],[s*16,-47],8,white);
 c.strokeStyle=col;c.lineWidth=4;c.beginPath();c.arc(0,-47,10,.23*pi,.77*pi);c.stroke();c.restore()
}
// Fixed-camera foreground segmentation, one 64 × 108 tile per player.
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
function award(){
 best.forEach((v,i)=>{let points=v>=.76?100:v>=.65?60:v>=.55?30:0;score[i]+=points;feedback[i]=points?'+'+points:'Encore !'});best.fill(0)
}
const move=n=>{let seq=steps[track%3];return seq[(n%seq.length+seq.length)%seq.length]};
function stage(now){
 const fresh=mode&&sample(now);
 if(!playing&&now>=deadline){playing=true;listen()}
 const time=playing?audio.currentTime:0,beat=time*bpm/60,span=track===2?2:4,phase=beat/span,n=Math.floor(phase),pose=move(n);
 const delayed=(time-lag/1000)*bpm/60/span,k=Math.floor(delayed);
 if(mode&&playing&&k>=0){
  if(k!==lastStep){if(lastStep>=0)award();lastStep=k}
  if(fresh&&mask&&delayed-k>.13)mask.forEach((pts,i)=>best[i]=Math.max(best[i],compare(pts,move(k))))
 }
 let f=Math.max(0,Math.min(1,(phase-n-.76)/.24));f=f*f*(3-2*f);
 const p=poses[pose].map((v,j)=>v+(poses[move(n+1)][j]-v)*f);
 colors.forEach((col,i)=>{
  let x=244+396*i;
  ctx.fillStyle=col+'22';ctx.beginPath();ctx.moveTo(x-48,0);ctx.lineTo(x+48,0);ctx.lineTo(x+195,520);ctx.lineTo(x-195,520);ctx.fill();
  ctx.beginPath();ctx.ellipse(x,510,156,23,0,0,2*pi);ctx.fillStyle=ink;ctx.fill();ctx.strokeStyle=col;ctx.lineWidth=5;ctx.stroke();
  word('J'+(i+1)+(mode?'   '+score[i]:''),x,55,40,col);
  if(mode&&playing)word(best[i]>.55?'Bien !':feedback[i],x,91,26);
  dancer(ctx,x,332,1.08,p,i,false,playing?beat:now/600);
  if(mode&&mask){
   ctx.fillStyle=ink;ctx.fillRect(x+113,386,76,120);
   ctx.fillStyle=col;for(let [a,b] of mask[i])ctx.fillRect(x+119+a,392+b,1.2,1.2)
  }
 });
 ctx.fillStyle='#100929';ctx.fillRect(0,551,1280,169);
 ctx.fillStyle='#e2ff60';ctx.fillRect(0,548,1280*(time/(audio.duration||1)),5);
 word('MAINTENANT',150,613,22,'#e2ff60');word(names[pose],150,663,34);
 ctx.save();ctx.beginPath();ctx.rect(300,552,980,168);ctx.clip();
 ctx.fillStyle='#493769';ctx.fillRect(306,566,147,143);
 for(let j=n;j<=n+6;j++){
  const distance=j-phase;
  const x=j===n?380:380+185*distance;
  if(j>n&&j*span*60/bpm>=audio.duration)continue;
  ctx.globalAlpha=j===n?1-f:Math.min(.85,distance*3);
  dancer(ctx,x,639,.35,poses[move(j)],0,true)
 }
 ctx.restore();ctx.strokeStyle='#e2ff60';ctx.lineWidth=4;ctx.strokeRect(306,566,147,143);
 if(!playing){ctx.fillStyle='#100929c9';ctx.fillRect(0,228,1280,136);word('En place !   '+Math.ceil((deadline-now)/1000),640,325,83)}
}
function draw(now){
 let bg=ctx.createLinearGradient(0,0,0,720);bg.addColorStop(0,'#120b32');bg.addColorStop(.58,'#502391');bg.addColorStop(1,'#13092d');ctx.fillStyle=bg;ctx.fillRect(0,0,1280,720);
 for(let j=0;j<82;j++)disc(ctx,(j*317)%1280,(j*83+now*.014)%720,j%4+1,colors[j%3]+'70');
 for(let i=-10;i<=10;i++)line(ctx,[640+i*83,436],[640+i*230,720],2,'#ac78ff44');
 for(let i=0;i<6;i++)line(ctx,[0,436+i*i*10],[1280,436+i*i*10],2,'#ac78ff44');
 if(state==='setup')preview(now);
 if(state==='hud')stage(now);
 if(state==='end')colors.forEach((_,i)=>dancer(ctx,220+420*i,350,1.6,poses[3],i,false,now/550));
 requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
