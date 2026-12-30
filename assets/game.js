'use strict';
// Game: songs, screens, clock, team score and the show director. Rendering is in stage.js, camera work in camera.js.
const $=id=>document.getElementById(id),audio=$('audio');
const LANES=['#27f3ff','#ff4fc6','#ffd23a'];
// offset: position of the first beat in the file, in seconds
const SONGS=[
 {name:'Soleil funk',style:'Facile',bpm:112,offset:-.02,file:'2.mp3',a:'#ff8a2a',b:'#e0207f',world:0},
 {name:'Minuit club',style:'Disco house',bpm:120,offset:-.012,file:'0.mp3',a:'#ff4fc6',b:'#4a22d8',world:1},
 {name:'Turbo étoile',style:'Euro disco',bpm:128,offset:.06,file:'1.mp3',a:'#19c6e8',b:'#5a25d0',world:2}
];
const LEGEND={name:'Les gardiens de l’aube',style:'Kata épique : kimono orange, cheveux d’or et foudre bleue',bpm:120,offset:0,file:'3.mp3',a:'#ff7a26',b:'#5a1fb0',world:3,kata:true};
let stage;try{stage=new Stage($('stage'))}catch(e){stage=null;$('info').textContent='Affichage 3D impossible sur cet appareil. Mets à jour Android System WebView.';throw e}
const camera=new Camera($('cam'),$('mask')),recorder=new Recorder(audio),kata=new Kata(stage,camera);
let mode='danse',danced=SONGS[0];
let state='home',song=SONGS[0],routine,bpm=112,lag=0,film=!!Recorder.type,scored=false,wantStart=false;
let playing=false,paused=0,startAt=0,clock=0,mine=null,taps=[],round=0;
let idle=0,score=0,series=0,stars=0,next=0,best=[0,0,0],seen=[0,0,0],goal=1;

// ---------- screens
function show(s){
 state=s;document.querySelectorAll('section').forEach(e=>e.hidden=e.id!==s);
 $('live').className=s==='setup'&&camera.live?'big':(s==='hud'||s==='hold')&&scored&&!song.kata?'small':'';camera.showMask=s==='setup';
 $('recalibrate').hidden=!camera.calibrated;kata.setFilmed(!!song.kata&&scored&&(s==='hud'||s==='hold'));stage.dim=s==='hold'?.55:1
}
function home(){round++;playing=false;paused=0;scored=false;audio.pause();recorder.drop();$('rec').hidden=true;$('replay').removeAttribute('src');$('big').textContent='';show('home');preview()}
document.querySelectorAll('.back').forEach(b=>b.onclick=home);

