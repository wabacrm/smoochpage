import type {Design,Film} from './engine'
import {best,latin,love} from './words'
import {SANS,SERIF,clamp,free,mix,noise,pen,portrait,rgb,seg,sheet,soft,span,typeset,type Box,type Pen,type RGB} from './type'
import {mosaic} from './mosaic'

export type Stage={canvas:HTMLCanvasElement,c:Pen,W:number,H:number,u:number}
/** Large pages keep words crisp while the camera is close, within the 16-megapixel limit phones set on a canvas. */
export const sharp=(W:number,H:number,want:number)=>Math.min(want,Math.sqrt(8.4e6/(W*H)))
export function caption({c,W,H,u}:Stage,text:string,alpha:number,y=.085,color='#fff4dc'){
  if(alpha<=0||!text)return
  c.save();c.globalAlpha=alpha;c.textAlign='center';c.textBaseline='middle';let size=u*50;c.font=`italic ${size}px ${SERIF}`
  const wide=c.measureText(text).width;if(wide>W*.86){size*=W*.86/wide;c.font=`italic ${size}px ${SERIF}`}
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#000000b0');g.addColorStop(.55,'#00000066');g.addColorStop(1,'#00000000');c.save();c.translate(W/2,H*y);c.scale(Math.min(W*.6,wide*.75),u*105);c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
  c.shadowColor='#000';c.shadowBlur=u*22;c.fillStyle=color;c.fillText(text,W/2,H*y);c.fillText(text,W/2,H*y);c.restore()
}
export function sign({c,W,H,u}:Stage,line:string,small:string,alpha:number,bg:RGB){
  c.save();c.textAlign='center';c.textBaseline='alphabetic'
  if(alpha>0){
    c.globalAlpha=alpha;const g=c.createLinearGradient(0,H-u*330,0,H);g.addColorStop(0,rgb(bg,0));g.addColorStop(.62,rgb(bg,.93));g.addColorStop(1,rgb(bg));c.fillStyle=g;c.fillRect(0,H-u*330,W,u*330)
    c.fillStyle='#fff4dc';c.font=`italic ${u*56}px ${SERIF}`;c.fillText(line,W/2,H-u*118,W*.88);c.font=`600 ${u*27}px ${SANS}`;c.globalAlpha=alpha*.75;c.fillText(small,W/2,H-u*70,W*.88)
  }
  c.globalAlpha=.62;c.font=`700 ${u*20}px ${SANS}`;c.fillStyle='#fff';c.shadowColor='#000';c.shadowBlur=u*8;c.fillText('smoochpage.store',W/2,H-u*24);c.restore()
}
/** The first words of every film are typed by hand, with a glowing cursor. */
function typed({c,W,H,u}:Stage,text:string,t:number,a:number,b:number,tint:RGB,y=.46){
  const alpha=1-seg(t,b,b+.035);if(alpha<=0)return
  const n=Math.floor(clamp((t-a)/(b-a-.025))*text.length),s=text.slice(0,n)
  c.save();c.globalAlpha=alpha;c.font=`italic ${u*84}px ${SERIF}`;c.textBaseline='middle';c.textAlign='left';const full=c.measureText(text).width,x=(W-full)/2
  c.shadowColor=rgb(tint);c.shadowBlur=u*26;c.fillStyle='#fff8ea';c.fillText(s,x,H*y)
  if(n<text.length||Math.floor(t*90)%2)c.fillRect(x+c.measureText(s).width+u*7,H*y-u*42,u*5,u*82)
  c.restore()
}
/** Draws a page larger than the stage, zoomed around a point. */
function zoomed({c,W,H}:Stage,art:HTMLCanvasElement,z:number,fx:number,fy:number){
  const sw=art.width/z,sh=art.height/z,sx=clamp(fx*art.width-sw/2,0,art.width-sw),sy=clamp(fy*art.height-sh/2,0,art.height-sh)
  c.imageSmoothingQuality='high';c.drawImage(art,sx,sy,sw,sh,0,0,W,H)
}
function glint({c,W,H}:Stage,art:HTMLCanvasElement,k:number){
  if(k<=0||k>=1)return
  const x=mix(-.4,1.4,k)*W;c.save();c.beginPath();c.moveTo(x-W*.09,0);c.lineTo(x+W*.09,0);c.lineTo(x-W*.09,H);c.lineTo(x-W*.27,H);c.closePath();c.clip();c.globalCompositeOperation='lighter';c.globalAlpha=.42;c.drawImage(art,0,0,W,H);c.restore()
}
/** A few dozen phrases drawn once, then reused as sprites. */
function sprites(phrases:string[],size:number,color:string){
  return phrases.map(s=>{const m=pen(sheet(1));m.font=`700 ${size}px ${SANS}`;const o=sheet(m.measureText(s).width+size*.4,size*1.5),c=pen(o);c.font=m.font;c.fillStyle=color;c.textBaseline='middle';c.fillText(s,size*.2,size*.75);return o})
}
function photoBox(W:number,H:number):Box{
  if(W>H)return {x:(W-H*1.04)/2,y:0,w:H*1.04,h:H}
  const h=Math.min(H,W*1.3);return {x:0,y:(H-h)*.45,w:W,h}
}
const themes={2:{bg:[17,11,6] as RGB,tint:[255,196,104] as RGB},3:{bg:[23,13,10] as RGB,tint:[255,222,192] as RGB},5:{bg:[4,8,20] as RGB,tint:[176,204,255] as RGB}}

