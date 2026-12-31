// A mirror ball whose tiles are the photos. Plain canvas, so it costs a phone very little.
import {cover,loadImage} from './kit'
const ROWS=9,COLS=18
export async function skin(srcs:string[]){
  const c=document.createElement('canvas');c.width=1152;c.height=576;const g=c.getContext('2d')!
  const pics=(await Promise.allSettled(srcs.slice(0,8).map(loadImage))).flatMap(r=>r.status==='fulfilled'?[r.value]:[])
  g.fillStyle='#3a1a52';g.fillRect(0,0,1152,576)
  // Each photo spans three tiles by three, so faces stay readable as they turn.
  if(pics.length)for(let y=0;y<3;y++)for(let x=0;x<6;x++)cover(g,pics[(x+y*2)%pics.length],x*192,y*192,192,192)
  return c
}
export function drawBall(c:CanvasRenderingContext2D,art:HTMLCanvasElement|null,size:number,turn:number,open=0){
  const r=size/2*.96,tw=1152/COLS,th=576/ROWS;c.clearRect(0,0,size,size);c.save();c.translate(size/2,size/2)
  c.fillStyle='#2a1238';c.beginPath();c.arc(0,0,r,0,6.3);c.fill()
  const at=(lat:number,lon:number)=>[Math.sin(lon)*Math.sin(lat)*r,-Math.cos(lat)*r] as const
  for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){
    const a=((i/COLS*Math.PI*2+turn)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-Math.PI,b=a+Math.PI*2/COLS,mid=(a+b)/2
    if(Math.cos(mid)<.06)continue
    const p=Math.PI*(j+.04)/ROWS,q=Math.PI*(j+.96)/ROWS,gap=(b-a)*.035
    const [x0,y0]=at(p,a+gap),[x1,y1]=at(p,b-gap),[x2,y2]=at(q,b-gap),[x3,y3]=at(q,a+gap),push=1+open*(.2+((i*7+j*13)%9)/9)
    c.save();c.scale(push,push);c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineTo(x2,y2);c.lineTo(x3,y3);c.closePath()
    const light=Math.cos(mid-.5)*Math.sin((p+q)/2)*.8+.3,glint=Math.max(0,Math.sin(i*2.3+j*4.1+turn*3))**14
    if(art){c.save();c.clip();const l=Math.min(x0,x3),w=Math.max(x1,x2)-l;c.drawImage(art,i*tw,j*th,tw,th,l,y0,w,y2-y0);c.restore()}
    c.fillStyle=`rgba(22,6,40,${Math.max(0,.62-light*.75)})`;c.fill()
    if(glint>.1){c.fillStyle=`rgba(255,246,214,${glint*.85})`;c.fill()}
    c.lineWidth=size*.0085;c.strokeStyle=light>.55?'#ffe08a':'#b67a2c';c.stroke();c.restore()
  }
  const g=c.createRadialGradient(-r*.35,-r*.45,r*.05,0,0,r);g.addColorStop(0,'rgba(255,255,255,.36)');g.addColorStop(.35,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(20,3,36,.5)')
  if(!open){c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,6.3);c.fill()}c.restore()
}