// ---------- songs
/** Songs are played from memory: this is what lets the recorder put the music on the clip. */
function load(s){
 if(s.url||!s.file)return Promise.resolve(s.url);
 return s.loading??=new Promise(ok=>{const x=new XMLHttpRequest();x.open('GET',s.file);x.responseType='arraybuffer';x.onload=()=>ok(x.response?.byteLength?s.url=URL.createObjectURL(new Blob([x.response],{type:'audio/mpeg'})):s.url=s.file);x.onerror=()=>ok(s.url=s.file);x.send()})
}
async function pick(s,listen=true){
 song=s;audio.pause();$('custom').hidden=s!==mine;[...$('songs').children].forEach(b=>b.classList.toggle('picked',b.song===s));
 stage.setWorld(s.world);kata.reset();camera.study(s.kata?'kata':'danse');const url=await load(s);if(song!==s)return;
 if(audio.src!==url&&!audio.src.endsWith('/'+url))audio.src=url;bpm=s.bpm;preview();if(listen&&state==='home')listen_()
}
function listen_(){return audio.play().then(()=>true,e=>{if(e.name!=='AbortError'){home();$('info').textContent='Lecture impossible. Essaie un fichier MP3.'}})}
function tile(s){const b=document.createElement('button');b.song=s;b.style.cssText=`--a:${s.a};--b:${s.b}`;b.append(Object.assign(document.createElement('b'),{textContent:s.name}),Object.assign(document.createElement('small'),{textContent:s.style+(s===mine||s.kata?'':' · '+s.bpm+' BPM')}));b.onclick=()=>song===s&&!audio.paused?audio.pause():pick(s);$('songs').append(b)}
/** First choice of the menu: dance, or the fighting kata where the players are filmed as guardians. */
function choose(m){
 mode=m;$('modeDance').classList.toggle('on',m==='danse');$('modeKata').classList.toggle('on',m==='kata');$('songs').textContent='';
 (m==='kata'?[LEGEND]:[...SONGS,...(mine?[mine]:[])]).forEach(tile);$('next').textContent=m==='kata'?'Combattre !':'Danser !';$('addMusic').hidden=m==='kata';if(!song.kata)danced=song;pick(m==='kata'?LEGEND:danced,choose.heard);choose.heard=true
}
$('modeDance').onclick=()=>choose('danse');$('modeKata').onclick=()=>choose('kata');
$('music').onchange=e=>{
 const f=e.target.files[0];if(!f)return;if(mine)URL.revokeObjectURL(mine.url);
 mine={name:'Ma musique',style:f.name,bpm:120,offset:0,url:URL.createObjectURL(f),a:'#8f5cff',b:'#ff3f9d',world:((mine?.world??-1)+1)%3};danced=mine;choose('danse');$('chosen').textContent=f.name;$('tempo').value=120;taps=[]
};
$('tempo').onchange=()=>{mine.bpm=clamp(+$('tempo').value||120,60,200);bpm=mine.bpm;preview()};
$('tap').onclick=()=>{
 const t=performance.now(),at=audio.currentTime;if(taps.length&&t-taps.at(-1)[0]>1400)taps=[];taps.push([t,at]);if(taps.length>12)taps.shift();if(taps.length<3)return;
 mine.bpm=clamp(Math.round(60000*(taps.length-1)/(t-taps[0][0])),60,200);$('tempo').value=bpm=mine.bpm;
 // The taps also tell where the beat falls
 let x=0,y=0;const p=60/mine.bpm;for(const [,a] of taps){x+=Math.cos(a/p*2*Math.PI);y+=Math.sin(a/p*2*Math.PI)}mine.offset=Math.atan2(y,x)/(2*Math.PI)*p;preview()
};
$('lag').onclick=()=>{lag=(lag+50)%1050;$('lag').textContent='Retard TV : '+lag+' ms'};
$('film').hidden=!Recorder.type;$('film').onclick=()=>{film=!film;$('film').textContent='Filmer : '+(film?'oui':'non');$('film').classList.toggle('on',film)};

// ---------- framing and calibration
const guide=s=>$('guide').textContent=s;
$('next').onclick=()=>{audio.pause();camera.calibrated?resumeCamera():setup()};
$('recalibrate').onclick=()=>{audio.pause();camera.forget();setup()};
$('free').onclick=()=>{audio.pause();begin(false)};
$('flip').onclick=()=>{camera.flip();setup()};
async function openCamera(){const id=round;try{return await camera.open()&&id===round}catch(e){if(id===round){show('setup');guide('Caméra indisponible. Vérifie l’autorisation, ou choisis « Sans caméra » à l’accueil.');$('start').hidden=$('reset').hidden=true}return false}}
/** Next song: same room, same calibration, straight to the dance. */
async function resumeCamera(){if(await openCamera())begin(true)}
async function setup(){
 round++;playing=false;show('setup');$('start').hidden=$('reset').hidden=true;guide('Autorise la caméra pour compter les points.');
 if(!await openCamera())return;show('setup');ready()
}
function ready(){
 const ok=camera.calibrated;$('start').hidden=false;$('reset').hidden=!ok;$('start').textContent=ok?(song.kata?'Combattre !':'Danser !'):'Calibrer';
 guide(ok?'Un enfant par couleur. Vérifiez que les bras et les pieds sont visibles.':'Téléphone fixe. Sortez tous du cadre pendant les 5 secondes.')
}
$('reset').onclick=()=>{camera.forget();ready()};
$('start').onclick=()=>{if(camera.calibrated)return begin(true);$('start').hidden=true;guide('Sortez du cadre, la pièce doit être vide.');startAt=performance.now()+5000;wantStart=true};
camera.oncalibrated=()=>{$('big').textContent='';if(state==='setup')ready()};
camera.onmoved=()=>{if(state!=='hud'||!playing)return;pause();$('holdWhy').hidden=false};
$('redo').onclick=()=>{audio.pause();camera.forget();setup()};
camera.onlost=()=>{if(state==='setup')home();else if(state==='hud'){pause();camera.open().catch(()=>{})}};

