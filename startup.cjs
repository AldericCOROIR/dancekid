// Feed browser events to the packaged script, without calling any game functions.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createCanvas}=require('@napi-rs/canvas');
const elem=()=>({children:[],append(v){this.children.push(v)},style:{setProperty(){}},classList:{toggle(){}}});
const video=createCanvas(192,108), screen=createCanvas(1280,720);
const feed=video.getContext('2d');feed.fillStyle='#ff0000';feed.fillRect(0,0,192,108);
let now=0,stopped=false,queue=[];
const audio={duration:40,paused:true,play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}};
Object.assign(video,{readyState:4,play:async()=>{}});
const nodes={screenGame:screen,cam:video,audio};
const byId=id=>nodes[id]??={...elem(),id};
const sections=['setup','home','hold','end','hud'].map(byId);
const document={getElementById:byId,createElement:t=>t==='canvas'?createCanvas(1,1):elem(),querySelectorAll:s=>s==='section'?sections:[],addEventListener(){}};
const stream={getTracks:()=>[{stop(){stopped=true}}],getVideoTracks:()=>[{}]};
const context={document,navigator:{mediaDevices:{getUserMedia:async()=>stream}},performance:{now:()=>now},requestAnimationFrame:cb=>queue.push(cb)};
const tick=t=>{now=t;assert.equal(queue.length,1,'expected one pending animation frame');queue.shift()(t);assert.equal(queue.length,1)};
const pixel=(x,y)=>Array.from(screen.getContext('2d').getImageData(x,y,1,1).data);
async function run(){
 vm.runInNewContext(fs.readFileSync(process.argv[2]||'assets/game.js','utf8'),context);
 tick(100);assert.equal(pixel(10,10)[3],255);
 nodes.next.onclick();await new Promise(r=>setImmediate(r));tick(200);
 assert.equal(nodes.setup.hidden,false);assert.equal(nodes.start.hidden,false);
 assert.deepEqual(pixel(410,310),[255,0,0,255]);
 nodes.start.onclick();tick(5175);assert(nodes.start.hidden);tick(5300);
 assert.equal(nodes.start.textContent,'Danser !');assert(!nodes.start.hidden);
 nodes.start.onclick();tick(5600);assert(audio.paused);tick(10900);
 assert(!audio.paused);assert(!nodes.hud.hidden);
 audio.currentTime=1.5;tick(12400);
 nodes.pause.onclick();assert(audio.paused);tick(13000);nodes.resume.onclick();assert(!audio.paused);
 audio.onended();assert(!nodes.end.hidden);assert(stopped);
 nodes.next.onclick();await new Promise(r=>setImmediate(r));nodes.free.onclick();
 tick(19000);assert(!audio.paused);audio.onended();assert(!nodes.end.hidden);
 console.log('PASS auto-start, camera preview, calibration, countdown, play, pause, resume, finish, free mode')
}
run().catch(e=>{console.error(e);process.exitCode=1})
