export const activities=['Bring out the sunshine','Find the party guests','Ring toss: win the teddy','Whack the piñata','Claw machine','Cake party','Balloon darts','Target fun','Spin & win','Pick a prize','Ferris wheel ride','The magic show','Open your gift','Memory jigsaw','Photo booth','Hot-air balloon ride','Pop the confetti','Look at the sky','Picnic for two','Bonfire by the sea','Make up at the bench','Road trip','The last surprise']
// South is where you arrive, the cake is the middle, the carnival is a ring of stalls to the north.
export const carnival=[0,-13.2,7.1] as const
const stall=(degrees:number,r=5.75):[number,number,number]=>{const a=degrees*Math.PI/180;return [Math.sin(a)*r,carnival[1]-Math.cos(a)*r,-a]}
// x, z and the way each stop faces
const places:[number,number,number][]=[
  [0,8.7,0],[8.3,14.6,-.5],stall(141),stall(219),stall(251),[0,0,0],stall(73),stall(107),stall(41),stall(284),stall(0,8.4),stall(320,6.1),
  [-12.3,1.6,1.35],[-15.6,8.4,.9],[11.4,-5.6,-1.05],[15.4,4.6,-.75],[10.2,3.8,-.4],[19.2,-1.6,1.35],[-9.6,-4.7,.75],[18.2,12.4,.98],[5.6,16.2,-.35],[-16.4,-4.6,1.1],[0,8.7,0]]
export const reach=23.4
export const guests:[number,number][]=[[8.3,14.6],[-8.4,13.4],[-14.4,-9.2]]
export function locationFor(i:number):[number,number]{return [places[i][0],places[i][1]]}
export function facing(i:number){return places[i][2]}
// A point beside a stop, in the stop's own left/right and front/back.
export function spot(i:number,x=0,y=0,z=0,from:[number,number]=locationFor(i)):[number,number,number]{const s=Math.sin(places[i][2]),c=Math.cos(places[i][2]);return [from[0]+x*c+z*s,y,from[1]-x*s+z*c]}
// The party comes first, then the carnival, then the slow walk round the island.
const order=[1,0,2,3,4,6,7,8,9,10,11,5,12,13,14,15,16,17,18,19,20,21,22]
export function nextStop(done:number[],road:boolean){
  return order.find(i=>(road||i!==21)&&!done.includes(i))??-1
}