// ---------- dance
function preview(){routine=song.kata?Kata.play:choreograph(ROUTINES[song.world],4000);bpm=song.bpm;idle=song.kata?26:0}
function begin(withCamera){
 round++;scored=withCamera;playing=false;paused=0;bpm=song.bpm;recorder.drop();
 const length=isFinite(audio.duration)?audio.duration:45;routine=song.kata?Kata.play:choreograph(ROUTINES[song.world],(length-song.offset)*bpm/60);kata.reset();
 score=series=stars=next=0;best=[0,0,0];seen=[0,0,0];audio.currentTime=0;clock=0;startAt=performance.now()+4*60000/Math.max(100,bpm)+600;
 $('points').textContent='0';$('fill').style.transform='scaleY(0)';document.querySelectorAll('#gauge s').forEach(s=>s.classList.remove('won'));
 for(const id of ['gauge','score','cards'])$(id).hidden=!withCamera;document.body.classList.toggle('kata',!!song.kata);$('order').textContent='';$('shouts').textContent='';strip.clear();show('hud')
}
function play(){playing=true;clock=0;const id=round;listen_().then(ok=>{if(ok&&id===round&&scored&&film){const show=song.kata?$('stage').captureStream(30):camera.stream;stage.locked=!!song.kata;$('rec').hidden=!recorder.start(show)}})}
function pause(){if(state!=='hud')return;paused=performance.now();audio.pause();recorder.pause(true);$('holdWhy').hidden=true;$('redo').hidden=!scored;show('hold')}
$('pause').onclick=pause;
$('resume').onclick=()=>{startAt+=performance.now()-paused;paused=0;show('hud');if(playing){listen_();recorder.pause(false)}};
$('again').onclick=()=>scored?resumeCamera():begin(false);
document.addEventListener('visibilitychange',()=>{if(document.hidden){audio.pause();pause();if(!recorder.rec)camera.close()}else if(scored&&state==='hold')camera.open().catch(()=>{});else if(state==='setup')setup()});
/** Android back button, called by Main.java. False lets the app close. */
function onBack(){if(state==='home')return false;state==='hud'?pause():home();return true}
async function finish(){
 if(state!=='hud')return;while(scored&&next<routine.hits.length&&routine.hits[next].beat<=beatNow())settle();
 playing=false;const id=round;$('rec').hidden=true;show('end');stage.burst();
 stage.locked=false;$('titleEnd').textContent=song.kata?'Le monde est sauvé !':!scored?'Bien dansé !':stars>=5?'Légendaire !':stars>=3?'Bravo l’équipe !':'Bien joué !';
 $('stars').innerHTML=scored?Array.from({length:5},(_,i)=>`<s class="${i<stars?'won':''}" style="animation-delay:${.25+i*.22}s">★</s>`).join(''):'';$('total').textContent=scored?score+(song.kata?' points d’énergie':' points ensemble'):song.kata?'Entraînement terminé':'Danse libre';
 $('clip').hidden=true;const clip=await recorder.stop();if(!clip||id!==round)return;
 $('replay').src=recorder.url;$('clip').hidden=false;$('share').hidden=true;$('save').hidden=false;$('saved').textContent=song.kata?'Votre légende':'Votre danse'
}
$('save').onclick=async()=>{
 const b=$('save');b.hidden=true;let ok=false;try{ok=await recorder.save(p=>$('saved').textContent='Copie… '+Math.round(p*100)+' %')}catch{}
 $('saved').textContent=ok?'Vidéo enregistrée':'Échec de l’enregistrement';b.hidden=ok;$('share').hidden=!(ok&&window.Android?.canShare())
};
$('share').onclick=()=>Android.share();
audio.onended=finish;
audio.onerror=()=>{if(!audio.getAttribute('src'))return;home();$('info').textContent='Musique illisible. Choisis un autre titre ou un fichier MP3.'};