/** I Love You, My Bestie and Love Video share one drawing method and three different openings. */
function face(d:Design,s:Stage):Film{
  const {c,W,H,u}=s,{bg,tint}=themes[d.mode as 2|3|5],phrases=d.mode===3?best:love,video=d.mode===5,first=d.mode===3?'my bestie':'I love you'
  const k=video?1:sharp(W,H,2),b=photoBox(W,H),row=Math.min(W,H)/d.rows*k
  const p=portrait(d.shots[0].src,d.shots[0].cut,W*k,H*k,row,phrases,{tint,style:d.style,floor:.055,moving:video,feather:W>H?soft(.16,.03):H>W*1.2?soft(.05,.1):soft(.04),box:{x:b.x*k,y:b.y*k,w:b.w*k,h:b.h*k}})
  const bits=sprites(phrases.slice(0,48),u*40,rgb(tint)),fx=(b.x+b.w*.5)/W,fy=(b.y+b.h*.42)/H
  const lines=d.mode===3?['one friend','sixty ways to say it','until it became you']:video?['every blink','every little smile','all of it says it']:['in every language','thousands of times','until they became you']
  let seen=-1,at=0
  return {dispose:()=>free(p.art,p.photo,...bits),draw(t,reveal=0){
    const show=seg(t,.33,.43),real=Math.max(reveal,span(t,.78,.89,.03))
    // Reading a video frame is the slow part: 24 a second looks continuous and leaves time to record.
    if(video&&show&&real<1){const v=d.shots[0].src as HTMLVideoElement,now=performance.now();if(v.currentTime!==seen&&(now-at>38||v.paused)){seen=v.currentTime;at=now;p.refresh()}}
    c.globalAlpha=1;c.fillStyle=rgb(bg);c.fillRect(0,0,W,H)
    typed(s,first,t,.012,.1,tint)
    const crowd=span(t,.09,.43,.05)
    if(crowd>0){
      if(d.mode===3)for(let r=0,rows=Math.ceil(H/(u*74));r<rows;r++){ // rows of type sliding past each other
        const on=seg(t,.09+noise(r)*.12,.16+noise(r)*.12);if(!on)continue
        c.globalAlpha=on*crowd*(.22+noise(r+9)*.5);let x=-noise(r+4)*u*600+(r%2?1:-1)*t*u*1100;x=((x%(u*900))-u*900)
        for(let i=r*5;x<W;i++){const o=bits[i%48];if(x+o.width>0)c.drawImage(o,x,r*u*74);x+=o.width+u*22}
      }else for(let i=0;i<190;i++){
        const start=.09+Math.pow(noise(i+1),.6)*.24,life=t-start;if(life<0)continue
        const depth=.35+noise(i+50)*1.05,o=bits[i%48],w=o.width*depth,h=o.height*depth,x=noise(i+100)*W*1.1-W*.05
        const y=video?((noise(i+150)*H+life*H*(1.4+depth*2.2))%(H*1.15))-H*.08:noise(i+150)*H-life*u*160*depth
        c.globalAlpha=Math.min(1,life*22)*crowd*(.16+depth*.5);c.drawImage(o,x-w/2,y,w,h)
      }
    }
    if(show&&real<1){
      const q=seg(t,.33,.66),z=Math.exp((1-q)*Math.log(video?2.3:4.6))*(1+.02*seg(t,.66,.95))
      c.globalAlpha=show;zoomed(s,p.art,z,mix(fx+(d.mode===3?.16*(1-q):0),.5,q),mix(fy,.5,q));c.globalAlpha=1
      if(!video&&q===1)glint(s,p.art,(t-.665)/.09)
    }
    if(real){p.develop();c.globalAlpha=real;c.fillStyle=rgb(bg);c.fillRect(0,0,W,H);c.drawImage(p.photo,0,0,W,H);c.globalAlpha=1}
    const y=H>W*1.2?.09:.075
    caption(s,lines[0],span(t,.14,.235),y);caption(s,lines[1],span(t,.24,.33),y);caption(s,lines[2],span(t,.56,.77,.03)*(1-reveal),y)
    sign(s,d.mode===3?`${d.to}, my favourite human`:`I love you, ${d.to}`,`from ${d.from}`,seg(t,.905,.94)*(1-reveal),bg)
  }}
}

