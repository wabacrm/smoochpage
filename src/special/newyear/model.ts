export const months=['January','February','March','April','May','June','July','August','September','October','November','December']
export const monthArt=['🪁','🌹','🎨','🥭','🍦','🌧️','☕','🎗️','🌻','🪔','🧣','🎄']
export type Shot={src:string,month:number,title:string,line:string}
/** Stand-ins for the demo, and for any photo the maker leaves out. They are our own drawings. */
export const demoShots:Shot[]=[
  {src:'/assets/tpl-birthday-wish-2.jpg',month:0,title:'Cake for breakfast',line:'You said one bite. I should have bought three.'},
  {src:'/assets/gift-scenes/sample-duo.webp',month:2,title:'Colour emergency',line:'My white kurta never recovered. Worth it.'},
  {src:'/assets/gift-scenes/sample-bestie.webp',month:4,title:'Your listening face',line:'I was explaining the plot. You were asleep with your eyes open.'},
  {src:'/assets/gift-scenes/portrait.webp',month:6,title:'Golden hour',line:'You turned around. I forgot what I was saying.'},
  {src:'/assets/mascot-song.jpg',month:7,title:'Car concert',line:'Wrong lyrics, full confidence.'},
  {src:'/assets/gift-scenes/terrace.webp',month:9,title:'Rooftop chai',line:'Two cups went up. Four hours went by.'},
  {src:'/assets/gift-scenes/sample-boy.webp',month:10,title:'Five minutes',line:'Five more minutes, you said. Take ten.'}
]
export function newStory(){
  return {
    to:'Ananya',from:'Arjun',relation:'Partner',shots:[] as Shot[],
    stats:[['cups of chai together','214'],['times you said “five minutes”','38'],['fights. You won seven.','6']],
    quiz:[['fall asleep before midnight on the 31st?','0'],['still write 2026 in March?','1'],['cry first at the airport?','1'],['break a resolution by the 2nd?','0'],['say sorry first?','1']],
    asks:[['so pretty without trying','Doctors were asked. Doctors do not know.'],['always hungry at 1 am','No known cure. Keep feeding.'],['never on time','The clock has given up too.'],['so easy to love','Yes. Next question.']],
    awards:['Best at “five more minutes”','Most food stolen from my plate','Best thing that happened to me'],
    habits:['Overthinking','Late replies','“I am fine”','Silly fights','3 am scrolling','Bad Mondays'],
    questions:[['Your favourite day with me this year?','Good one. Mine was any day you were in it.'],['One thing you want next year?','Okay. Give me a few months.']],
    vows:[['Wake up at 6','Wake up'],['No phone in bed','No phone in bed after 2 am'],['Stop stealing fries','Steal better fries'],['Keep me around','']],
    plans:['One blanket day','Dinner, dressed up','Colours, old clothes','Mango season','Your birthday trip','Get wet on purpose','Chai on the roof','One long drive','A film marathon','Lights and sweets','A market walk','This, again'],
    coupons:['One long drive','One back massage','You pick the film','Breakfast in bed','One “you were right”','A day with no phones'],
    promises:['I will call before you have to ask.','Phones away at dinner. Yes, mine too.','One trip, only us. I book, you pack.'],
    secret:'you were the best part of my year',
    letter:'They roll crackers out of old paper. I rolled this one out of my year, and when I opened it again, you were on every page.\n\nYou were there on the good days, which is easy. You were also there on the day I did not want to talk to anyone, and you just sat next to me and ate my chips.\n\nI do not know what next year has planned. I only know who I want to complain about it to.\n\nHappy new year. Stay close.',
    grapes:['long weekends','no bad news','extra cheese','old friends','one big yes','a window seat','louder laughs','better sleep','a clean desk','good hair days','more momos','us, again'],
    last:'Whatever this year is, I want it with you.'
  }
}
export type Story=ReturnType<typeof newStory>
/** How long each piece of text may be. public/api/lib/special_gifts.php uses the same numbers. */
export const limits={to:24,from:24,title:40,line:110,stat:44,number:7,quiz:60,ask:40,answer:60,award:44,habit:18,question:60,reply:80,vow:34,plan:24,coupon:26,promise:60,secret:60,letter:900,grape:18,last:80} as const
export const maxShots=10
/** In month order. Our own drawings stand in until the maker adds a photo. */
export function shotsOf(d:Story):Shot[]{
  const own=d.shots.map(s=>({...s,title:s.title.trim()||months[s.month]})).sort((a,b)=>a.month-b.month)
  return own.length?own:demoShots
}
export const initial=(name:string)=>(Array.from(name.trim())[0]||'♡').toUpperCase()
/** Other people deserve other jokes. Partner is the starting set in newStory(). */
const voices:Record<string,Partial<Story>>={
  'Best friend':{
    stats:[['reels sent after midnight','1408'],['plans made in the group chat','96'],['plans that actually happened','4']],
    quiz:[['say “on my way” from bed?','0'],['order extra and not share?','1'],['cry at a cartoon?','1'],['text their ex by February?','0'],['forget to pay back ₹200?','1']],
    asks:[['always late','Experts have stopped waiting.'],['so good at bad advice','Years of practice.'],['laughing at that','You had to be there. We were.'],['the best friend ever','Yes. Next question.']],
    awards:['Loudest laugh in a quiet place','Most screenshots taken','Person I would call at 3 am'],
    questions:[['The funniest thing we did this year?','Delete that. There were witnesses.'],['Where are we going next year?','Good. It will stay in the group chat forever.']],
    coupons:['One free rant','I pay for momos','One alibi','Aux cord for a day','One “told you so”','A lift to the airport'],
    promises:['I will reply before the next eclipse.','One trip that leaves the group chat.','I will always take your side. Then ask what happened.'],
    secret:'you made this year so much funnier',
    letter:'I tried to count how many times you made me laugh this year. I stopped in March.\n\nYou picked up at 3 am. You told me the haircut looked good, and you lied, and I needed it. You remembered the thing I said once and forgot I said.\n\nNobody tells you that a friend is just someone who keeps turning up. You keep turning up.\n\nHappy new year, idiot. Same nonsense next year?',
    last:'Same nonsense, new year. Do not go anywhere.'
  },
  'Family':{
    stats:[['times you asked “khana khaya?”','731'],['phone calls that said “nothing, just like that”','52'],['arguments about the fan speed','19']],
    quiz:[['fall asleep in front of the TV?','0'],['forward a good morning message?','0'],['hide the last sweet?','1'],['say “five minutes” and mean an hour?','1'],['cry at the railway station?','0']],
    asks:[['always right','We checked. It is annoying.'],['up so early','Nobody asked them to. Nobody can stop them.'],['feeding everyone','No known cure. Please eat.'],['so loved at home','Yes. Next question.']],
    awards:['Best cook, no discussion','Most worrying per minute','Heart of the house'],
    questions:[['What made you happiest this year?','I am writing that down.'],['What should we do together next year?','Done. I will book it before you say it costs too much.']],
    coupons:['One day off from the kitchen','Phone help, no sighing','One long walk','You hold the remote','Tea made by me','One surprise visit'],
    promises:['I will call before you have to.','I will eat on time. Mostly.','One holiday, all of us in one photo.'],
    secret:'home is wherever you are',
    letter:'I do not say this enough, because we are a family that says “eat something” when we mean “I love you”.\n\nThank you for the calls I cut short. Thank you for the food packed for a two hour journey like it was two weeks. Thank you for waiting up and pretending you were not waiting up.\n\nThis year I noticed all of it.\n\nHappy new year. I am coming home soon. Keep something nice in the kitchen.',
    last:'Wherever the year goes, I am coming home to you.'
  }
}
export const relations=['Partner',...Object.keys(voices)]
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
/** Swaps the starting words for a different relationship, but never anything the maker has already changed. */
export function speakAs(d:Story,relation:string):Story{
  const base=newStory(),was={...base,...voices[d.relation]},now={...base,...voices[relation]},out:Story={...d,relation}
  for(const k of Object.keys(base) as (keyof Story)[])if(!['to','from','relation','shots'].includes(k)&&same(d[k],was[k]))Object.assign(out,{[k]:now[k]})
  return out
}
