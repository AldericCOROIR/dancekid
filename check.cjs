const {createCanvas}=require('@napi-rs/canvas'),fs=require('fs'),assert=require('node:assert')
const el=()=>({children:[],style:{setProperty(){}},append(v){this.children.push(v)},classList:{toggle(){}},pause(){},play(){return Promise.resolve()}})
let nodes={screenGame:createCanvas(1280,720)}
const document={getElementById:id=>nodes[id]??=el(),createElement:t=>t==='canvas'?createCanvas(1,1):el(),querySelectorAll:()=>[],addEventListener(){}}
function requestAnimationFrame(){}
eval(fs.readFileSync('assets/game.js','utf8')+`
for(let i=0;i<8;i++){
 frame.setTransform(1,0,0,1,0,0);frame.clearRect(0,0,192,108);
 dancer(frame,32,55,.21,poses[i],0,true);
 let m=detect(frame.getImageData(0,0,192,108).data,new Uint8Array(192*108*4));
 console.log(i,models.map((_,j)=>compare(m[0],j).toFixed(2)).join(' '));
 assert(compare(m[0],i)>.76);assert(models.every((_,j)=>i===j||!compare(m[0],j)));assert(!compare(m[1],i)&&!compare(m[2],i))
}
begin(true);playing=true;audio.currentTime=2.20;audio.duration=40;draw(600);
fs.writeFileSync('preview.png',nodes.screenGame.toBuffer('image/png'));
pause();assert.equal(state,'hold');$('resume').onclick();assert.equal(state,'hud');finish();assert.equal(state,'end')
`)
