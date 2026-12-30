import {CanvasTexture,SRGBColorSpace} from 'three'
export type Mood='happy'|'neutral'|'angry'|'sad'|'cry'|'laugh'|'love'|'dizzy'|'shock'|'shy'|'closed'|'star'

const W=512,H=400,cache=new Map<string,CanvasTexture>()
const ink='#3a1f30'

function star(c:CanvasRenderingContext2D,x:number,y:number,r:number){c.beginPath();for(let i=0;i<=10;i++){const a=i*Math.PI/5,q=i%2?r*.48:r;c.lineTo(x+Math.sin(a)*q,y-Math.cos(a)*q)}c.closePath()}
function eye(c:CanvasRenderingContext2D,x:number,mood:Mood,shut:boolean,lash:boolean,dots:boolean,s:number,neo:boolean){
  const y=196
  c.lineCap=c.lineJoin='round'
  c.strokeStyle=c.fillStyle=ink
  if(mood==='laugh'){
    c.lineWidth=13
    c.beginPath();c.moveTo(x-s*26,y-25);c.lineTo(x+s*20,y+2);c.lineTo(x-s*26,y+27);c.stroke()
    return
  }
  if(mood==='closed'||shut&&!['love','dizzy','star'].includes(mood)){
    const up=mood==='closed'||mood==='happy'
    c.lineWidth=12
    c.beginPath();c.arc(x,up?y+17:y-17,28,up?Math.PI*1.13:Math.PI*.13,up?Math.PI*1.87:Math.PI*.87);c.stroke()
    if(lash){c.lineWidth=8;const o=-s*28;c.beginPath();c.moveTo(x+o,y+(up?8:-4));c.lineTo(x+o*1.45,y+(up?0:3));c.stroke()}
    return
  }
  if(mood==='star'){c.lineWidth=12;c.strokeStyle='#4a2a20';star(c,x,y-2,42);c.stroke();c.fillStyle='#ffd23f';c.fill();c.fillStyle='#fff6c8';c.beginPath();c.arc(x-9,y-9,7,0,7);c.fill();return}
  if(mood==='love'){
    if(neo){c.strokeStyle='#5d1531';c.lineWidth=15;c.beginPath();c.moveTo(x,y+41);c.bezierCurveTo(x-64,y,x-42,y-51,x,y-17);c.bezierCurveTo(x+42,y-51,x+64,y,x,y+41);c.stroke()}
    c.fillStyle='#ee3d68'
    c.beginPath();c.moveTo(x,y+37)
    c.bezierCurveTo(x-58,y,x-38,y-46,x,y-15);c.bezierCurveTo(x+38,y-46,x+58,y,x,y+37);c.fill()
    c.fillStyle='#ffd0dc';c.beginPath();c.ellipse(x-17,y-13,8,5,-.6,0,7);c.fill()
    return
  }
  if(mood==='dizzy'){
    c.lineWidth=8;c.beginPath()
    for(let a=0;a<15;a+=.25){const r=2+a*2.1;c.lineTo(x+Math.cos(a*s)*r,y+Math.sin(a*s)*r)}
    c.stroke();return
  }
  if(dots){c.beginPath();c.ellipse(x,y,13,19,0,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(x-4,y-7,5,0,7);c.fill();return}
  if(neo&&mood!=='shock'){
    const sad=mood==='sad'||mood==='cry',cut=mood==='angry'
    c.save();if(cut){c.beginPath();c.moveTo(x-s*50,y-34);c.lineTo(x+s*50,y-2);c.lineTo(x+s*50,y+60);c.lineTo(x-s*50,y+60);c.clip()}
    c.fillStyle='#2a171c';c.beginPath();c.ellipse(x,y,23,sad?33:32,0,0,7);c.fill()
    const g=c.createLinearGradient(0,y,0,y+32);g.addColorStop(0,'#2a171c00');g.addColorStop(1,'#8a4a3c');c.fillStyle=g;c.beginPath();c.ellipse(x,y+5,17,24,0,0,7);c.fill()
    c.fillStyle='#fff';c.beginPath();c.ellipse(x-7,y-13+(mood==='shy'?9:0),8.5,10.5,.2,0,7);c.fill();c.beginPath();c.arc(x+8,y+13,sad?6:4,0,7);c.fill();c.restore()
    if(cut){c.lineWidth=10;c.beginPath();c.moveTo(x-s*32,y-32);c.lineTo(x+s*30,y-10);c.stroke()}
    if(lash){c.lineWidth=7;const o=-s*24;c.beginPath();c.moveTo(x+o*.7,y-25);c.lineTo(x+o*1.5,y-35);c.moveTo(x+o,y-14);c.lineTo(x+o*1.75,y-19);c.stroke()}
    return
  }
  const wide=mood==='shock'?.72:1,big=mood==='sad'||mood==='cry'?1.13:1
  const rx=30*wide*big,ry=(mood==='angry'?31:40)*big
  // white, iris, pupil, glints
  c.fillStyle='#fffaf5';c.beginPath();c.ellipse(x,y,rx+4,ry+4,0,0,7);c.fill()
  const iris=c.createLinearGradient(0,y-ry,0,y+ry)
  iris.addColorStop(0,'#28121f');iris.addColorStop(.55,'#5b3030');iris.addColorStop(1,'#b87049')
  const drop=mood==='shy'?9:0
  c.save();c.beginPath();c.ellipse(x,y,rx+4,ry+4,0,0,7);c.clip()
  c.fillStyle=iris;c.beginPath();c.ellipse(x+(mood==='shy'?-7:0),y+drop,(mood==='shock'?13:rx),(mood==='shock'?16:ry),0,0,7);c.fill()
  c.fillStyle='#1d0c17';c.beginPath();c.ellipse(x+(mood==='shy'?-7:0),y+3+drop,rx*.5,ry*.52,0,0,7);c.fill()
  if(mood==='angry'){c.globalCompositeOperation='destination-out';c.fillStyle='#000';c.beginPath();c.moveTo(x-60,y-70);c.lineTo(x+60,y-70);c.lineTo(x+60,y-(s<0?40:4));c.lineTo(x-60,y-(s<0?4:40));c.fill()}
  c.restore()
  c.fillStyle='#fff'
  if(mood!=='shock'){
    c.beginPath();c.ellipse(x-10,y-(mood==='angry'?6:15)+drop,10*big,12*big,.3,0,7);c.fill()
    c.beginPath();c.arc(x+11,y+15,5.5*big,0,7);c.fill()
    if(big>1){c.beginPath();c.ellipse(x-2,y+27,12,5,0,0,7);c.fill()}
  }
  // lid
  c.strokeStyle=ink;c.lineWidth=11;c.beginPath()
  if(mood==='angry'){c.moveTo(x-s*34,y-40);c.lineTo(x+s*33,y-10)}
  else c.ellipse(x,y+2,rx+5,ry+5,0,Math.PI*1.1,Math.PI*1.9)
  c.stroke()
  if(lash){c.lineWidth=8;const o=-s*(rx+3);c.beginPath();c.moveTo(x+o,y-20);c.lineTo(x+o*1.42,y-33);c.moveTo(x+o*1.05,y-9);c.lineTo(x+o*1.5,y-14);c.stroke()}
}
export function faceTexture(mood:Mood,shut:boolean,lash:boolean,dots:boolean,brow:string,neo=false){
  const key=[mood,shut,lash,dots,brow,neo].join()
  const known=cache.get(key)
  if(known)return known
  const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H
  const c=canvas.getContext('2d')!
  // s: +1 for the eye on the left of the drawing, whose nose side is to its right.
  for(const s of [1,-1]){
    const x=256-s*94
    eye(c,x,mood,shut,lash,dots,s,neo)
    c.strokeStyle=brow;c.lineWidth=13;c.lineCap='round'
    const inner=mood==='angry'?24:mood==='sad'||mood==='cry'||mood==='shy'||mood==='dizzy'?-18:mood==='shock'?-4:0
    const lift=mood==='shock'||mood==='love'||mood==='laugh'||mood==='star'?-14:0
    c.beginPath();c.moveTo(x-s*34,118+lift-inner*.45);c.quadraticCurveTo(x,(inner?116:104)+lift,x+s*28,122+lift+inner);c.stroke()
    const hot=['shy','love','dizzy','laugh','cry','star'].includes(mood)
    const blush=c.createRadialGradient(x-s*32,262,2,x-s*32,262,46)
    blush.addColorStop(0,hot?'rgba(255,82,96,.78)':mood==='angry'?'rgba(238,66,56,.6)':'rgba(255,120,120,.5)');blush.addColorStop(1,'rgba(255,110,110,0)')
    c.fillStyle=blush;c.save();c.translate(0,92);c.scale(1,.65);c.beginPath();c.arc(x-s*32,262,46,0,7);c.fill();c.restore()
    if(hot){c.strokeStyle='#e25267aa';c.lineWidth=4;for(let i=0;i<3;i++){c.beginPath();c.moveTo(x-s*32-14+i*13,268);c.lineTo(x-s*32-19+i*13,281);c.stroke()}}
  }
  c.strokeStyle=ink;c.lineWidth=8;c.lineCap='round';c.beginPath()
  const m=278
  if(neo&&['happy','love','closed','neutral','shy'].includes(mood)){c.lineWidth=8;c.lineJoin='round';c.moveTo(226,m-8);c.quadraticCurveTo(231,m+13,243,m+8);c.quadraticCurveTo(252,m+5,256,m-5);c.quadraticCurveTo(260,m+5,269,m+8);c.quadraticCurveTo(281,m+13,286,m-8);c.stroke()}
  else if(mood==='laugh'||mood==='love'||mood==='star'){
    c.fillStyle='#8f2840';c.moveTo(222,m-14);c.quadraticCurveTo(256,m-4,290,m-14);c.quadraticCurveTo(286,m+36,256,m+37);c.quadraticCurveTo(226,m+36,222,m-14);c.fill();c.stroke()
    c.fillStyle='#ff8d94';c.beginPath();c.ellipse(256,m+24,17,9,0,0,7);c.fill()
  }else if(mood==='happy'||mood==='closed'){c.arc(256,m-24,29,.42,Math.PI-.42);c.stroke()}
  else if(mood==='shy'){c.moveTo(236,m);c.quadraticCurveTo(246,m+11,256,m);c.quadraticCurveTo(266,m+11,276,m);c.stroke()}
  else if(mood==='angry'){c.moveTo(230,m+12);c.quadraticCurveTo(256,m-17,282,m+12);c.stroke()}
  else if(mood==='sad'){c.moveTo(238,m+9);c.quadraticCurveTo(256,m-7,274,m+9);c.stroke()}
  else if(mood==='cry'){c.fillStyle='#8f2840';c.moveTo(228,m+24);c.quadraticCurveTo(256,m-30,284,m+24);c.quadraticCurveTo(256,m+12,228,m+24);c.fill();c.stroke()}
  else if(mood==='shock'){c.fillStyle='#8f2840';c.ellipse(256,m+6,14,19,0,0,7);c.fill();c.stroke()}
  else if(mood==='dizzy'){c.moveTo(222,m+4);for(let i=1;i<=6;i++)c.lineTo(222+i*11.5,m+(i%2?-7:8));c.stroke()}
  else {c.moveTo(242,m+2);c.quadraticCurveTo(256,m+7,270,m+2);c.stroke()}
  const texture=new CanvasTexture(canvas)
  texture.colorSpace=SRGBColorSpace
  texture.anisotropy=4
  cache.set(key,texture)
  return texture
}
export type Badge='vein'|'drop'|'heart'|'zzz'|'note'
const badges=new Map<Badge,CanvasTexture>()
export function badgeTexture(kind:Badge){
  const known=badges.get(kind)
  if(known)return known
  const canvas=document.createElement('canvas');canvas.width=canvas.height=128
  const c=canvas.getContext('2d')!
  c.lineCap='round';c.lineWidth=13
  if(kind==='vein'){
    c.strokeStyle='#ec2b3c'
    for(let i=0;i<4;i++){c.save();c.translate(64,64);c.rotate(i*Math.PI/2);c.beginPath();c.moveTo(12,48);c.quadraticCurveTo(14,14,48,12);c.stroke();c.restore()}
  }else if(kind==='drop'){
    c.fillStyle='#8fdcff';c.strokeStyle='#4ba9dc';c.lineWidth=6;c.beginPath();c.moveTo(64,12);c.bezierCurveTo(20,72,34,114,64,114);c.bezierCurveTo(94,114,108,72,64,12);c.fill();c.stroke()
    c.fillStyle='#fff';c.beginPath();c.ellipse(50,84,8,14,.3,0,7);c.fill()
  }else if(kind==='heart'){
    c.fillStyle='#ff4b7d';c.beginPath();c.moveTo(64,112);c.bezierCurveTo(-18,56,22,-4,64,34);c.bezierCurveTo(106,-4,146,56,64,112);c.fill()
    c.fillStyle='#ffd3e0';c.beginPath();c.ellipse(38,42,11,7,-.7,0,7);c.fill()
  }else{
    c.fillStyle=kind==='zzz'?'#fff':'#ffe27a';c.strokeStyle='#6b3a68';c.lineWidth=8;c.font='800 92px Fredoka,sans-serif';c.textAlign='center';c.textBaseline='middle'
    const s=kind==='zzz'?'z':'♪';c.strokeText(s,64,64);c.fillText(s,64,64)
  }
  const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace
  badges.set(kind,texture)
  return texture
}
