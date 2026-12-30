const {createCanvas}=require('@napi-rs/canvas'),fs=require('fs'),assert=require('node:assert')
const el=()=>({children:[],style:{setProperty(){}},append(v){this.children.push(v)},classList:{toggle(){}},pause(){},play(){return Promise.resolve()}})
let nodes={screenGame:createCanvas(1280,720)}
const document={getElementById:id=>nodes[id]??=el(),createElement:t=>t==='canvas'?createCanvas(1,1):el(),querySelectorAll:()=>[],addEventListener(){}}
function requestAnimationFrame(){}
eval(fs.readFileSync('assets/game.js','utf8')+`
for(let i=0;i<poses.length;i++){
 frame.setTransform(1,0,0,1,0,0);frame.clearRect(0,0,192,108);
 dancer(frame,32,55,.21,poses[i],0,true);
 let m=detect(frame.getImageData(0,0,192,108).data,new Uint8Array(192*108*4));
 
 assert(compare(m[0],i)>.76);assert(models.every((_,j)=>i===j||!compare(m[0],j)));assert(!compare(m[1],i)&&!compare(m[2],i))
}
begin(true);playing=true;audio.currentTime=2.48;audio.duration=40;lastStep=1;best=[.88,.75,.9];draw(600);audio.currentTime=2.79;draw(910);
fs.writeFileSync('DanceKid-v2.png',nodes.screenGame.toBuffer('image/png'));
assert.equal(score,270);assert.equal(stars,1);best=[0,0,0];award();assert.equal(score,270);assert.equal(streak,0);best=[.8,0,0];award();assert.equal(score,370);
pause();assert.equal(state,'hold');$('resume').onclick();assert.equal(state,'hud');finish();assert.equal(state,'end')
`)
