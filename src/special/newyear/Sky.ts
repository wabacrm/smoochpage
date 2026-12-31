// Fireworks, balloons and confetti on one canvas. Everything that moves in the sky lives here.
type Spark={x:number,y:number,vx:number,vy:number,life:number,age:number,size:number,hue:string,drag:number,fall:number,trail?:boolean,tx?:number,ty?:number,born?:number}
type Float={x:number,y:number,vy:number,size:number,sway:number,phase:number,kind:number,spin:number}
type Paper={x:number,y:number,vx:number,vy:number,r:number,vr:number,hue:string,w:number,age:number}
const palette=[['#ffe27a','#ffb938','#fff6cf'],['#ff5f9e','#ff2f6d','#ffc1d8'],['#8c7bff','#c3a4ff','#f0e6ff'],['#48e0c8','#8ff5e0','#e2fffa'],['#ff8a4c','#ffd08a','#fff1d6']]
export const party=['#ffb52e','#ff3f78','#6a4bff','#18b89a','#ffffff']
export class Sky{
  private c:CanvasRenderingContext2D;private sparks:Spark[]=[];private floats:Float[]=[];private paper:Paper[]=[]
  private frame=0;private last=0;private w=1;private h=1;private pics:HTMLImageElement[]=[];private watch:ResizeObserver;private canvas:HTMLCanvasElement;private calm:boolean
  onFrame?:(t:number)=>void
  constructor(canvas:HTMLCanvasElement,calm=false){
    this.canvas=canvas;this.calm=calm;this.c=canvas.getContext('2d')!
    this.watch=new ResizeObserver(()=>this.fit());this.watch.observe(canvas);this.fit()
  }
  private fit(){const k=Math.min(2,devicePixelRatio||1);this.w=this.canvas.clientWidth||1;this.h=this.canvas.clientHeight||1;this.canvas.width=this.w*k;this.canvas.height=this.h*k;this.c.setTransform(k,0,0,k,0,0)}
  private wake(){if(!this.frame){this.last=performance.now();this.frame=requestAnimationFrame(this.tick)}}
  close(){cancelAnimationFrame(this.frame);this.frame=0;this.watch.disconnect();this.sparks=[];this.floats=[];this.paper=[]}
  get size(){return [this.w,this.h] as const}
  /** x and y run from 0 to 1. */
  burst(x:number,y:number,kind=Math.floor(Math.random()*4),scale=1,hue=Math.floor(Math.random()*palette.length)){
    if(this.sparks.length>2600)return
    const set=palette[hue%palette.length],n=this.calm?26:kind===1?92:kind===2?70:84,R=Math.min(this.w,this.h*.8)*.46*scale
    for(let i=0;i<n;i++){
      const a=i/n*Math.PI*2+(kind===2?0:Math.random()*.08);let vx=Math.cos(a),vy=Math.sin(a),s=1
      if(kind===1){vx=16*Math.sin(a)**3/17;vy=-(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/17}
      else if(kind===2)s=i%2?.55:1
      else s=.35+Math.random()*.75
      this.sparks.push({x:x*this.w,y:y*this.h,vx:vx*R*3.1*s,vy:vy*R*3.1*s,life:1.1+Math.random()*(kind===3?1.5:.7),age:0,size:kind===1?2.6:1.5+Math.random()*1.5,hue:set[i%set.length],drag:3.1,fall:kind===3?95:32,trail:kind!==1})
    }
    this.wake()
  }
  /** A small crackle where a finger lands. */
  pop(x:number,y:number,n=14,hue?:number){const set=palette[(hue??Math.floor(Math.random()*palette.length))%palette.length];for(let i=0;i<n;i++){const a=Math.random()*6.3,v=60+Math.random()*230;this.sparks.push({x:x*this.w,y:y*this.h,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.4+Math.random()*.5,age:0,size:1.4+Math.random()*2,hue:set[i%set.length],drag:3,fall:220})}this.wake()}
  confetti(x=.5,y=.4,n=70){if(this.calm)n=16;for(let i=0;i<n;i++){const a=-Math.PI/2+(Math.random()-.5)*2.7,v=230+Math.random()*560;this.paper.push({x:x*this.w,y:y*this.h,vx:Math.cos(a)*v,vy:Math.sin(a)*v,r:Math.random()*6,vr:(Math.random()-.5)*13,hue:party[i%party.length],w:5+Math.random()*6,age:0})}this.wake()}
  /** Hearts, smileys and lanterns that drift up from below. */
  rise(n:number,kinds=[0,1,2]){
    if(!this.pics.length)this.pics=['heart','smiley','lantern'].map(s=>{const i=new Image();i.src='/assets/new-year/'+s+'.webp';return i})
    if(this.calm)n=Math.min(n,4)
    for(let i=0;i<n&&this.floats.length<70;i++){const side=Math.random()<.5?Math.random()*.3:.7+Math.random()*.3;this.floats.push({x:side*this.w,y:this.h*(1.05+Math.random()*.5),vy:-(45+Math.random()*75),size:22+Math.random()*Math.min(46,this.w*.09),sway:8+Math.random()*16,phase:Math.random()*6,kind:kinds[Math.floor(Math.random()*kinds.length)],spin:(Math.random()-.5)*.3})}
    this.wake()
  }
  /** Sparks fly in and hold the shape of a word. Resolves with how many were lit. */
  spell(word:string,y=.38,seconds=9){
    const off=document.createElement('canvas'),W=Math.min(this.w*.9,620);off.width=W;off.height=W*.42;const c=off.getContext('2d',{willReadFrequently:true})!
    let px=W*.36;const font=(s:number)=>`800 ${s}px "Titan One","Bricolage Grotesque",sans-serif`;c.font=font(px);const wide=c.measureText(word).width;if(wide>W*.96)px*=W*.96/wide
    c.font=font(px);c.textAlign='center';c.textBaseline='middle';c.fillText(word,W/2,off.height/2)
    const data=c.getImageData(0,0,off.width,off.height).data,scan=(by:number)=>{const at:[number,number][]=[];for(let j=0;j<off.height;j+=by)for(let i=0;i<off.width;i+=by)if(data[(Math.floor(j)*off.width+Math.floor(i))*4+3]>130)at.push([i,j]);return at}
    // Wide enough apart that the word never needs more sparks than a phone can draw.
    const step=Math.max(3,3*Math.sqrt(scan(3).length/(this.calm?420:1050))),pts=scan(step)
    for(const [i,j] of pts){const a=Math.random()*6.3,r=Math.random()*this.w*.2;this.sparks.push({x:this.w/2+Math.cos(a)*r,y:this.h*y+Math.sin(a)*r,vx:0,vy:0,life:seconds+Math.random(),age:0,size:step*(.42+Math.random()*.2),hue:['#fff3b0','#ffd23f','#ffd23f','#ff8fbd','#fff'][Math.floor(Math.random()*5)],drag:0,fall:0,tx:(this.w-W)/2+i,ty:this.h*y-off.height/2+j,born:Math.random()*.5})}
    this.wake();return pts.length
  }
  private tick=(now:number)=>{
    const dt=Math.min(.034,(now-this.last)/1000);this.last=now;const c=this.c;c.clearRect(0,0,this.w,this.h)
    this.floats=this.floats.filter(f=>{f.y+=f.vy*dt;f.phase+=dt*1.5;const p=this.pics[f.kind];if(p?.complete&&p.naturalWidth){const h=f.size*2,w=h*p.naturalWidth/p.naturalHeight;c.save();c.translate(f.x+Math.sin(f.phase)*f.sway,f.y);c.rotate(Math.sin(f.phase*.8)*f.spin);c.globalAlpha=Math.min(1,Math.max(0,(f.y+f.size)/(this.h*.12)));c.drawImage(p,-w/2,-h/2,w,h);c.restore()}return f.y>-f.size*2})
    c.globalCompositeOperation='lighter'
    this.sparks=this.sparks.filter(s=>{
      s.age+=dt;const left=1-s.age/s.life
      if(left<=0)return false
      if(s.tx!==undefined&&s.ty!==undefined){const go=s.age>s.born!?Math.min(1,dt*5.5):0;s.x+=(s.tx-s.x)*go;s.y+=(s.ty-s.y)*go;c.globalAlpha=Math.min(1,left*6)*(.72+.28*Math.sin(s.age*7+s.born!*60));c.fillStyle=s.hue;c.beginPath();c.arc(s.x,s.y,s.size,0,6.3);c.fill();return true}
      const d=Math.exp(-s.drag*dt);s.vx*=d;s.vy=s.vy*d+s.fall*dt;const ox=s.x,oy=s.y;s.x+=s.vx*dt;s.y+=s.vy*dt
      c.globalAlpha=Math.min(1,left*1.7);c.strokeStyle=c.fillStyle=s.hue
      if(s.trail){c.lineWidth=s.size*.8;c.beginPath();c.moveTo(ox-s.vx*.05,oy-s.vy*.05);c.lineTo(s.x,s.y);c.stroke()}
      c.beginPath();c.arc(s.x,s.y,s.size*(.6+left*.6),0,6.3);c.fill();return true
    })
    c.globalCompositeOperation='source-over';c.globalAlpha=1
    this.paper=this.paper.filter(p=>{p.age+=dt;const d=Math.exp(-1.7*dt);p.vx*=d;p.vy=p.vy*d+520*dt*(p.vy>140?.2:1);p.x+=p.vx*dt;p.y+=p.vy*dt;p.r+=p.vr*dt;c.save();c.translate(p.x,p.y);c.rotate(p.r);c.scale(1,Math.cos(p.age*8+p.r));c.fillStyle=p.hue;c.fillRect(-p.w/2,-p.w/3,p.w,p.w*.66);c.restore();return p.y<this.h+20&&p.age<7})
    this.onFrame?.(now)
    this.frame=this.sparks.length||this.floats.length||this.paper.length?requestAnimationFrame(this.tick):0
  }
}