// ---------- team score. A hit is open from .55 beat-seconds before its accent to a little after the next half-beat.
const DANCE_STARS=[.05,.16,.29,.43,.58],KATA_STARS=[.04,.13,.23,.34,.45],THRESHOLDS=DANCE_STARS;
$('gauge').insertAdjacentHTML('beforeend',THRESHOLDS.map((t,i)=>`<s style="bottom:${t/THRESHOLDS[4]*92}%">★</s>`).join(''));
LANES.forEach((c,i)=>$('cards').insertAdjacentHTML('beforeend',`<div class="card" style="--c:${c}"><b>J${i+1}</b></div>`));
function pop(parent,cls,text){const e=document.createElement(cls==='shout'?'p':'span');e.className=cls;if(cls==='shout')e.id='shout';e.textContent=text;e.onanimationend=()=>e.remove();parent.append(e)}
function watch(beat){
 const hit=routine.hits[next];if(!hit)return;const late=(beat-hit.beat)*60/bpm-lag/1000-.12; // people react and cameras lag a little
 if(late>.55)return settle();
 if(late>-.40&&camera.fresh!==watch.seen){watch.seen=camera.fresh;(song.kata?kata.judge(hit.pose):camera.judge(hit.pose)).forEach((t,i)=>{if(t>best[i]){if(t===3)cheer(i,3);best[i]=t}});camera.present.forEach((p,i)=>{if(p)seen[i]++;$('cards').children[i].classList.toggle('away',!p)})}
}
function cheer(i,t){const card=$('cards').children[i];card.querySelectorAll('.word').forEach(w=>w.remove());pop(card,'word t'+t,song.kata?KATA_WORDS[t]:TIERS[t].word);if(song.kata)stage.hits[i]=t/3;else stage.celebrate(i,t/3)}
function settle(){
 next++;best.forEach((t,i)=>{if(t===1||t===2)cheer(i,t)});
 const hits=best.filter(Boolean).length,players=Math.max(1,seen.filter(n=>n>next*2).length);
 series=hits?series+1:0;if(hits){score+=best.reduce((s,t)=>s+TIERS[t].points,0)+Math.min(series-1,5)*10;$('points').textContent=score}
 if(!song.kata&&hits>=2&&hits===players){const all=best.every(t=>t===3||!t);if(all||series%8===0){$('shouts').textContent='';pop($('shouts'),'shout',all?'MAGIQUE !':'EN FEU !');stage.celebrate(1,1,true)}}
 goal=Math.max(1,routine.hits.length)*100*players;const part=score/goal,steps=song.kata?KATA_STARS:DANCE_STARS;$('fill').style.transform=`scaleY(${Math.min(1,part/steps[4]*.92+.03)})`;
 while(stars<5&&part>=steps[stars]){$('gauge').querySelectorAll('s')[stars].classList.add('won');stars++;if(!song.kata)stage.burst()}
 best=[0,0,0]
}

// ---------- pictograms: drawn once, then only moved
const strip={
 items:new Map(),cache:{},lead:7.5,
 clear(){this.items.forEach(e=>e.remove());this.items.clear();$('move').textContent=''},
 picture(pose,color){const key=pose+color,c=this.cache[key]??=(()=>{const c=document.createElement('canvas');c.width=224;c.height=280;drawPose(c.getContext('2d'),POSES[pose],112,150,122,color);return c})(),e=document.createElement('canvas');e.width=224;e.height=280;e.getContext('2d').drawImage(c,0,0);return e},
 update(beat){
  const vh=innerHeight/100,edge=$('strip').clientWidth,step=Math.max(12.4*vh,edge/this.lead);let name='',say='';
  routine.hits.forEach((h,i)=>{
   const d=h.beat-beat;let e=this.items.get(i);
   if(d>this.lead||d<-.7){if(e){e.remove();this.items.delete(i)}return}
   if(!e){e=this.picture(h.pose,LANES[(1+(i>>2))%3]);$('strip').append(e);this.items.set(i,e)}
   const gone=d<0?clamp(-d/.6):0,x=Math.max(0,d)*step,k=d<0?1+gone*.35:1-.14*clamp(d/1.4);
   e.style.transform=`translate3d(${x.toFixed(1)}px,${(-gone*3*vh).toFixed(1)}px,0) scale(${k.toFixed(3)})`;e.style.opacity=(clamp((edge-x)/(9*vh))*(1-gone)).toFixed(2);if(!name&&d>-.3)name=h.name;if(h.say&&d<1.2)say=h.say
  });
  // Keep the cue visible throughout the six-second charge.
  if(song.kata && beat>=91 && beat<115){
   say=beat<97?'Mains à la hanche !':beat<103?'Charge la boule !':beat<108?'Pousse devant toi !':'Garde les bras tendus !'
  }
  if($('move').textContent!==name)$('move').textContent=name;if($('order').textContent!==say){const o=$('order');o.textContent=say;o.style.animation='none';o.offsetWidth;o.style.animation=''}
 }
};

