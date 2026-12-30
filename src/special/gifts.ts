export type Kind = 'sorry'|'bday'
export const colors=['#41263a','#9b5032','#f4c471','#a32e55','#fb7870','#5377b6','#3a9176','#f6d2de','#fdf4df','#8058aa','#212339']
export const skins=['#ffddba','#eeb28d','#cf865e','#ae6448','#8e4f37','#673628','#512f29']
export const outfits=['Lover / Partner','Best Friend','Someone Special','Family','Someone Else']
export function newGift(kind:Kind){
  const birthday=kind==='bday'
  return {
    kind,to:'Chiku',from:'Mish',relation:outfits[0],pair:0,classic:false,
    looks:birthday?[[0,3,5,0,7,0],[10,10,10,2,0,0]]:[[1,3,0,1,5,0],[0,5,10,1,0,0]],
    letter:birthday?'Happy birthday, meri jaan! I tried to fit all my favourite things about you on one island. Turns out I need a whole archipelago. Here’s to another year of laughing at our own jokes.':'I kept rehearsing what I wanted to say. I should have spent that time listening to you. I’m sorry I hurt you. Can we sit here for a while? I’ll listen this time. Pakka.',
    photos:[] as string[],lines:['I should have called.','You deserved my full attention.','I miss our silly little chats.'],
    promises:['I’ll let you finish, even when I’m nervous.','No disappearing when things get tough.','Next time, we’ll talk before bedtime.'],
    layers:3,icing:7,flavour:1,decor:[0,1,2,3],wish:'May your quietest wish come true.',banner:'Happy birthday!',puzzle:'Even the messy bits fit with you.',plush:'A pocket hug for the days I’m far away.',
    road:false,trip:[] as string[],captions:Array<string>(8).fill(''),arch:'Our little getaway',well:'More wrong turns with you',reveal:0
  }
}
export type Gift=ReturnType<typeof newGift>
export const flavours=['Strawberry','Vanilla','Chocolate','Red velvet','Matcha','Lemon']
export const toppings=['Pearls','Sprinkles','Strawberries','Hearts','Stars','Drip','Name plaque']
export const reveals=['A gift box','A cake','A ring box']
