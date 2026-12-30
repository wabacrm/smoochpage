export const phases=[
  {label:'Come sit with me',count:1,loss:0},
  {label:'Light up the sky',count:1,loss:8},
  {label:'Kaan pakdo!',count:5,loss:15},
  {label:'Pop the hearts',count:4,loss:12},
  {label:'Show me your moves',count:4,loss:16},
  {label:'What should I bring?',count:1,loss:7},
  {label:'Chai aur gulab jamun',count:1,loss:10},
  {label:'Pull those cheeks!',count:3,loss:9},
  {label:'THAPAAK!',count:3,loss:18},
  {label:'Catch a promise',count:3,loss:5},
  {label:'Pakka, still angry?',count:2,loss:0}
]
export function anger(step:number,n:number){
  const p=phases[step]
  return Math.max(0,100-phases.slice(0,step).reduce((sum,v)=>sum+v.loss,0)-(p?Math.min(p.loss,n*Math.ceil(p.loss/p.count)):0))
}