/** One person in the night, the other's eyes in the sky, each written in the other's name. */
function eyes(d:Design,s:Stage):Film{
  const {c,W,H,u}=s,wide=W>H,k=sharp(W,H,1.7),row=Math.min(W,H)/d.rows*k
  const eb:Box=wide?{x:W*.2,y:H*.04,w:W*.6,h:H*.44}:H>W*1.2?{x:W*.02,y:H*.1,w:W*.96,h:W*.5}:{x:W*.12,y:H*.045,w:W*.76,h:H*.38}
  const ps=wide?H*.62:H>W*1.2?W*.98:H*.62,pb:Box={x:(W-ps)/2,y:H-ps,w:ps,h:ps}
  const front=d.shots[0],sky=d.shots[1]??d.shots[0]
  const me=portrait(front.src,front.cut,pb.w*k,pb.h*k,row,[d.to,'♡'],{tint:[214,206,255],style:d.style,feather:(a,b)=>(1-seg(Math.hypot((a-.5)*2,Math.min(0,b-.62)*1.55),.6,.99))*seg(1-b,0,.03)})
  const you=portrait(sky.src,sky.cut,eb.w*k,eb.h*k,row,[d.from,'♡'],{tint:[166,214,255],style:d.style,feather:(a,b)=>1-seg(Math.hypot((a-.5)*2,(b-.5)*2.1),.55,1)})
  const night=sheet(W,H),n=pen(night),g=n.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0b1033');g.addColorStop(.5,'#171a4d');g.addColorStop(1,'#080a22');n.fillStyle=g;n.fillRect(0,0,W,H)
  for(let i=0;i<5;i++){const x=noise(i+3)*W,y=noise(i+7)*H*.7,r=W*(.25+noise(i)*.3),m=n.createRadialGradient(x,y,0,x,y,r);m.addColorStop(0,i%2?'#5a3f9a2e':'#2f62b52e');m.addColorStop(1,'#0000');n.fillStyle=m;n.fillRect(0,0,W,H)}
  const hero=u*62
  return {dispose:()=>free(me.art,me.photo,you.art,you.photo,night),draw(t,reveal=0){
    c.globalAlpha=1;c.drawImage(night,0,0)
    c.fillStyle='#fff'
    for(let i=0;i<170;i++){const y=noise(i+400)*H*.86,on=seg(t,noise(i)*.14,noise(i)*.14+.05);c.globalAlpha=on*(.25+.6*Math.abs(Math.sin(t*(30+noise(i+9)*60)+i)))*(1-y/H*.6);const r=u*(1+noise(i+20)*2.6);c.beginPath();c.arc(noise(i+300)*W,y,r,0,7);c.fill()}
    for(const at of [.27,.655]){const q=(t-at)/.035;if(q>0&&q<1){const x=W*(.1+q*.75),y=H*(.06+q*.16);const l=c.createLinearGradient(x-u*210,y-u*85,x,y);l.addColorStop(0,'#fff0');l.addColorStop(1,'#fff');c.globalAlpha=Math.sin(q*Math.PI);c.strokeStyle=l;c.lineWidth=u*4;c.beginPath();c.moveTo(x-u*210,y-u*85);c.lineTo(x,y);c.stroke()}}
    // both names drift in and break into the person below
    const names=span(t,.05,.3,.05)
    if(names){c.font=`600 ${hero}px ${SANS}`;c.textAlign='center';c.fillStyle='#e8e6ff';for(let i=0;i<36;i++){const q=clamp((t-.05-noise(i)*.1)/.17);if(q<=0)continue;c.globalAlpha=names*Math.sin(q*Math.PI)*.75;c.font=`600 ${hero*(.35+noise(i+5)*.6)}px ${SANS}`;c.fillText(d.to,mix(noise(i+60)*W,W/2+(noise(i+30)-.5)*ps*.6,q),mix(noise(i+90)*H*.8,H-ps*.5+(noise(i+33)-.5)*ps*.6,q*q))}}
    const rise=seg(t,.14,.34);if(rise){c.save();c.beginPath();c.rect(0,H-ps*rise*1.05,W,ps*1.1);c.clip();c.globalAlpha=rise;const g=c.createRadialGradient(W/2,H-ps*.45,0,W/2,H-ps*.45,ps*.6);g.addColorStop(0,'#070920d8');g.addColorStop(1,'#07092000');c.fillStyle=g;c.fillRect(0,H-ps,W,ps);c.drawImage(me.art,pb.x,pb.y,pb.w,pb.h);c.restore()}
    const blink=1-.93*Math.max(Math.sin(clamp((t-.6)/.028)*Math.PI),Math.sin(clamp((t-.705)/.024)*Math.PI)),open=seg(t,.38,.56)*blink
    if(open>.01){
      const cx=eb.x+eb.w/2,cy=eb.y+eb.h/2+Math.sin(t*40)*u*3,halo=c.createRadialGradient(cx,cy,0,cx,cy,eb.w*.55);halo.addColorStop(0,'#6fa8ff30');halo.addColorStop(1,'#6fa8ff00');c.globalAlpha=open;c.fillStyle=halo;c.fillRect(0,0,W,H)
      c.save();c.beginPath();c.ellipse(cx,cy,eb.w*.56,eb.h*.54*open,0,0,7);c.clip();c.globalAlpha=Math.min(1,open*1.6);c.drawImage(you.art,eb.x,cy-eb.h/2,eb.w,eb.h);c.restore()
    }
    const real=Math.max(reveal,span(t,.79,.89,.03));if(real){c.globalAlpha=real;c.drawImage(night,0,0);c.drawImage(you.photo,eb.x,eb.y,eb.w,eb.h);c.drawImage(me.photo,pb.x,pb.y,pb.w,pb.h)}
    c.globalAlpha=1;const tall=H>W*1.2,y=tall?.06:.05
    caption(s,'on the nights you’re far away',span(t,.16,.33,.03),y,'#e3e9ff');caption(s,'I look up',span(t,.355,.47,.03),y,'#e3e9ff');caption(s,'your eyes, always over me',span(t,.62,.78,.03)*(1-reveal),tall?.405:.53,'#e3e9ff')
    sign(s,`${d.to} ♡ ${d.from}`,'same sky, always',seg(t,.905,.94)*(1-reveal),[8,10,34])
  }}
}

