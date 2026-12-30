export const letters = [
  'You know that “ghar pahunch ke text karna” you always say? I heard it so often this year that I started saying it too.\n\nI think that’s my favourite thing about being loved by you. Some of it has rubbed off on me. Thank you for looking out for me, even on the days I pretend I’ve got it all sorted.',
  'This year, I lost count of how many times I picked up my phone just to tell you something completely useless.\n\nA funny number plate. A dog asleep on a scooter. The fact that my chai came with two biscuits today. Thank you for making the tiny things worth telling.',
  'I still have that voice note. The one where you started giving me very serious advice and ended up laughing for a whole minute.\n\nI played it on a rough day last week. It worked better than the advice. Bas, that’s what I wanted to tell you. Thank you for being you.'
]
// The letter is written for whichever new year is coming next, and keeps that year for good.
const now=new Date()
const year=now.getFullYear()+1
const yearEnding=now.getMonth()>=9
export const defaults = {
  year, title:yearEnding?`Before ${year-1} ends…`:'Before I forget to say it…',
  to:'Chiku', from:'Mish', relation:'Best Friend', letter:letters[0], tape:true,
  photos:[] as string[], lock:true, pin:'3112', clue:'The last night of the year · day, then month', blanket:false,
  secrets:['You save me the crispy fries.','I know your “5 minutes” means 20.','Your laugh starts before the joke.','You remember my chai order.','You always walk on the traffic side.','You never hang up first.'],
  lemon:'Psst… you’re still my first call when something good happens.',
  headline:`For ${year}, I wish you…`, wishes:['Slow Sunday mornings','A train to somewhere new','Good news at 9 am','A little more sleep','More chai dates with me'],
  memory:'That rainy evening we missed the bus and shared one tiny umbrella. We got soaked anyway.',
  closing:'For all the times you stayed on the line till I felt better, and all the times we laughed so hard we forgot why we called… thank you, yaar.',
  final:'One last thing. Keep the first Sunday of January free. Chai’s on me. ♡'
}
export type KhatData = typeof defaults
export function splitLetter(text:string){
  const mid=Math.ceil(text.length/2)
  const breaks=[...text.matchAll(/\n\s*\n/g)].map(m=>m.index)
  const cut=breaks.sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid))[0] ??
    (text.indexOf(' ',mid)>0 ? text.indexOf(' ',mid) : mid)
  return [text.slice(0,cut).trim(),text.slice(cut).trim()]
}
// Long letters shrink a little before they start to scroll.
export function inkSize(text:string){
  return text.length>420?.74:text.length>300?.82:text.length>210?.91:1
}
