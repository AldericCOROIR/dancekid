'use strict';
// Camera: stream, empty-room calibration, silhouettes, judging and video recording.
// Everything stays on the phone. The stream and the calibration outlive a song.

/** Runs in a worker so that pixel work never delays the animation. Kept free of outside references. */
function silhouettes(){
 const W=192,H=108,LANE=W/3,GW=48,GH=40;let background=null,gain=[0,0,0],models=[],weights=null,past=[[],[],[]];
 function normalize(points){
  let l=999,r=0,t=999,b=0;for(const n of points){const x=n%W,y=n/W|0;if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y}
  const w=r-l+1,h=b-t+1,grid=new Uint8Array(GW*GH);
  for(const n of points){const x=n%W,y=n/W|0,a=Math.floor(24+(x-l-w/2)*36/h),e=Math.floor(2+(y-t)*36/h);if(a<1||a>46)continue;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)grid[(e+dy)*GW+a+dx]=1}
  return {grid,w,h}
 }
 const ink=(data,w)=>{const out=[];for(let n=0;n<data.length/4;n++)if(data[4*n+3]>100)out.push((n/w|0)*W+n%w);return out};
 // Cells where the poses differ (arms, spread legs) weigh more than the trunk they all share
 function learn(list,w){
  models=list.map(d=>normalize(ink(d,w)).grid);weights=new Float32Array(GW*GH);
  for(let n=0;n<weights.length;n++){let p=0;for(const m of models)p+=m[n];p/=models.length;weights[n]=.12+4*p*(1-p)}
 }
 function detect(data){
  const label=new Uint8Array(W*H),lanes=[[],[],[]],sum=[0,0,0];let quiet=0;
  // 2: clearly different from the empty room. 1: slightly different, kept only when it touches a clear part. Plain shadows are left out.
  for(let n=0;n<label.length;n++){
   let d=0,lo=9,hi=0;for(let k=0;k<3;k++){const b=background[4*n+k]+gain[k],v=data[4*n+k],q=(v+8)/(b+8);d+=Math.abs(v-b);if(q<lo)lo=q;if(q>hi)hi=q}
   label[n]=d>96?2:d>50&&!(hi<1&&lo>.55&&hi-lo<.07)?1:0
  }
  const keep=label.slice(),parts=[[],[],[]];
  for(let n=0;n<label.length;n++)if(label[n]===2){
   const lane=Math.floor(n%W/LANE),queue=[n];label[n]=0;let l=99,r=0;
   for(let k=0;k<queue.length;k++){const at=queue[k],x=at%LANE;if(x<l)l=x;if(x>r)r=x;for(const b of [at-W,at+W,x?at-1:-1,x<LANE-1?at+1:-1])if(label[b]){label[b]=0;queue.push(b)}}
   if(queue.length>24)parts[lane].push({queue,l,r})
  }
  // Clothes that match the furniture can split a body: gather the large pieces that stand above one another
  parts.forEach((list,lane)=>{if(!list.length)return;list.sort((a,b)=>b.queue.length-a.queue.length);const main=list[0];lanes[lane]=main.queue;for(const p of list.slice(1))if(p.queue.length>main.queue.length*.06&&p.l<main.r+4&&p.r>main.l-4)lanes[lane]=lanes[lane].concat(p.queue)});
  // Follow slow light changes on the empty parts, so one calibration lasts for the whole session
  for(let n=0;n<keep.length;n+=1)if(!keep[n]&&!keep[n-3]&&!keep[n+3]&&!keep[n-3*W]&&!keep[n+3*W]){quiet++;for(let k=0;k<3;k++){const e=data[4*n+k]-background[4*n+k];sum[k]+=e;background[4*n+k]+=(e-gain[k])*.02}}
  if(quiet>2000)gain=gain.map((g,k)=>g+(sum[k]/quiet-g)*.25);
  return lanes
 }
 function judge(points,lane,now){
  const history=past[lane];
  if(points.length<130){history.length=0;return null}
  const {grid,w,h}=normalize(points);if(h<30||w<7||w>h*1.6)return null;
  const full=new Uint8Array(W*H);for(const n of points)full[n]=1;
  // Share of the body that changed place during the last 1.3 s
  let moved=0;while(history.length&&now-history[0].at>1300)history.shift();
  for(const old of history){let x=0;for(let n=0;n<full.length;n++)if(n%W>=lane*LANE&&n%W<(lane+1)*LANE)x+=full[n]^old.full[n];moved=Math.max(moved,x/points.length)}
  if(!history.length||now-history.at(-1).at>90)history.push({at:now,full});
  const fit=models.map(m=>{let both=0,all=0;for(let n=0;n<grid.length;n++){both+=weights[n]*(grid[n]&m[n]);all+=weights[n]*(grid[n]+m[n])}return 2*both/all});
  return {fit,moved}
 }
 return {learn,detect,judge,W,H,set background(b){background=b&&Float32Array.from(b);gain=[0,0,0];past=[[],[],[]]},get background(){return background}}
}
/** Points come from here. Tiers: 0 missed, 1 OK, 2 super, 3 perfect. */
const TIERS=[{points:0},{points:40,word:'OK !'},{points:70,word:'SUPER !'},{points:100,word:'PARFAIT !'}];
const MOVED=.13; // a player who stands still never scores, whatever the pose
function tier(result,target,rest){
 if(!result||result.moved<MOVED)return 0;
 const s=result.fit[target],best=Math.max(...result.fit),idle=result.fit[rest];
 if(s<best-.055||s<idle+.03)return 0;
 return s>=.86&&s>=best-.02?3:s>=.77&&s>=best-.04?2:s>=.62?1:0
}
class Camera{
 constructor(video,overlay){
  this.video=video;this.overlay=overlay.getContext('2d');this.front=true;this.stream=null;this.calibrated=false;this.last=-1;this.busy=false;this.results=[null,null,null];this.fresh=0;this.epoch=0;
  const w=90,h=100,c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});
  const draw=p=>{x.clearRect(0,0,w,h);drawPose(x,p,45,52,44,'#fff',true);return x.getImageData(0,0,w,h).data};
  this.canvas=document.createElement('canvas');this.canvas.width=192;this.canvas.height=108;this.small=null;
  this.engine=silhouettes();
  // Poses are only told apart from the others of the same exercise (dance or kata)
  this.study=kind=>{this.names=Object.keys(POSES).filter(n=>POSES[n].kind===kind);const sets=this.names.map(n=>draw(POSES[n]));this.names.push('rest');sets.push(draw({joints:Camera.standing()}));this.rest=this.names.length-1;this.results=[null,null,null];this.engine.learn(sets,w);this.worker?.postMessage({models:sets,w})};
  try{
   const code=`const s=(${silhouettes})();let c=new OffscreenCanvas(192,108).getContext('2d',{willReadFrequently:true});onmessage=({data:m})=>{if(m.models)return s.learn(m.models,m.w);if(m.background!==undefined){s.background=m.background;return}c.setTransform(-1,0,0,1,192,0);c.drawImage(m.frame,0,0,192,108);m.frame.close();const d=c.getImageData(0,0,192,108).data;if(m.capture||!s.background){postMessage({capture:m.capture?d:null,id:m.id});if(m.capture)s.background=d;return}const lanes=s.detect(d);postMessage({id:m.id,lanes:lanes.map(l=>Uint16Array.from(l)),results:lanes.map((l,i)=>s.judge(l,i,m.now))})}`;
   this.worker=new Worker(URL.createObjectURL(new Blob([code],{type:'text/javascript'})));this.worker.onmessage=e=>this.receive(e.data);this.worker.onerror=()=>{this.worker=null;this.busy=false;if(this.saved)this.engine.background=this.saved};
  }catch{this.worker=null}
  this.interval=66;this.study('danse')
 }
 static standing(){const d=new Dancer(DANCER_DATA[0],1),k=encode({b:[0,0,0],l:[.05,-.44,.03],r:[.05,-.44,.03],fl:[.13,0],fr:[.13,0]});d.update([[-1,k],[1,k]],0,0,{groove:0,still:true});return Object.fromEntries(Object.keys(BONE).map(n=>[n,d.p[BONE[n]]]))}
 get live(){return !!this.stream&&this.stream.getVideoTracks()[0]?.readyState==='live'}
 async open(){
  if(this.live)return true;
  const id=++this.epoch,ask=v=>navigator.mediaDevices.getUserMedia({video:v,audio:false});
  const s=await ask({facingMode:{ideal:this.front?'user':'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}});
  if(id!==this.epoch){s.getTracks().forEach(t=>t.stop());return false}
  this.stream=this.video.srcObject=s;s.getVideoTracks()[0].onended=()=>{this.stream=null;this.onlost?.()};await this.video.play();return id===this.epoch
 }
 close(){this.epoch++;this.stream?.getTracks().forEach(t=>t.stop());this.stream=this.video.srcObject=null;this.busy=false}
 /** Another camera sees another room: only then is the calibration lost. */
 flip(){this.front=!this.front;this.forget();this.close()}
 forget(){this.calibrated=false;this.want=false;this.saved=null;this.results=[null,null,null];this.engine.background=null;this.worker?.postMessage({background:null});this.overlay.clearRect(0,0,192,108)}
 capture(){this.want=true}
 receive(m){
  this.busy=false;
  if(m.capture){this.saved=m.capture;this.still=this.shot;this.calibrated=true;this.want=false;this.oncalibrated?.();return}
  if(!m.lanes||!this.calibrated)return;
  // A child never fills a whole lane: this is the room itself, seen from another angle or in another light
  const room=m.lanes.map(l=>l.length>64*108*.60);room.forEach((bad,i)=>{if(bad){m.lanes[i]=[];m.results[i]=null}});
  if(!room.includes(true))this.movedAt=0;else{this.movedAt||=performance.now();if(performance.now()-this.movedAt>2500){this.movedAt=0;this.onmoved?.()}}
  this.results=m.results;this.fresh++;this.onsilhouette?.(m.lanes);
  if(this.showMask){const o=this.overlay,img=o.createImageData(192,108);m.lanes.forEach((l,i)=>{const c=Camera.colors[i];for(const n of l)img.data.set([c[0],c[1],c[2],150],n*4)});o.putImageData(img,0,0)}
 }
 async sample(now){
  if(this.busy||!this.live||this.video.readyState<2||now-this.last<this.interval||(!this.calibrated&&!this.want))return;
  this.last=now;this.busy=true;const capture=this.want;this.onframe?.(this.video);
  if(capture){const c=document.createElement('canvas');c.width=640;c.height=360;c.getContext('2d').drawImage(this.video,0,0,640,360);this.shot=c} // the empty room, for clean cut-outs
  try{
   if(this.worker){const frame=await createImageBitmap(this.video,{resizeWidth:384,resizeHeight:216,resizeQuality:'low'});this.worker.postMessage({frame,now,capture},[frame]);return}
   const c=this.small??=this.canvas.getContext('2d',{willReadFrequently:true});c.setTransform(-1,0,0,1,192,0);c.drawImage(this.video,0,0,192,108);const d=c.getImageData(0,0,192,108).data;
   if(capture){this.engine.background=d;this.receive({capture:d});return}
   const lanes=this.engine.detect(d);this.receive({lanes,results:lanes.map((l,i)=>this.engine.judge(l,i,now))})
  }catch{this.busy=false}
 }
 /** Best tier of each lane for a pose, on the latest picture */
 judge(pose){const t=this.names.indexOf(pose);return this.results.map(r=>tier(r,t,this.rest))}
 get present(){return this.results.map(r=>!!r)}
}
Camera.colors=[[39,243,255],[255,79,198],[255,210,58]];

/** Films a stream (the room, or the whole show in kata mode) with the song on top. The clip lives in memory until the family saves it. */
class Recorder{
 constructor(audio){this.audio=audio;this.clip=null;this.rec=null}
 static get type(){return typeof MediaRecorder==='undefined'?null:['video/mp4;codecs="avc1.42E028,mp4a.40.2"','video/mp4','video/webm;codecs=h264,opus','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||null}
 start(stream){
  this.drop();if(!stream||!Recorder.type)return false;
  let sound=[];try{sound=this.audio.captureStream().getAudioTracks()}catch{} // without it the clip is simply silent
  const parts=[],make=list=>{const r=new MediaRecorder(new MediaStream(list),{mimeType:Recorder.type,videoBitsPerSecond:5e6});r.ondataavailable=e=>e.data.size&&parts.push(e.data);this.done=new Promise(ok=>r.onstop=ok);r.start(1000);return r},video=stream.getVideoTracks()[0];
  try{this.rec=make([video,...sound])}catch{try{this.rec=make([video])}catch{return false}}
  this.parts=parts;return true
 }
 pause(on){if(this.rec)try{on?this.rec.state==='recording'&&this.rec.pause():this.rec.state==='paused'&&this.rec.resume()}catch{}}
 async stop(){
  const r=this.rec;this.rec=null;if(!r)return null;
  if(r.state!=='inactive')r.stop();await this.done;
  this.clip=this.parts.length?new Blob(this.parts,{type:(r.mimeType||Recorder.type).split(';')[0]}):null;this.url=this.clip&&URL.createObjectURL(this.clip);return this.clip
 }
 drop(){if(this.rec){try{this.rec.stop()}catch{}this.rec=null}if(this.url)URL.revokeObjectURL(this.url);this.clip=this.url=null}
 get name(){const d=new Date(),p=n=>String(n).padStart(2,'0');return `DanceKid-${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.${this.clip.type.includes('mp4')?'mp4':'webm'}`}
 /** Gallery on Android (through Main.java), plain download in a browser. */
 async save(progress){
  const clip=this.clip;if(!clip)return false;
  if(!window.Android){const a=document.createElement('a');a.href=this.url;a.download=this.name;a.click();return true}
  if(!Android.begin(this.name,clip.type))return false;
  const size=393216; // multiple of three: chunks can be decoded one by one
  for(let at=0;at<clip.size;at+=size){
   const data=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result.slice(f.result.indexOf(',')+1));f.onerror=no;f.readAsDataURL(clip.slice(at,at+size))});
   if(!Android.append(data)){Android.finish(false);return false}
   progress?.(Math.min(1,(at+size)/clip.size))
  }
  return Android.finish(true)
 }
}