/** Petal seen from the flower's heart (bottom middle) outwards, lettered along its own curve. */
function petal(S:number,hue:number,light:number,seed:number){
  const o=sheet(S),c=pen(o),x=S/2,shape=new Path2D(),n=.03+noise(seed)*.04
  shape.moveTo(x,S*.985);shape.bezierCurveTo(-S*.13,S*.74,-S*.04,S*(.06+n),x*.62,S*.06);shape.bezierCurveTo(x*.86,S*.045,x*.9,S*(.06+n),x,S*(.07+n));shape.bezierCurveTo(x*1.1,S*(.06+n),x*1.16,S*.05,x*1.4,S*.07);shape.bezierCurveTo(S*1.04,S*(.08+n),S*1.12,S*.75,x,S*.985)
  c.save();c.shadowColor='#12000a';c.shadowBlur=S*.035;const g=c.createRadialGradient(x,S,S*.05,x,S,S);g.addColorStop(0,`hsl(${hue} 85% ${light*.12}%)`);g.addColorStop(.7,`hsl(${hue} 78% ${light*.3}%)`);g.addColorStop(1,`hsl(${hue} 80% ${light*.44}%)`);c.fillStyle=g;c.fill(shape);c.restore()
  // Letters go on their own sheet and are trimmed once: clipping each one separately took seconds.
  const words=sheet(S),wc=pen(words,true),step=S*.031,widths=new Map<string,number>();wc.textAlign='center';wc.textBaseline='middle';wc.font=`800 ${step*1.02}px ${SANS}`;let w=seed*3
  for(let r=S*.09;r<S*1.02;r+=step*.92){
    const v=r/S,half=1.25-v*.42;let a=-half+noise(w)*.04,shade=-1
    while(a<half)for(const ch of latin[w++%latin.length]+'  '){
      let wide=widths.get(ch);if(wide===undefined){wide=wc.measureText(ch).width;widths.set(ch,wide)}
      const adv=wide/r,m=a+adv/2,curl=Math.round((1-Math.abs(a)/half)*6)/6
      if(ch!==' '){
        if(curl!==shade){shade=curl;const l=light*(.42+.75*Math.pow(v,1.5))*(.72+.4*curl);wc.fillStyle=`hsl(${hue+curl*7} ${88-v*12}% ${Math.min(90,l)}%)`}
        const sin=Math.sin(m),cos=Math.cos(m);wc.setTransform(cos,sin,-sin,cos,x+sin*r,S-cos*r);wc.fillText(ch,0,0)
      }
      a+=adv;if(a>half)break
    }
  }
  wc.setTransform(1,0,0,1,0,0);wc.globalCompositeOperation='destination-in';wc.fill(shape);c.drawImage(words,0,0);free(words)
  c.strokeStyle=`hsla(${hue+6} 100% ${Math.min(92,light*1.35)}% / .55)`;c.lineWidth=S*.006;c.save();c.clip(shape);c.stroke(shape);c.restore()
  return o
}
function leaf(S:number){
  const o=sheet(S,S*.5),c=pen(o),h=S*.5,p=new Path2D();p.moveTo(0,h*.5);p.bezierCurveTo(S*.25,-h*.15,S*.7,-h*.05,S,h*.55);p.bezierCurveTo(S*.65,h*1.1,S*.25,h*1.05,0,h*.5)
  c.fillStyle='#07251a';c.fill(p);c.save();c.clip(p);const type=typeset(S,h,S*.034,latin);const g=c.createLinearGradient(0,0,S,h);g.addColorStop(0,'#2f7d52');g.addColorStop(.6,'#7fce8c');g.addColorStop(1,'#d2f0a8');const m=sheet(S,h),mc=pen(m);mc.drawImage(type,0,0);mc.globalCompositeOperation='source-in';mc.fillStyle=g;mc.fillRect(0,0,S,h);c.drawImage(m,0,0);c.strokeStyle='#cbeeb0aa';c.lineWidth=S*.006;c.beginPath();c.moveTo(0,h*.5);c.quadraticCurveTo(S*.5,h*.42,S,h*.55);c.stroke();c.restore();return o
}
const heart=(c:Pen,r:number)=>{c.beginPath();c.moveTo(0,r*.95);c.bezierCurveTo(-r*1.5,r*.05,-r*.95,-r*1.05,0,-r*.42);c.bezierCurveTo(r*.95,-r*1.05,r*1.5,r*.05,0,r*.95);c.closePath()}
function rose(d:Design,s:Stage):Film{
  const {c,W,H,u}=s,bg:RGB=[15,4,12],tall=H>W*1.2,R=tall?W*.47:H*(W>H?.44:.42),cx=W/2,cy=tall?H*.4:H*.47,S=Math.round(Math.min(620,R*1.15))
  const petals=[0,1,2,3,4,5].map(i=>petal(S,[344,341,346,338,348,343][i],[47,52,57,62,68,74][i],i+1)),green=leaf(Math.round(R*.95))
  const pics=d.shots.map(p=>portrait(p.src,p.cut,Math.round(R*.8),Math.round(R*.8),R*.8/54,latin,{tint:[255,172,196],style:'Words',feather:()=>1}))
  const N=pics.length,layers=[{n:9,r:1},{n:8,r:.86},{n:7,r:.72},{n:6,r:.58},{n:5,r:.45},{n:4,r:.33}],from=.36,each=Math.min(.13,.48/N),done=from+each*N
  const seat=(i:number)=>{if(i===0)return {x:0,y:0,s:R*(N>1?.27:.34)};const m=N-1,a=-Math.PI/2+(i-1)/m*Math.PI*2+.26;return {x:Math.cos(a)*R*.66,y:Math.sin(a)*R*.6,s:R*Math.min(.2,.98/m)}}
  function medal(i:number,x:number,y:number,r:number,words:number,alpha:number){
    c.save();c.translate(x,y);c.globalAlpha=alpha;heart(c,r*1.06);c.shadowColor='#1c0010';c.shadowBlur=r*.25;c.fillStyle='#ffd0dc';c.fill();c.shadowBlur=0;heart(c,r);c.fillStyle='#2a0714';c.fill();c.clip()
    const b=r*2.36,p=pics[i];if(words<1){c.globalAlpha=alpha;c.drawImage(p.photo,-b/2,-b/2,b,b);if(words>0){c.globalAlpha=alpha*words;c.fillRect(-b,-b,b*2,b*2)}}if(words>0){c.globalAlpha=alpha*words;c.drawImage(p.art,-b/2,-b/2,b,b)}c.restore()
  }
  return {dispose:()=>free(green,...petals,...pics.flatMap(p=>[p.art,p.photo])),draw(t,reveal=0){
    c.globalAlpha=1;c.fillStyle=rgb(bg);c.fillRect(0,0,W,H);const glow=c.createRadialGradient(cx,cy,0,cx,cy,R*1.7);glow.addColorStop(0,`rgba(150,20,70,${.42*seg(t,.05,.4)})`);glow.addColorStop(1,'rgba(150,20,70,0)');c.fillStyle=glow;c.fillRect(0,0,W,H)
    // drifting loose words behind the flower
    c.fillStyle='#ff9db8';c.textAlign='center';for(let i=0;i<34;i++){c.globalAlpha=(.1+.2*noise(i))*seg(t,.02+noise(i)*.2,.1+noise(i)*.2);c.font=`700 ${u*(13+noise(i+8)*17)}px ${SANS}`;c.fillText(latin[i%latin.length],noise(i+70)*W,((noise(i+90)-t*(.25+noise(i)*.35))%1+1)%1*H)}
    c.globalAlpha=1;typed(s,'a rose, for you',t,.005,.07,[255,140,170],tall?.72:.86)
    const grow=seg(t,.03,.17),bottom=H*1.02
    if(grow){ // stem made of letters, then leaves
      const y1=mix(bottom,cy+R*.3,grow),line=(q:number)=>[cx+Math.sin(q*2.6)*R*.09,mix(bottom,cy,q)] as const
      c.font=`800 ${u*21}px ${SANS}`;for(let b=-2;b<=2;b++)for(let y=bottom,i=0;y>y1;y-=u*15,i++){const q=(bottom-y)/(bottom-cy),[x]=line(q);c.fillStyle=['#3c8d5b','#7fd08d','#b9ecab','#65b878','#2f7449'][b+2];c.fillText('I love you '[(i+b+20)%11],x+b*u*8.5,y)}
      for(const [q,side,at] of [[tall?.42:.3,1,.1],[tall?.58:.46,-1,.13]] as const){const o=seg(t,at,at+.1);if(!o)continue;const [x,y]=line(q);c.save();c.translate(x,y);c.scale(side,1);c.rotate(-.42-(1-o)*.7);c.scale(o,o);c.drawImage(green,0,-green.height/2);c.restore()}
    }
    const sway=Math.sin(t*26)*.012;c.save();c.translate(cx,cy);c.rotate(sway);c.scale(1,.95)
    layers.forEach((l,k)=>{const o=seg(t,.1+k*.03,.26+k*.035),bud=seg(t,.07,.13);if(!bud)return
      for(let i=0;i<l.n;i++){const a=i/l.n*Math.PI*2+k*2.4+(1-o)*(k%2?.9:-.9),len=R*mix(.36,l.r,o)*(1+Math.sin(t*34+i+k)*.006),w=len*mix(.62,1.04+.04*(i%2),o)
        c.save();c.rotate(a);c.globalAlpha=bud;c.drawImage(petals[k],-w/2,-len*1.0,w,len*1.02);c.restore()}
    })
    // furled heart of the flower
    for(let i=0;i<9;i++){const a=i*2.4+t*1.2,r=R*(.2-i*.018)*seg(t,.12,.3);if(r<=0)continue;c.save();c.rotate(a);c.drawImage(petals[5],-r*.62,-r*1.05,r*1.24,r*1.3);c.restore()}
    c.restore();c.globalAlpha=1
    let now=-1
    for(let i=0;i<N;i++){
      const t0=from+i*each,q=(t-t0)/each;if(q<=0)continue
      const p=seat(i),settle=seg(q,.68,1);if(settle<1){now=i;continue}
      medal(i,cx+p.x,cy+p.y,p.s,0,1)
    }
    if(now>=0){const q=(t-from-now*each)/each,p=seat(now),pop=seg(q,0,.26),settle=seg(q,.68,1);c.globalAlpha=.45*pop*(1-settle);c.fillStyle=rgb(bg);c.fillRect(0,0,W,H);medal(now,cx+p.x*settle,cy+p.y*settle,mix(R*.12+R*.56*pop,p.s,settle),(1-seg(q,.24,.46))*(1-reveal),Math.min(1,pop*1.5))}
    c.globalAlpha=1;for(let i=0;i<13;i++){const q=((t*1.4+noise(i))%1),a=seg(t,.24,.34)*Math.sin(q*Math.PI)*.8;if(a<=0)continue;c.save();c.globalAlpha=a;c.translate(noise(i+5)*W+Math.sin(q*7+i)*u*40,q*H);c.rotate(q*6+i);const r=u*(26+noise(i)*26);c.drawImage(petals[i%5],-r/2,-r/2,r,r);c.restore()}
    const y=tall?.075:.065;caption(s,'it opens slowly',span(t,.16,.3,.03),y,'#ffe3ea');caption(s,N>1?'every picture of you':'and there you are',span(t,from-.01,Math.max(from+.1,done-.02),.03),y,'#ffe3ea')
    sign(s,`For ${d.to}, always`,`with love, ${d.from}`,seg(t,Math.min(.89,done+.02),Math.min(.93,done+.07)),bg)
  }}
}
export function createFilm(canvas:HTMLCanvasElement,d:Design):Film{
  const c=pen(canvas),W=canvas.width,H=canvas.height,s:Stage={canvas,c,W,H,u:Math.min(W,H)/1080}
  return d.mode===0?rose(d,s):d.mode===1?eyes(d,s):d.mode===4?mosaic(d,s):face(d,s)
}
