import type { Cue } from '../../utils/sfx'

const colors = ['#ffd379','#ff719e','#fff7ba','#89eeff','#c798ff']
const tau = Math.PI*2
const random = Math.random

export function startSky(canvas:HTMLCanvasElement, overlay:HTMLCanvasElement, play:(cue:Cue)=>void) {
  const ctx = canvas.getContext('2d')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const stars = Array.from({length:155},()=>[random(),random(),random()*tau])
  let w=0, h=0, frame=0, last=0, next=0, visible=false
  let time=0
  const sparks: {x:number,y:number,vx:number,vy:number,age:number,life:number,color:string}[]=[]
  const rockets: {x:number,y:number,start:number,kind:number}[]=[]

  function burst(x:number,y:number,kind:number) {
    const color=colors[Math.floor(random()*colors.length)]
    const size=Math.min(w*.21,94)
    const n=w<600?64:115
    for(let i=0;i<n;i++){
      const a=tau*i/n
      const speed=size*(.55+random()*.85)
      const heart=kind===1
      const vx=heart?size*Math.sin(a)**3:Math.cos(a)*speed
      const vy=heart?-size*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16:Math.sin(a)*speed
      sparks.push({x,y,vx,vy,age:0,life:1+random()*.8,color:i%4?color:'#fff6cf'})
    }
  }

  const show = overlay.getContext('2d')!
  let showFrame=0
  function launch(act:number){
    cancelAnimationFrame(showFrame)
    play('whoosh')
    if(reduced.matches) return
    const width=overlay.clientWidth, height=overlay.clientHeight
    const dpr=Math.min(devicePixelRatio,1.5)
    overlay.width=width*dpr
    overlay.height=height*dpr
    show.setTransform(dpr,0,0,dpr,0,0)
    const start=canvas.closest('section')!.querySelector('.nyh-cracker')!.getBoundingClientRect()
    const x=width/2,y=height*.43
    // Sample the lettering once, then give each spark its own flight path.
    const mask=document.createElement('canvas')
    mask.width=400
    mask.height=150
    const ink=mask.getContext('2d')!
    ink.textAlign='center'
    ink.font='900 148px Georgia'
    ink.fillText('2027',200,120)
    const pixels=ink.getImageData(0,0,400,150).data
    const dots:{dx:number,dy:number,u:number,v:number}[]=[]
    for(let j=0;j<150;j+=4)for(let i=0;i<400;i+=4){
      if(!pixels[(400*j+i)*4+3]) continue
      const a=random()*tau,r=random()*width*.52
      dots.push({dx:i-200,dy:j-75,u:r*Math.cos(a),v:r*Math.sin(a)})
    }
    const roads=Array.from({length:14},(_,i)=>{
      const a=i*tau/14
      return Array.from({length:10},(_,j)=>{
        const angle=a+random()*.16
        return [x+j*65*Math.cos(angle),y+j*65*Math.sin(angle)]
      })
    })
    const begin=performance.now()
    let popped=false
    const duration=act===3?3.7:2.3
    function paint(now:number){
      const t=(now-begin)/1000
      show.clearRect(0,0,width,height)
      if(t>=duration){overlay.width=1;return}
      showFrame=requestAnimationFrame(paint)
      show.save()
      show.globalAlpha=Math.min(1,t*4,(duration-t)*2)
      show.fillStyle=act===3?'#0f0829ed':'#180d30a8'
      show.fillRect(0,0,width,height)
      const age=t-.64
      if(age<0){
        for(let i=24;i>=0;i--){
          const p=Math.max(0,(t-i*.011)/.64)
          const u=start.left+start.width/2
          const v=start.top+start.height/2
          const px=u+(x-u)*p+Math.sin(p*tau)*Math.min(width*.26,180)
          const py=v+(y-v)*p-150*Math.sin(p*Math.PI)
          show.fillStyle=colors[i%3]
          show.beginPath()
          show.arc(px,py,i?4-i*.14:10,0,tau)
          show.fill()
        }
      }else{
        if(!popped){play(act===1?'wax':'burst');play('sparkle');popped=true}
        if(act===1){
          show.strokeStyle='#fff9'
          roads.forEach((road,k)=>{
            show.beginPath()
            show.moveTo(x,y)
            for(const [j,[a,b]] of road.entries()){
              show.lineTo(a,b)
              if(j===1 || j===3){
                const end=roads[(k+1)%roads.length][j]
                show.lineTo((a+end[0])/2+8,(b+end[1])/2-10)
                show.lineTo(...end as [number,number])
                show.moveTo(a,b)
              }
            }
            show.stroke()
          })
        }
        const scale=Math.min(width*.0022,1.65)
        show.save()
        show.translate(x,y)
        if(act===3){
          const p=Math.max(0,1-age/1.3)**3
          for(const [i,d] of dots.entries()){
            show.fillStyle=i%3?'#ffd16a':'#fffde6'
            const size=scale*(3.4+Math.sin(i+t*6))
            show.fillRect(d.dx*scale+p*d.u,d.dy*scale+p*d.v+Math.max(0,age-2.15)**2*(i%190),size,size)
          }
        }
        const radius=Math.min(width*.37,215)*(1-Math.exp(-age*5))
        for(let i=0;i<240;i++){
          const a=i*tau/240
          const heart=act===2 && i%2
          const r=radius*(1+i%13*.13)*(.4+age*.8)
          const u=heart?radius*Math.sin(a)**3:r*Math.cos(a)
          const v=heart?-radius*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/16:r*Math.sin(a)+age*age*85
          show.fillStyle=heart?'#ff94ac':colors[i%5]
          show.save()
          show.translate(u,v)
          show.rotate(a+t*4)
          show.fillRect(-2,-3,4,heart?6:10)
          show.restore()
        }
        show.fillStyle='#fff5cf'
        show.font='italic bold '+Math.min(36,width*.058)+'px Georgia'
        show.textAlign='center'
        show.fillText(['','Oops!','Pyaar hai, yaar.','Happy New Year!'][act],0,act===3?scale*95:0)
        show.restore()
      }
      show.restore()
    }
    showFrame=requestAnimationFrame(paint)
  }

  function draw(ms:number){
    const dt=Math.min(.05,(ms-last)/1000)
    last=ms
    time+=dt
    ctx.clearRect(0,0,w,h)
    ctx.fillStyle='#fff4cc'
    for(const [u,v,a] of stars){
      ctx.globalAlpha=.55+.42*Math.sin(a+(reduced.matches?0:time*1.8))
      ctx.fillRect(u*w,v*h,1+a*.21,1+a*.21)
    }
    ctx.globalAlpha=1
    if(time>=next && !reduced.matches){
      const side=.09+random()*.18
      rockets.push({x:w*(random()<.5?side:1-side),y:h*(.31+random()*.27),start:time,kind:random()<.22?1:0})
      next=time+1.05+random()*.5
    }
    for(let i=rockets.length-1;i>=0;i--){
      const r=rockets[i], t=(time-r.start)/.74
      if(t<0) continue
      if(t>=1){
        burst(r.x,r.y,r.kind)
        rockets.splice(i,1)
        continue
      }
      for(let j=0;j<24;j++){
        const p=Math.max(0,t-j*.009)
        const x=r.x+Math.sin(p*Math.PI)*32
        const y=r.y+(h-110-r.y)*(1-p)**1.6
        ctx.globalAlpha=1-j/24
        ctx.fillRect(x+random()*4,y,2,4)
      }
    }
    ctx.lineCap='round'
    for(let i=sparks.length-1;i>=0;i--){
      const s=sparks[i]
      s.age+=dt
      if(s.age>s.life){sparks.splice(i,1);continue}
      s.vy+=dt*66
      s.vx*=Math.exp(-dt*.85)
      s.x+=s.vx*dt
      s.y+=s.vy*dt
      ctx.globalAlpha=Math.min(1,2*(1-s.age/s.life))*(.72+.28*Math.cos(i+time*18))
      ctx.strokeStyle=s.color
      ctx.lineWidth=1.8
      ctx.beginPath()
      ctx.moveTo(s.x,s.y)
      ctx.lineTo(s.x-s.vx*.085,s.y-s.vy*.085)
      ctx.stroke()
    }
    ctx.globalAlpha=1
    frame=requestAnimationFrame(draw)
  }
  const resize=new ResizeObserver(()=>{
    const ratio=Math.min(devicePixelRatio,1.5)
    w=canvas.clientWidth
    h=canvas.clientHeight
    canvas.width=w*ratio
    canvas.height=h*ratio
    ctx.setTransform(ratio,0,0,ratio,0,0)
    if(!next && !reduced.matches) burst(w*.2,h*.44,0)
  })
  resize.observe(canvas)
  const observer=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    cancelAnimationFrame(frame)
    if(visible) frame=requestAnimationFrame(draw)
  })
  observer.observe(canvas)
  return {launch,stop(){
    cancelAnimationFrame(showFrame)
    cancelAnimationFrame(frame)
    observer.disconnect()
    resize.disconnect()
  }}
}
