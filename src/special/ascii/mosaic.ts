import type {Design,Film} from './engine'
import {caption,sharp,sign,type Stage} from './films'
import {clamp,free,mix,noise,pen,place,rgb,seg,sheet,soft,span,type RGB} from './type'

type Tile={px:Uint8ClampedArray,mean:RGB,photo:number,x:number,y:number,s:number}
/** Every square is a real photo, picked because its colour is closest, then nudged to the exact shade it stands in for. */
export function mosaic(d:Design,s:Stage):Film{
  const {c,W,H,u}=s,bg:RGB=[19,13,9],short=Math.min(W,H),cols=Math.round(W/short*d.rows/2),cell=W/cols,rows=Math.ceil(H/cell),k=sharp(W,H,2),q=Math.max(10,Math.round(cell*k))
  const main=d.shots[0],others=d.shots.length>1?d.shots.slice(1):[main]
  const thumbs=others.map(p=>{const o=sheet(168);place(pen(o),p.src,p.cut,{x:0,y:0,w:168,h:168});return o})
  // Several crops of each photo widen the choice of colours, which matters most when only one photo was given.
  const crops:number[][]=others.length<6?[[0,0,1],[0,0,.5],[.5,0,.5],[0,.5,.5],[.5,.5,.5],[.25,.25,.5],[.25,.1,.4],[.3,.45,.4]]:others.length<25?[[0,0,1],[.05,.05,.6],[.35,.3,.6]]:[[0,0,1],[.18,.18,.64]]
  const scratch=sheet(q),sc=pen(scratch,true),tiles:Tile[]=[]
  thumbs.forEach((o,photo)=>crops.forEach(([x,y,z])=>{sc.drawImage(o,x*168,y*168,z*168,z*168,0,0,q,q);const px=sc.getImageData(0,0,q,q).data,mean:RGB=[0,0,0];for(let i=0;i<px.length;i+=4)for(let j=0;j<3;j++)mean[j]+=px[i+j]/(q*q);tiles.push({px,mean,photo,x,y,s:z})}))
  const portraitBox=W>H?{x:(W-H*1.12)/2,y:0,w:H*1.12,h:H}:{x:0,y:(H-Math.min(H,W*1.3))*.45,w:W,h:Math.min(H,W*1.3)}
  const edge=W>H?soft(.14,0):H>W*1.2?soft(0,.09):soft(0)
  const small=sheet(cols*3,rows*3),mc=pen(small,true),f=3/cell;mc.fillStyle=rgb(bg);mc.fillRect(0,0,small.width,small.height);place(mc,main.src,main.cut,{x:portraitBox.x*f,y:portraitBox.y*f,w:portraitBox.w*f,h:portraitBox.h*f})
  const guide=mc.getImageData(0,0,small.width,small.height),want=guide.data,wide=cols*q,image=new ImageData(wide,q),art=sheet(wide,rows*q),ac=pen(art),picked=new Int16Array(cols*rows),used=new Uint16Array(tiles.length)
  // Shade the guide first, then enlarge it smoothly so no square shows hard steps inside it.
  for(let y=0;y<small.height;y++)for(let x=0;x<small.width;x++){const dim=.16+.84*clamp(edge(((x+.5)/f-portraitBox.x)/portraitBox.w,((y+.5)/f-portraitBox.y)/portraitBox.h)),i=(y*small.width+x)*4;for(let j=0;j<3;j++)want[i+j]=mix(bg[j]*2.2,want[i+j],dim)}
  mc.putImageData(guide,0,0)
  const strip=sheet(wide,q),stc=pen(strip,true)
  for(let y=0;y<rows;y++){
    stc.imageSmoothingEnabled=true;stc.drawImage(small,0,-y*q,wide,rows*q);const goal=stc.getImageData(0,0,wide,q).data
    for(let x=0;x<cols;x++){
      const mean=[0,0,0]
      for(let v=0;v<3;v++)for(let h=0;h<3;h++){const i=((y*3+v)*small.width+x*3+h)*4;for(let j=0;j<3;j++)mean[j]+=want[i+j]/9}
      let bestTile=0,score=1e9
      for(let i=0;i<tiles.length;i++){const m=tiles[i].mean,dr=m[0]-mean[0],dg=m[1]-mean[1],db=m[2]-mean[2];let cost=dr*dr*.8+dg*dg*1.4+db*db*.6+used[i]*tiles.length*.9+noise(i*31+x*7+y*13)*260
        for(const [ox,oy] of [[-1,0],[-2,0],[0,-1],[-1,-1],[1,-1],[0,-2]]){const nx=x+ox,ny=y+oy;if(nx>=0&&nx<cols&&ny>=0&&tiles[picked[ny*cols+nx]].photo===tiles[i].photo)cost+=2600}
        if(cost<score){score=cost;bestTile=i}}
      picked[y*cols+x]=bestTile;used[bestTile]++
      const tile=tiles[bestTile],flip=noise(x*17+y*5)>.5,bright=(mean[0]+mean[1]+mean[2])/765,keep=.28+.36*Math.min(1,bright*1.6)
      for(let v=0;v<q;v++)for(let h=0;h<q;h++){const i=(v*q+(flip?q-1-h:h))*4,o=(v*wide+x*q+h)*4,line=h===0||v===0?.8:1
        for(let j=0;j<3;j++)image.data[o+j]=(goal[o+j]*.78+mean[j]*.22+(tile.px[i+j]-tile.mean[j])*keep)*line
        image.data[o+3]=255}
    }
    ac.putImageData(image,0,y*q)
  }
  const photo=sheet(W,H),pc=pen(photo);pc.fillStyle=rgb(bg);pc.fillRect(0,0,W,H);place(pc,main.src,main.cut,portraitBox)
  if(W!==portraitBox.w||H!==portraitBox.h){const m=sheet(64,64),x=pen(m),im=new ImageData(64,64);for(let i=0;i<4096;i++){const px=(i%64+.5)/64*W,py=(Math.floor(i/64)+.5)/64*H;im.data[i*4]=bg[0];im.data[i*4+1]=bg[1];im.data[i*4+2]=bg[2];im.data[i*4+3]=255*(1-clamp(edge((px-portraitBox.x)/portraitBox.w,(py-portraitBox.y)/portraitBox.h)))}x.putImageData(im,0,0);pc.drawImage(m,0,0,W,H);free(m)}
  free(small,scratch,strip)
  const total=rows*cell,fx=(portraitBox.x+portraitBox.w*.5)/W,fy=(portraitBox.y+portraitBox.h*.4)/total
  return {dispose:()=>free(art,photo,...thumbs),draw(t,reveal=0){
    c.globalAlpha=1;c.fillStyle=rgb(bg);c.fillRect(0,0,W,H)
    const show=seg(t,.13,.24),z=Math.exp((1-seg(t,.15,.6))*Math.log(9))*(1+.015*seg(t,.6,.95))
    if(show){
      const vw=W/z,vh=H/z,qk=seg(t,.15,.6),x0=clamp(mix(fx,.5,qk)*W-vw/2,0,W-vw),y0=clamp(mix(fy,H/total/2,qk)*total-vh/2,0,Math.max(0,total-vh)),a=art.width/W
      c.globalAlpha=show;c.imageSmoothingQuality='high';c.drawImage(art,x0*a,y0*a,vw*a,vh*a,0,0,W,H)
      const near=seg(z,1.9,4.2) // up close, the memories show in their own colours and full sharpness
      if(near)for(let y=Math.floor(y0/cell);y<Math.min(rows,(y0+vh)/cell+1);y++)for(let x=Math.floor(x0/cell);x<Math.min(cols,(x0+vw)/cell+1);x++){const v=tiles[picked[y*cols+x]];c.globalAlpha=show*near*(.72+.28*noise(x*3+y*7));const g=z*u*1.2;c.save();c.translate((x*cell-x0+cell/2)*z,(y*cell-y0+cell/2)*z);c.rotate((noise(x+y*31)-.5)*.09*near);c.drawImage(thumbs[v.photo],v.x*168,v.y*168,v.s*168,v.s*168,-cell*z/2+g,-cell*z/2+g,cell*z-g*2,cell*z-g*2);c.restore()}
    }
    const drift=1-seg(t,.14,.23) // first, a few memories floating in the dark
    if(drift)for(let i=0;i<30;i++){const on=seg(t,noise(i)*.07,noise(i)*.07+.03);if(!on)continue;const depth=.45+noise(i+40)*.9,size=short*.17*depth,x=(noise(i+10)*1.2-.1)*W+(t-.1)*W*.9*(noise(i+20)-.5)*depth,y=(noise(i+60)*1.1-.05)*H-(t-.1)*H*.5*depth,m=size*.06
      c.save();c.globalAlpha=on*drift*(.35+depth*.45);c.translate(x,y);c.rotate((noise(i+80)-.5)*.5+t*(noise(i)-.5)*2);c.fillStyle='#f8ecd9';c.fillRect(-size/2-m,-size/2-m,size+m*2,size+m*3.6);c.drawImage(thumbs[i%thumbs.length],-size/2,-size/2,size,size);c.restore()}
    const real=Math.max(reveal,span(t,.78,.89,.03));if(real){c.globalAlpha=real;c.drawImage(photo,0,0)}
    c.globalAlpha=1;const y=H>W*1.2?.09:.075
    caption(s,'every little memory',span(t,.03,.13,.025),y);caption(s,'every ordinary day',span(t,.22,.36,.03),y);caption(s,'it’s always you',span(t,.6,.77,.03)*(1-reveal),y)
    sign(s,`It’s always you, ${d.to}`,`from ${d.from}`,seg(t,.905,.94)*(1-reveal),bg)
  }}
}
