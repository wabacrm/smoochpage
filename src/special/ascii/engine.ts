// Catalogue and shared types only, so tests and the gift shelf never load the drawing code.
export const modes=[
  ['rose-for-her','Rose for Her','A rose that opens petal by petal, every petal written in “I love you”.','12',27],
  ['your-eyes','Your Eyes','One of you under the night sky. The other’s eyes, always above.','2',23],
  ['love-photo','I Love You','Their portrait, drawn with “I love you” in sixty languages.','1',25],
  ['best-friend','My Bestie','Your favourite face, typed out of “my bestie” in sixty languages.','1',25],
  ['photo-mosaic','It’s Always You','Every little memory, matched by colour until together they’re one face.','61',29],
  ['love-video','Love Video','They blink, turn and smile, and every frame is made of “I love you”.','1',28]
] as const
export type Source=HTMLImageElement|HTMLVideoElement|HTMLCanvasElement
export type Style='Words'|'ASCII'|'Colour'
export type Shape='9:16'|'1:1'|'16:9'
/** Where to look in a photo: centre from 0 to 1, and zoom from 1. */
export type Cut={x:number,y:number,z:number}
export type Shot={src:Source,cut:Cut}
export type Design={mode:number,shots:Shot[],to:string,from:string,style:Style,rows:number}
/** t runs 0 to 1 over the film. reveal fades to the real photo. */
export type Film={draw:(t:number,reveal?:number)=>void,dispose:()=>void}
// The moment each film looks its best: used for stills, posters and reduced motion.
export const rest=[.93,.73,.72,.72,.72,.6]
