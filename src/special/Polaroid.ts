export async function downloadPolaroid(to:string,from:string,photo?:string, title="Thank you, yaar"){
  const canvas=document.createElement('canvas')
  canvas.width=1080
  canvas.height=1350
  const c=canvas.getContext('2d')!
  c.fillStyle='#fff6e6'
  c.fillRect(0,0,1080,1350)
  // Canvas text never triggers a web font download by itself.
  await Promise.all(['700 78px Caveat','500 58px Caveat','500 30px Nunito'].map(f=>document.fonts.load(f).catch(()=>[])))
  c.textAlign='center'
  if(photo){
    const image=new Image()
    image.src=photo
    await image.decode()
    const side=Math.min(image.width,image.height)
    c.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,60,60,960,960)
  }else{
    const sky=c.createLinearGradient(0,60,0,1020)
    sky.addColorStop(0,'#201e4a')
    sky.addColorStop(1,'#b66e88')
    c.fillStyle=sky
    c.fillRect(60,60,960,960)
    c.fillStyle='#ffefbd'
    for(let i=0;i<140;i++){
      c.beginPath()
      c.arc(75+i*83%930,80+i*i*7%910,i%5+1,0,Math.PI*2)
      c.fill()
    }
    c.font='240px serif'
    c.fillText('☾',540,425)
    c.font='bold 94px Caveat, cursive'
    c.fillText(title,540,650,910)
    c.fillText('♡',540,805)
  }
  c.fillStyle='#712342'
  c.font='bold 78px Caveat, cursive'
  c.fillText('For '+to+' ♡',540,1120,940)
  c.font='500 58px Caveat, cursive'
  c.fillText('with love, '+from,540,1200,930)
  c.font='500 30px Nunito, sans-serif'
  c.fillText(new Date().toLocaleDateString('en-IN')+'    ·    smoochpage.store',540,1295)
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!blob)throw Error('No image')
  const link=document.createElement('a')
  link.href=URL.createObjectURL(blob)
  link.download='SmoochPage-Polaroid.png'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