// ---------- director: formations and camera
const HOMES=[[[-1.38,0,-.12],[0,0,-.12],[1.38,0,-.12]],[[-1.36,0,-.45],[0,0,.28],[1.36,0,-.45]],[[-1.30,0,.18],[0,0,-.55],[1.30,0,.18]],[[-1.42,0,-.30],[0,0,.12],[1.42,0,-.30]]];
const places=HOMES[1].map(h=>[...h]),view={eye:[0,3.4,10],at:[0,1,0],roll:0,fov:32};
function direct(beat,dt){
 const phrase=Math.floor(Math.max(0,beat)/16),aim=state==='home'||state==='end'||song.kata?HOMES[1]:HOMES[[1,0,2,3][phrase%4]];
 places.forEach((p,i)=>{for(let k=0;k<3;k++)p[k]+=(aim[i][k]-p[k])*(1-Math.exp(-dt*2.2))});
 const A=innerWidth/Math.max(1,innerHeight),far=Math.max(1,2.02/A),t=beat*Math.PI/16,push=Math.pow(.5+.5*Math.cos(beat*2*Math.PI),2);let eye,at;
 if(state==='home')[eye,at]=[[Math.sin(t)*.7,1.25,6.0*far],[0,.52,0]];
 else if(state==='setup')[eye,at]=[[0,1.6,7.5*far],[0,1,0]];
 else if(state==='end')[eye,at]=[[-.9+Math.sin(t)*.3,.85,5.4*far],[.55,.98,0]];
 else if(song.kata&&playing)[eye,at]=kata.shot(beat,t,far);
 else if(!playing)[eye,at]=[[0,1.1,5.2*far],[0,.88,0]];
 else{const low=phrase%4===2,wide=phrase%4===3;[eye,at]=[[Math.sin(t)*(wide?.85:.45),low?.62:wide?1.75:1.12,(5.32-(phrase%2?.14:0)+(wide?.35:0)-push*.05)*far],[Math.sin(t)*.10,low?.98:.88,0]]}
 const k=1-Math.exp(-dt*(playing&&beat>1?1.9:1.5));for(let i=0;i<3;i++){view.eye[i]+=(eye[i]-view.eye[i])*k;view.at[i]+=(at[i]-view.at[i])*k}view.roll+=((playing?Math.sin(t*.5)*.012:0)-view.roll)*k;Object.assign(stage.cam,view)
}

// ---------- clock and frame loop
/** The browser reports the song position in uneven steps; the show runs on a smooth estimate of it. */
function advance(dt){
 if(audio.paused||audio.seeking)return;const at=audio.currentTime;
 if(at===0&&clock===0)return;clock+=dt*(audio.playbackRate||1);const error=at-clock;clock=Math.abs(error)>.12?at:clock+error*.05
}
const beatNow=()=>(clock-song.offset)*bpm/60;
let before=0;
function frame(now){
 requestAnimationFrame(frame);
 const dt=Math.min(.1,(now-before)/1000||.016);stage.pace((now-before)/1000,state==='home'||state==='setup');before=now;
 if(state==='hold'){stage.render(paused,frame.last);return}
 advance(dt);let beat;
 if(state==='hud'){
  if(!playing){
   const left=(startAt-now)/60000*Math.max(100,bpm);beat=-left;const n=Math.ceil(left);$('big').textContent=n>0&&n<4?n:'';if(left<=0){$('big').textContent='';play()}
  }else beat=beatNow();
  if(scored){camera.sample(now);if(playing)watch(beat)}
  strip.update(beat);$('bar').style.transform=`scaleX(${audio.duration?clock/audio.duration:0})`
 }else{
  idle+=dt*bpm/60;if(song.kata&&idle>112)idle=26;if(state==='home'&&!audio.paused&&clock>0){beat=beatNow();idle=beat}else beat=idle; // the menu dances along with the extract
  if(state==='setup'){if(wantStart){const n=Math.ceil((startAt-now)/1000);$('big').textContent=n>0?n:'';if(n<=0){wantStart=false;camera.capture()}}if(camera.live)camera.sample(now)}else wantStart=false
 }
 direct(beat,dt);
 const view=state==='end'&&!song.kata?frame.end:routine,scene={beat:state==='end'&&song.kata?148+idle%8:beat,bpm,keys:view.keys,homes:places,playing:state==='hud'&&playing,groove:song.kata?.35:1,layer:song.kata?kata:null};
 frame.last=scene;if(song.kata)kata.teach(scene,dt);stage.step(dt,scene);if(song.kata)kata.step(dt,scene.beat);stage.render(now,scene)
}
frame.end=choreograph('clap wave hips disco disco- star sun wave- hips- star'.split(' '),4000);
kata.onshout=t=>{if(state==='hud'){$('shouts').textContent='';pop($('shouts'),'shout',t)}};
preview();choose('danse');requestAnimationFrame(frame);[...SONGS,LEGEND].forEach(load);
