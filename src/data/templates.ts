import type { CardTheme, LanguageMode, TemplateCategory, TemplateKey } from '../types/card';

export interface TemplateConfig {
  key: TemplateKey;
  category: Exclude<TemplateCategory, 'all'>;
  accent: string;
  badge: string;
  title: Record<LanguageMode, string>;
  subtitle: Record<LanguageMode, string>;
  envelopeTitle: Record<LanguageMode, string>;
  envelopeSubtitle: Record<LanguageMode, string>;
  waIntro: Record<LanguageMode, string>;
  presets: Record<LanguageMode, string[]>;
}

export const TEMPLATES: TemplateConfig[] = [
  {
    key: 'sorry',
    category: 'apology',
    accent: '#C2405C',
    badge: '🥺',
    title: {
      hinglish: 'Sorry',
      english: 'I’m Sorry',
    },
    subtitle: {
      hinglish: 'Seal todo, manao mission',
      english: 'Break the seal, peace mission',
    },
    envelopeTitle: {
      hinglish: 'Maafi ka lifafa 💌',
      english: 'An apology note 💌',
    },
    envelopeSubtitle: {
      hinglish: 'ne bheja hai. Seal todo aur dekho.',
      english: 'sent this. Break the wax seal to open.',
    },
    waIntro: {
      hinglish: 'Arre suno, ek chhota sa sorry card bheja hai 🥺👇',
      english: 'Hey, I made a little interactive apology card for you 🥺👇',
    },
    presets: {
      hinglish: [
        'Galti ho gayi yaar, sach mein dil se sorry. Ab maan bhi jao na 🥺🍫',
        'Tumhare bina mood bilkul off rehta hai. Ek smile de do aur maaf kar do 🤍',
        'Agli baar aisa nahi hoga, pinky promise! Chalo golgappe khane chalte hain 😋',
      ],
      english: [
        'I messed up and I’m truly sorry from the bottom of my heart. Please forgive me 🥺🍫',
        'Everything feels off when you’re upset with me. Sending you a big hug and a truce 🤍',
        'Pinky promise I’ll do better next time. Let me make it up to you with your favorite treat! 😋',
      ],
    },
  },
  {
    key: 'miss',
    category: 'romance',
    accent: '#9D4EDD',
    badge: '🫂',
    title: {
      hinglish: 'Miss you',
      english: 'Miss You',
    },
    subtitle: {
      hinglish: 'Dabake rakho, paas aao',
      english: 'Hold to pull us closer',
    },
    envelopeTitle: {
      hinglish: 'Kisi ne yaad kiya 🌙',
      english: 'Someone misses you 🌙',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhe dil se yaad kiya hai.',
      english: 'is thinking of you right now.',
    },
    waIntro: {
      hinglish: 'Tumhari bahut yaad aa rahi thi, ye dekho 🌙👇',
      english: 'I’ve been missing you a lot, open this 🌙👇',
    },
    presets: {
      hinglish: [
        'Har gaane aur har chai ke cup mein tumhari yaad aati hai. Jaldi milte hain 🫂',
        'Distance chahe jitna ho, dil hamesha tumhare paas hi rehta hai 💖',
        'Aaj kuch zyada hi miss kar raha hoon tumhe. Video call karein? 🥺',
      ],
      english: [
        'Every quiet moment and sunset reminds me of you. Can’t wait to see you soon 🫂',
        'No matter the miles between us, my heart is always right next to yours 💖',
        'Missing you a little extra today. Let’s catch up tonight? 🥺',
      ],
    },
  },
  {
    key: 'thanks',
    category: 'gratitude',
    accent: '#2F7D6D',
    badge: '🎁',
    title: {
      hinglish: 'Thank you',
      english: 'Thank You',
    },
    subtitle: {
      hinglish: 'Gift dhundho, ribbon kholo',
      english: 'Find the gift, untie the ribbon',
    },
    envelopeTitle: {
      hinglish: 'Ek thank you aaya hai 🎀',
      english: 'A thank-you gift 🎀',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek surprise rakha hai.',
      english: 'wrapped a little thank-you surprise.',
    },
    waIntro: {
      hinglish: 'Dil se thank you bolna tha, ye chhota sa gift dekho 🎁👇',
      english: 'Wanted to say a huge thank you—open your little gift 🎁👇',
    },
    presets: {
      hinglish: [
        'Tumhare bina ye bilkul possible nahi tha. Thank you hamesha saath dene ke liye 🤍',
        'Chhoti chhoti baaton mein tum jo care dikhate ho, wo sabse special hai ✨',
        'Thank you meri life itni bright aur happy banane ke liye! 🌻',
      ],
      english: [
        'I couldn’t have done it without you. Thank you for always having my back 🤍',
        'The little ways you show up mean the absolute world to me ✨',
        'Thank you for making everyday life brighter and kinder! 🌻',
      ],
    },
  },
  {
    key: 'bday',
    category: 'celebration',
    accent: '#E07A22',
    badge: '🎂',
    title: {
      hinglish: 'Birthday',
      english: 'Birthday',
    },
    subtitle: {
      hinglish: 'Candles bujhao, gift kholo',
      english: 'Blow candles, unwrap gift',
    },
    envelopeTitle: {
      hinglish: 'Aaj kisi ka birthday hai 🎂',
      english: 'It’s someone’s birthday! 🎂',
    },
    envelopeSubtitle: {
      hinglish: 'ne cake aur wish bheji hai.',
      english: 'sent you a cake & a birthday wish.',
    },
    waIntro: {
      hinglish: 'Happy Birthday!! 🎂 Tumhare liye ek special game bheja hai 👇',
      english: 'Happy Birthday!! 🎂 Made a fun little birthday game for you 👇',
    },
    presets: {
      hinglish: [
        'Happy Birthday! Tumhara har din itna hi khushiyon bhara rahe jitna tum sabko rakhte ho 🎂✨',
        'Aaj wish maango, cake kato, aur party tayyar rakho! Love you loads 🥳💖',
        'Ek aur saal aur zyada awesome! Hamesha aise hi chamakte raho 🌟',
      ],
      english: [
        'Happy Birthday! May your year be as bright and joyful as you make everyone else’s 🎂✨',
        'Make a big wish, blow out the candles, and get ready to celebrate! 🥳💖',
        'Another year wiser and even more amazing. Keep shining! 🌟',
      ],
    },
  },
  {
    key: 'love',
    category: 'romance',
    accent: '#D6336C',
    badge: '💘',
    title: {
      hinglish: 'Dil ki baat',
      english: 'Love Note',
    },
    subtitle: {
      hinglish: 'Taare jodo, dil kholo',
      english: 'Connect stars, unlock heart',
    },
    envelopeTitle: {
      hinglish: 'Dil se ek raaz 💘',
      english: 'A secret from the heart 💘',
    },
    envelopeSubtitle: {
      hinglish: 'ne kuch khaas likha hai tumhare liye.',
      english: 'wrote something special just for you.',
    },
    waIntro: {
      hinglish: 'Kuch dil ki baat kehni thi, ye dekho 💘👇',
      english: 'Wanted to tell you something from the heart 💘👇',
    },
    presets: {
      hinglish: [
        'Jab se tum mile ho, har chhoti cheez mein ek alag hi magic aa gaya hai ✨💘',
        'Tum meri favorite notification, favorite person aur favorite jagah ho 🥰',
        'Bas itna kehna tha — I really, really adore you! ❤️',
      ],
      english: [
        'Ever since you came into my life, even ordinary days feel magical ✨💘',
        'You are my favorite notification, favorite person, and favorite place to be 🥰',
        'Just wanted to remind you — I adore you endlessly ❤️',
      ],
    },
  },
  {
    key: 'cheer',
    category: 'celebration',
    accent: '#2B7A78',
    badge: '🌈',
    title: {
      hinglish: 'Cheer up',
      english: 'Cheer Up',
    },
    subtitle: {
      hinglish: 'Clouds hatao, sunshine lao',
      english: 'Pop the clouds, find sunshine',
    },
    envelopeTitle: {
      hinglish: 'Ek chhoti si smile 🌈',
      english: 'A pocket full of sunshine 🌈',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhara din bright karne bheja hai.',
      english: 'sent this to brighten your day.',
    },
    waIntro: {
      hinglish: 'Thoda sa stress kam karne ke liye ek pyara game bheja hai 🌈👇',
      english: 'Sending a little pocket of sunshine to brighten your day 🌈👇',
    },
    presets: {
      hinglish: [
        'Jo bhi chal raha hai, yaad rakhna tum bahut strong ho aur main hamesha saath hoon 🌈🤍',
        'Thoda break lo, gehri saans lo, aur smile karo — sab theek ho jayega ✨',
        'Aaj ka din heavy tha? Koi nahi, kal naya suraj aur nayi chai hogi ☕☀️',
      ],
      english: [
        'Whatever you’re going through, remember you’re stronger than you know and never alone 🌈🤍',
        'Take a deep breath, pause for a moment, and smile — you’ve got this ✨',
        'Sending you good energy, warm hugs, and brighter days ahead ☕☀️',
      ],
    },
  },
  {
    key: 'loveos',
    category: 'romance',
    accent: '#5C7AEA',
    badge: '💾',
    title: {
      hinglish: 'Love OS',
      english: 'Love OS',
    },
    subtitle: {
      hinglish: 'Chhota computer, dil ke folders',
      english: 'Retro desktop full of memories',
    },
    envelopeTitle: {
      hinglish: 'Love OS v1.0 💾',
      english: 'Love OS v1.0 💾',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare naam ka ek mini computer banaya hai.',
      english: 'built a tiny retro computer just for you.',
    },
    waIntro: {
      hinglish: 'Tumhare liye ek cute sa Love OS computer banaya hai 💾👇',
      english: 'I built a tiny Love OS computer full of our memories 💾👇',
    },
    presets: {
      hinglish: [
        'Har folder mein tumhari ek yaad hai — aur mera dil hamesha tumpe hi locked hai 💾💖',
        'Floppy disk insert karo aur dekho tum mere liye kitne special ho ✨',
        'System status: 100% in love with you, zero bugs! ❤️',
      ],
      english: [
        'Every folder holds a piece of us — and my heart is permanently yours 💾💖',
        'Boot up Love OS and open the secret files I saved for you ✨',
        'System status: 100% smitten with you, zero bugs! ❤️',
      ],
    },
  },
  {
    key: 'bestie',
    category: 'celebration',
    accent: '#F08C00',
    badge: '👯',
    title: {
      hinglish: 'Best Friend',
      english: 'Bestie Box',
    },
    subtitle: {
      hinglish: 'Inside jokes & Certified Iconic',
      english: 'Inside jokes & iconic badge',
    },
    envelopeTitle: {
      hinglish: 'Bestie Surprise Box 👯',
      english: 'Best Friend Surprise Box 👯',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek iconic box bheja hai.',
      english: 'packed an iconic bestie box for you.',
    },
    waIntro: {
      hinglish: 'Oye bestie! Tumhare liye ek Certified Iconic box bheja hai 👯👇',
      english: 'Hey bestie! Sent you a Certified Iconic surprise box 👯👇',
    },
    presets: {
      hinglish: [
        'Duniya idhar ki udhar ho jaye, humara chaos aur inside jokes forever rahenge 👯🔥',
        'Thank you meri har pagalpanti mein saath dene ke liye — Certified Iconic! 🏆',
        'Chai, gossip aur endless memories — you are the best human ever! ✨',
      ],
      english: [
        'No matter what happens, our inside jokes and chaos are forever 👯🔥',
        'Thank you for being my ride-or-die through everything — Certified Iconic! 🏆',
        'Here’s to more late-night talks and unforgettable memories! ✨',
      ],
    },
  },
  {
    key: 'membook',
    category: 'romance',
    accent: '#9C36B5',
    badge: '📖',
    title: {
      hinglish: 'Memory Book',
      english: 'Memory Book',
    },
    subtitle: {
      hinglish: 'Pages palat ke yaadein dekho',
      english: 'Flip through our scrapbook',
    },
    envelopeTitle: {
      hinglish: 'Humari Memory Book 📖',
      english: 'Our Photo Memory Book 📖',
    },
    envelopeSubtitle: {
      hinglish: 'ne humari kahani ke pages sajaye hain.',
      english: 'put together our favorite pages.',
    },
    waIntro: {
      hinglish: 'Humari yaadon ki ek digital scrapbook banayi hai 📖👇',
      english: 'I made a digital scrapbook of our favorite memories 📖👇',
    },
    presets: {
      hinglish: [
        'Har page pe ek nayi muskaan hai. Chalo saath mein aur pages likhte hain 📖🤍',
        'Ye chhoti si kitaab un saare lamhon ke naam jo dil ke sabse kareeb hain ✨',
        'Page by page, tumne meri zindagi ko sabse khoobsurat kahani bana diya 💖',
      ],
      english: [
        'Every page holds a smile we shared. Here’s to writing many more chapters 📖🤍',
        'A little keepsake book of the moments closest to my heart ✨',
        'Page by page, you turned ordinary days into my favorite story 💖',
      ],
    },
  },
  {
    key: 'diwali',
    category: 'celebration',
    accent: '#D9480F',
    badge: '🪔',
    title: {
      hinglish: 'Diwali & Utsav',
      english: 'Diwali Lights',
    },
    subtitle: {
      hinglish: 'Diyas jalao, fireworks dekho',
      english: 'Light diyas, launch fireworks',
    },
    envelopeTitle: {
      hinglish: 'Shubh Diwali 🪔✨',
      english: 'Festival of Lights 🪔✨',
    },
    envelopeSubtitle: {
      hinglish: 'ne roshni aur khushiyan bheji hain.',
      english: 'sent you warm diyas & fireworks.',
    },
    waIntro: {
      hinglish: 'Diya jalao aur aasmaan mein fireworks dekho 🪔✨👇',
      english: 'Light the diyas and watch the fireworks I sent you 🪔✨👇',
    },
    presets: {
      hinglish: [
        'In diyon ki tarah tumhari life hamesha roshan aur khushiyon se bhari rahe! Shubh Diwali 🪔✨',
        'Mithai, phuljhadi aur dher saara pyaar — tumhare saath har din tyohaar hai 🎆💛',
        'Dil se dua hai ki ye saal tumhare liye sukoon aur success leke aaye 🪔🤍',
      ],
      english: [
        'May your life shine as brightly as these diyas — wishing you endless joy! 🪔✨',
        'Warm lights, sweet treats, and fireworks just for you 🎆💛',
        'Sending love, peace, and sparkle for a wonderful year ahead 🪔🤍',
      ],
    },
  },
  {
    key: 'dinner',
    category: 'romance',
    accent: '#A61E4D',
    badge: '🕯️',
    title: {
      hinglish: 'Candlelight',
      english: 'Candlelight Date',
    },
    subtitle: {
      hinglish: 'Roses, cake & slow dance',
      english: 'Roses, cake & slow dance',
    },
    envelopeTitle: {
      hinglish: 'Ek Date Tumhare Naam 🕯️',
      english: 'A Candlelight Dinner for Two 🕯️',
    },
    envelopeSubtitle: {
      hinglish: 'ne table sajayi hai sirf tumhare liye.',
      english: 'set a romantic table just for you.',
    },
    waIntro: {
      hinglish: 'Aaj raat ki candlelight date mere taraf se 🕯️🌹👇',
      english: 'Tonight’s candlelight dinner is on me 🕯️🌹👇',
    },
    presets: {
      hinglish: [
        'Table tayyar hai, candles jal rahi hain — bas tumhari ek smile ki kami hai 🕯️🌹',
        'Chahe door hon ya paas, aaj ki shaam sirf hum dono ke naam ✨🍷',
        'Cake, roses aur ek slow dance — kya ye date manzoor hai? 💖',
      ],
      english: [
        'The table is set and the candles are lit — all that’s missing is your smile 🕯️🌹',
        'Near or far, tonight is all about us ✨🍷',
        'Roses, heart cake, and a slow dance — may I have this date? 💖',
      ],
    },
  },
  {
    key: 'starlight',
    category: 'celebration',
    accent: '#F472B6',
    badge: '✨',
    title: {
      hinglish: 'Starlight Birthday',
      english: 'Starlight Birthday Keepsake',
    },
    subtitle: {
      hinglish: '9 interactive birthday scenes',
      english: '9 interactive birthday scenes',
    },
    envelopeTitle: {
      hinglish: 'Ek Starlight Birthday Surprise ✨',
      english: 'A Starlight Birthday Surprise ✨',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek starlight birthday journey banayi hai.',
      english: 'crafted a starlight birthday keepsake just for you.',
    },
    waIntro: {
      hinglish: 'Tumhare liye ek khaas Starlight Birthday Keepsake ✨🎂👇',
      english: 'I made a Starlight Birthday Keepsake for you ✨🎂👇',
    },
    presets: {
      hinglish: ['Happy Birthday! Hamesha aise hi chamakte raho ✨🎂'],
      english: ['Happy Birthday! Keep shining brighter every single year ✨🎂'],
    },
  },
  {
    key: 'boardexam',
    category: 'romance',
    accent: '#C8385A',
    badge: '📝',
    title: {
      hinglish: 'Girlfriend Board Exam',
      english: 'Girlfriend Board Exam',
    },
    subtitle: {
      hinglish: 'Interactive quiz, dares & Certificate of Love',
      english: 'Interactive quiz, dares & Certificate of Love',
    },
    envelopeTitle: {
      hinglish: 'Ek Romantic Board Exam 📝❤️',
      english: 'A Romantic Board Exam 📝❤️',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek pyaara sa exam banaya hai.',
      english: 'set a special board exam just for you.',
    },
    waIntro: {
      hinglish: 'Tumhare liye ek Girlfriend Board Exam banaya hai 📝💖👇',
      english: 'I set a Girlfriend Board Exam just for you 📝💖👇',
    },
    presets: {
      hinglish: ['Answer every question carefully — Hug Tokens & dares await!'],
      english: ['Answer every question carefully — Hug Tokens & dares await!'],
    },
  },
  {
    key: 'openwhen',
    category: 'romance',
    accent: '#9F1239',
    badge: '✉️',
    title: {
      hinglish: 'Open When Letters',
      english: 'Open When Letters',
    },
    subtitle: {
      hinglish: 'Ribbon-tied wax-sealed letters',
      english: 'Ribbon-tied wax-sealed letters',
    },
    envelopeTitle: {
      hinglish: 'Open When Letters ✉️❤️',
      english: 'Open When Letters ✉️❤️',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye sealed letters ka bundle bheja hai.',
      english: 'tied a bundle of sealed letters just for you.',
    },
    waIntro: {
      hinglish: 'Tumhare liye Open When Letters ka bundle banaya hai ✉️💖👇',
      english: 'I made a bundle of Open When Letters for you ✉️💖👇',
    },
    presets: {
      hinglish: ['Har mood ke liye ek sealed khat — jab zaroorat ho tab kholna.'],
      english: ['A sealed letter for every mood — open each one when you need it.'],
    },
  },
  {
    key: 'photopuzzle',
    category: 'celebration',
    accent: '#6366F1',
    badge: '🧩',
    title: {
      hinglish: 'Photo Puzzle',
      english: 'Photo Puzzle',
    },
    subtitle: {
      hinglish: 'Solve the photo to unlock the story',
      english: 'Solve the photo to unlock the story',
    },
    envelopeTitle: {
      hinglish: 'Ek Hidden Photo Puzzle 🧩✨',
      english: 'A Hidden Photo Puzzle 🧩✨',
    },
    envelopeSubtitle: {
      hinglish: 'ne ek memory puzzle banaya hai — solve karke dekho.',
      english: 'hid a special memory behind a puzzle for you.',
    },
    waIntro: {
      hinglish: 'Tumhare liye ek Photo Puzzle banaya hai 🧩💖👇',
      english: 'I hid a photo memory behind a puzzle for you 🧩💖👇',
    },
    presets: {
      hinglish: ['Is photo ko solve karo aur dekho peeche kya likha hai!'],
      english: ['Piece the memory together to unlock the story behind it.'],
    },
  },
  {
    key: 'midnightbday',
    category: 'celebration',
    accent: '#F43F5E',
    badge: '🎂',
    title: {
      hinglish: 'Midnight Birthday Bash',
      english: 'Midnight Birthday Bash',
    },
    subtitle: {
      hinglish: 'Midnight alarm, balloons, cake, wheel & fireworks',
      english: 'Midnight alarm, balloons, cake, wheel & fireworks',
    },
    envelopeTitle: {
      hinglish: '12 Baje Ka Birthday Bash 🎂✨',
      english: 'A Midnight Birthday Bash 🎂✨',
    },
    envelopeSubtitle: {
      hinglish: 'ne 12 baje ke liye ek midnight party tayyar ki hai.',
      english: 'set up a midnight alarm, cake, and fireworks just for you.',
    },
    waIntro: {
      hinglish: '12 baje se pehle ye Midnight Birthday Bash kholna 🎂🎆👇',
      english: 'Open your Midnight Birthday Bash right before twelve 🎂🎆👇',
    },
    presets: {
      hinglish: ['11:59:57 pe alarm bajne wala hai — tap karo aur party shuru karo!'],
      english: ['Just 3 seconds to midnight — tap the clock to start the party!'],
    },
  },
  {
    key: 'bdaycountdown',
    category: 'celebration',
    accent: '#E11D48',
    badge: '📅',
    title: {
      hinglish: 'Birthday Countdown',
      english: 'Birthday Countdown',
    },
    subtitle: {
      hinglish: '7 daily surprises leading to cake & candles',
      english: '7 daily surprises leading to cake & candles',
    },
    envelopeTitle: {
      hinglish: 'Ek 7-Day Birthday Countdown 📅🎁',
      english: 'A 7-Day Birthday Countdown 📅🎁',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare birthday tak har din ke liye ek surprise rakha hai.',
      english: 'prepared 7 days of birthday surprises leading up to your cake.',
    },
    waIntro: {
      hinglish: 'Tumhare birthday tak har din ek naya surprise khulega 📅🎂👇',
      english: 'A new surprise every day until your birthday 🎂📅👇',
    },
    presets: {
      hinglish: ['Roz ek surprise kholo aur birthday pe Grand Finale cake dekho!'],
      english: ['Open one daily surprise leading up to your Grand Birthday Finale!'],
    },
  },
  {
    key: 'missionmanana',
    category: 'apology',
    accent: '#EC4899',
    badge: '🚪',
    title: {
      hinglish: 'Mission Manana Apology',
      english: 'Mission Manana Apology',
    },
    subtitle: {
      hinglish: 'Door knock, gusse ke baadal, coupon & uthak-baithak',
      english: 'Door knock, gusse ke baadal, coupon & uthak-baithak',
    },
    envelopeTitle: {
      hinglish: 'Mission Manana Apology 🚪🙏',
      english: 'Mission Manana Apology 🚪🙏',
    },
    envelopeSubtitle: {
      hinglish: 'darwaze ke bahar kaan pakad ke khada hai.',
      english: 'is knocking on your door with a heartfelt Hinglish apology.',
    },
    waIntro: {
      hinglish: 'Darwaza toh kholo — ek chhota sa Mission Manana bheja hai 🙏💌👇',
      english: 'Please open this door — I made a Mission Manana apology for you 🙏💌👇',
    },
    presets: {
      hinglish: ['Teen baar knock karo aur gusse ke baadal hatao!'],
      english: ['Knock three times to clear the clouds and read my Maafi Patra!'],
    },
  },
  {
    key: 'bestieworld',
    category: 'celebration',
    accent: '#EC4899',
    badge: '🧸',
    title: {
      hinglish: 'Bestie World Friendship',
      english: 'Bestie World Friendship',
    },
    subtitle: {
      hinglish: 'Memory cards, bestie quiz, thank-you jar & hug',
      english: 'Memory cards, bestie quiz, thank-you jar & hug',
    },
    envelopeTitle: {
      hinglish: 'Bestie World Surprise 🧸💖',
      english: 'Bestie World Surprise 🧸💖',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek cute bestie world banaya hai.',
      english: 'built a tiny kawaii bestie world just for you.',
    },
    waIntro: {
      hinglish: 'Bestie! Tumhare liye ek cute Bestie World banaya hai 🧸💖👇',
      english: 'Bestie! I made a tiny Bestie World just for you 🧸💖👇',
    },
    presets: {
      hinglish: ['Bestie quiz khelo aur Thank-You Jar se notes nikalo!'],
      english: ['Play the Bestie Quiz and pull notes from the Thank-You Jar!'],
    },
  },
  {
    key: 'dilsefm',
    category: 'romance',
    accent: '#E11D48',
    badge: '📻',
    title: {
      hinglish: 'Dil Se FM Dedication',
      english: 'Dil Se FM Dedication',
    },
    subtitle: {
      hinglish: 'FM radio tuner with 4 stations & secret 143.0 FM',
      english: 'FM radio tuner with 4 stations & secret 143.0 FM',
    },
    envelopeTitle: {
      hinglish: 'Dil Se FM Live Broadcast 📻💖',
      english: 'Dil Se FM Live Broadcast 📻💖',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare naam ek special FM radio show dedicate kiya hai.',
      english: 'dedicated a retro FM radio broadcast just for you.',
    },
    waIntro: {
      hinglish: 'Dil Se FM pe aaj sirf tumhara show chal raha hai 📻💖👇',
      english: 'Tune into Dil Se FM — I recorded 4 stations just for you 📻💖👇',
    },
    presets: {
      hinglish: ['Charon stations tune karo aur 143.0 FM unlock karo!'],
      english: ['Tune all 4 stations to unlock Secret Station 143.0 FM!'],
    },
  },
  {
    key: 'littleworld',
    category: 'romance',
    accent: '#9F1239',
    badge: '🖥️',
    title: {
      hinglish: 'Little World',
      english: 'Little World',
    },
    subtitle: {
      hinglish: 'Desktop OS with memories, letter, song & secret',
      english: 'Desktop OS with memories, letter, song & secret',
    },
    envelopeTitle: {
      hinglish: 'Our Little World 🖥️💖',
      english: 'Our Little World 🖥️💖',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek cute Desktop OS world banaya hai.',
      english: 'crafted a tiny romantic Desktop OS just for you.',
    },
    waIntro: {
      hinglish: 'Tumhare liye ek Little World banaya hai — YES pe click karo 🖥️💖👇',
      english: 'I made a Little World just for you — click YES to open 🖥️💖👇',
    },
    presets: {
      hinglish: ['Memories folder, letter aur secret window kholke dekho!'],
      english: ['Explore our memories folder, letter, song player & secret window!'],
    },
  },
  {
    key: 'ourlittleworld',
    category: 'romance',
    accent: '#9F1239',
    badge: '🎧',
    title: {
      hinglish: 'Our Little World',
      english: 'Our Little World',
    },
    subtitle: {
      hinglish: 'Moments, saved chats, cassette player & after hours',
      english: 'Moments, saved chats, cassette player & after hours',
    },
    envelopeTitle: {
      hinglish: 'Our Little World 🎧🌙',
      english: 'Our Little World 🎧🌙',
    },
    envelopeSubtitle: {
      hinglish: 'ne hum dono ke liye ek chhota sa universe banaya hai.',
      english: 'built a 5-room couple universe with chats, cassette & secret vault.',
    },
    waIntro: {
      hinglish: 'Hum dono ke liye ek chhota sa universe banaya hai 🎧🌙👇',
      english: 'I built a tiny place just for us — wanna come in? 🎧🌙👇',
    },
    presets: {
      hinglish: ['Moments, chat screenshots, cassette aur After Hours note padho!'],
      english: ['Explore our moments, saved chats, cassette & After Hours note!'],
    },
  },
  {
    key: 'supposedtobehere',
    category: 'romance',
    accent: '#9A3412',
    badge: '🌅',
    title: {
      hinglish: 'You Were Supposed To Be Here',
      english: 'You Were Supposed To Be Here',
    },
    subtitle: {
      hinglish: 'Sunrise-to-midnight miss-you story & unsent texts',
      english: 'Sunrise-to-midnight miss-you story & unsent texts',
    },
    envelopeTitle: {
      hinglish: 'You Were Supposed To Be Here 🌅🌙',
      english: 'You Were Supposed To Be Here 🌅🌙',
    },
    envelopeSubtitle: {
      hinglish: 'ne aaj ka poora din tumhe miss karte hue likha hai.',
      english: 'wrote a sunrise-to-midnight story about missing you today.',
    },
    waIntro: {
      hinglish: 'Aaj ka din tumhare bina adhoora tha — ye dekho 🌅🌙👇',
      english: 'Today felt incomplete without you — open this 🌅🌙👇',
    },
    presets: {
      hinglish: ['Subah se raat tak ke unsent messages aur keepsake box kholo!'],
      english: ['Read the unsent drafts and open the midnight keepsake box!'],
    },
  },
  {
    key: 'makeyourown',
    category: 'romance',
    accent: '#BE5A6A',
    badge: '📖',
    title: {
      hinglish: 'Make Your Own',
      english: 'Make Your Own',
    },
    subtitle: {
      hinglish: 'Custom multi-page book, scratch cards & runaway NO',
      english: 'Custom multi-page book, scratch cards & runaway NO',
    },
    envelopeTitle: {
      hinglish: 'Custom Storybook Gift 📖💖',
      english: 'Custom Storybook Gift 📖💖',
    },
    envelopeSubtitle: {
      hinglish: 'ne har page apne haath se tumhare liye sajaya hai.',
      english: 'crafted a custom multi-page gift book just for you.',
    },
    waIntro: {
      hinglish: 'Tumhare liye ek custom storybook gift banaya hai 📖💖👇',
      english: 'I made a custom multi-page gift book for you 📖💖👇',
    },
    presets: {
      hinglish: ['Envelope kholo aur har custom page palat ke dekho!'],
      english: ['Tap to open the envelope and flip through every custom page!'],
    },
  },
  {
    key: 'oursong',
    category: 'romance',
    accent: '#FB7185',
    badge: '💿',
    title: {
      hinglish: 'You Are My Favourite Song',
      english: 'You Are My Favourite Song',
    },
    subtitle: {
      hinglish: 'Spinning vinyl record & photo story reel',
      english: 'Spinning vinyl record & photo story reel',
    },
    envelopeTitle: {
      hinglish: 'You Are My Favourite Song 💿💖',
      english: 'You Are My Favourite Song 💿💖',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhari photos ke saath ek spinning vinyl story banayi hai.',
      english: 'turned your memories into a spinning vinyl story reel.',
    },
    waIntro: {
      hinglish: 'Tumhare liye ek spinning vinyl story reel banayi hai 💿💖👇',
      english: 'I made a spinning vinyl story reel for you 💿💖👇',
    },
    presets: {
      hinglish: ['Play dabao aur har memory frame dekho!'],
      english: ['Hit play on the vinyl and watch every memory frame!'],
    },
  },
  {
    key: 'nightoflights',
    category: 'celebration',
    accent: '#F59E0B',
    badge: '🪔',
    title: {
      hinglish: 'A Night Full of Lights',
      english: 'A Night Full of Lights',
    },
    subtitle: {
      hinglish: 'Diya lighting, corner decor, mithai, fireworks & wish',
      english: 'Diya lighting, corner decor, mithai, fireworks & wish',
    },
    envelopeTitle: {
      hinglish: 'Shubh Deepavali 🪔✨',
      english: 'A Night Full of Lights 🪔✨',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek festive Diwali celebration banaya hai.',
      english: 'made an interactive Diwali celebration of diyas, mithai & fireworks.',
    },
    waIntro: {
      hinglish: 'Happy Diwali! Tumhare liye ek special celebration bheja hai 🪔✨👇',
      english: 'Happy Diwali! Light your diyas & fireworks here 🪔✨👇',
    },
    presets: {
      hinglish: ['Diyas jalao, mithai chuno aur phuljhadi jala ke Diwali manao!'],
      english: ['Light the diyas, pick your mithai & light up the night sky!'],
    },
  },
  {
    key: 'dilsebook',
    category: 'romance',
    accent: '#7A1424',
    badge: '📖',
    title: {
      hinglish: 'Dil Se Book (Vol. 1)',
      english: 'Dil Se Book (Vol. 1)',
    },
    subtitle: {
      hinglish: '12-page vintage magazine starring your love',
      english: '12-page vintage magazine starring your love',
    },
    envelopeTitle: {
      hinglish: 'Dil Se Book · Vol. 1 📖❤️',
      english: 'Dil Se Book · Vol. 1 📖❤️',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek 12-page vintage love magazine print kiya hai.',
      english: 'published a 12-page vintage editorial magazine starring you.',
    },
    waIntro: {
      hinglish: 'Tumhare liye Dil Se Book (Vol. 1) banayi hai 📖❤️👇',
      english: 'I published a 12-page Dil Se Book magazine starring you 📖❤️👇',
    },
    presets: {
      hinglish: ['Har page palto — Passport, Ticket, Mixtape aur Love Bill sab hai!'],
      english: ['Flip through every spread — Passport, Train Ticket, Mixtape & Love Bill!'],
    },
  },
  {
    key: 'museum3d',
    category: 'romance',
    accent: '#9F1239',
    badge: '🏛️',
    title: {
      hinglish: '3D Museum',
      english: '3D Museum',
    },
    subtitle: {
      hinglish: 'Walkable 3D gallery, dance hall & curator letter',
      english: 'Walkable 3D gallery, dance hall & curator letter',
    },
    envelopeTitle: {
      hinglish: 'The 3D Museum 🏛️✨',
      english: 'The 3D Museum 🏛️✨',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhari yaadon ka ek 3D museum banaya hai.',
      english: 'curated a 3-floor 3D gallery of your favourite memories.',
    },
    waIntro: {
      hinglish: 'Tumhare liye ek 3D Museum banaya hai 🏛️✨👇',
      english: 'Step inside the 3D Museum I curated for you 🏛️✨👇',
    },
    presets: {
      hinglish: ['Gate kholo, 3 floors ghumo aur dance hall dekho!'],
      english: ['Open the gate, tour all 3 floors, and visit the Dance Hall!'],
    },
  },
  {
    key: 'christmas3d',
    category: 'celebration',
    accent: '#DC2626',
    badge: '🎄',
    title: {
      hinglish: 'Christmas Wonderland 3D',
      english: 'Christmas Wonderland 3D',
    },
    subtitle: {
      hinglish: '3D snowy town, toy train, glowing tree & hug-back',
      english: '3D snowy town, toy train, glowing tree & hug-back',
    },
    envelopeTitle: {
      hinglish: 'Christmas Wonderland 3D 🎄❄️',
      english: 'Christmas Wonderland 3D 🎄❄️',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek 3D snowy Christmas wonderland banaya hai.',
      english: 'built a 3D snowy Christmas wonderland just for you.',
    },
    waIntro: {
      hinglish: 'Merry Christmas! Tumhare liye ek 3D snowy town bheja hai 🎄❄️👇',
      english: 'Merry Christmas! Open your 3D snowy wonderland gift 🎄❄️👇',
    },
    presets: {
      hinglish: ['Gift kholo, train stops dekho aur crackers jalao!'],
      english: ['Open your gift, explore the snowy town & light up the tree!'],
    },
  },
  {
    key: 'newyear3d',
    category: 'celebration',
    accent: '#F59E0B',
    badge: '🎆',
    title: {
      hinglish: 'New Year 2027 3D Party',
      english: 'New Year 2027 3D Party',
    },
    subtitle: {
      hinglish: '3D midnight rooftop, 2027 marquee, fireworks & wish lanterns',
      english: '3D midnight rooftop, 2027 marquee, fireworks & wish lanterns',
    },
    envelopeTitle: {
      hinglish: 'Happy New Year 2027 🎆🥂',
      english: 'Happy New Year 2027 🎆🥂',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek 3D midnight rooftop party banayi hai.',
      english: 'built a 3D midnight rooftop party just for you.',
    },
    waIntro: {
      hinglish: 'Happy New Year 2027! Rooftop fireworks aur wishes dekho 🎆🥂👇',
      english: 'Happy New Year 2027! Open your 3D rooftop party gift 🎆🥂👇',
    },
    presets: {
      hinglish: ['Countdown dekho, lantern udao aur fireworks jalao!'],
      english: ['Enter the rooftop, launch fireworks & release a wish lantern!'],
    },
  },
  {
    key: 'dreamybday',
    category: 'celebration',
    accent: '#DB2777',
    badge: '🎂',
    title: {
      hinglish: 'Dreamy 3D Birthday',
      english: 'Dreamy 3D Birthday',
    },
    subtitle: {
      hinglish: '3D cake, balloons & redeemable birthday coupons',
      english: '3D cake, balloons & redeemable birthday coupons',
    },
    envelopeTitle: {
      hinglish: 'Dreamy 3D Birthday 🎂✨',
      english: 'Dreamy 3D Birthday 🎂✨',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek 3D birthday cake aur coupons bheje hain.',
      english: 'sent you a 3D birthday cake, balloons & gift coupons.',
    },
    waIntro: {
      hinglish: 'Happy Birthday! Tumhara 3D cake aur gift coupons ready hain 🎂✨👇',
      english: 'Happy Birthday! Blow out your 3D candles & claim your coupons 🎂✨👇',
    },
    presets: {
      hinglish: ['Candles fooko, balloons phodo aur coupons claim karo!'],
      english: ['Blow the 3D candles, pop the balloons & claim your birthday coupons!'],
    },
  },
  {
    key: 'album3d',
    category: 'romance',
    accent: '#9F1239',
    badge: '📖',
    title: {
      hinglish: '3D Photo Album',
      english: '3D Photo Album',
    },
    subtitle: {
      hinglish: 'Tactile 3D page-turning keepsake album & letter',
      english: 'Tactile 3D page-turning keepsake album & letter',
    },
    envelopeTitle: {
      hinglish: '3D Photo Album 📖✨',
      english: '3D Photo Album 📖✨',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhari yaadon ka ek 3D photo album banaya hai.',
      english: 'bound a tactile 3D page-turning photo album for you.',
    },
    waIntro: {
      hinglish: 'Tumhare liye ek 3D Photo Album banaya hai 📖✨👇',
      english: 'Open the 3D Photo Album I made for you 📖✨👇',
    },
    presets: {
      hinglish: ['Album kholo aur har chapter ke pages palto!'],
      english: ['Open the album and turn through every chapter spread!'],
    },
  },
  {
    key: 'myhero',
    category: 'romance',
    accent: '#F59E0B',
    badge: '🏆',
    title: {
      hinglish: 'My Hero, Always',
      english: 'My Hero, Always',
    },
    subtitle: {
      hinglish: '3D rooftop trophy, 4 medals, chai recharge & skywriting',
      english: '3D rooftop trophy, 4 medals, chai recharge & skywriting',
    },
    envelopeTitle: {
      hinglish: 'My Hero, Always 🏆✨',
      english: 'My Hero, Always 🏆✨',
    },
    envelopeSubtitle: {
      hinglish: 'ne tumhare liye ek 3D rooftop award show host kiya hai.',
      english: 'hosted a 3D rooftop award show honouring you.',
    },
    waIntro: {
      hinglish: 'Tumhare liye ek 3D Rooftop Award Show banaya hai 🏆✨👇',
      english: 'Walk on stage — I built a 3D Rooftop Award Show for you 🏆✨👇',
    },
    presets: {
      hinglish: ['Stage par aao, 4 medals dekho aur drone skywriting on karo!'],
      english: ['Walk on stage, explore all 4 medals & launch drone skywriting!'],
    },
  },
];

export interface ThemeTokens {
  id: CardTheme;
  label: string;
  swatch: string;
  bg: string;
  card: string;
  ink: string;
  mute: string;
  wine: string;
  line: string;
  isDark?: boolean;
}

export const THEMES: Record<CardTheme, ThemeTokens> = {
  parchment: {
    id: 'parchment',
    label: 'Parchment',
    swatch: '#F6F1E8',
    bg: '#F6F1E8',
    card: '#FFFCF7',
    ink: '#2B2320',
    mute: '#5E5650',
    wine: '#8E2F43',
    line: '#E7DCCD',
  },
  blush: {
    id: 'blush',
    label: 'Blush Rose',
    swatch: '#FCEEF2',
    bg: '#FCEEF2',
    card: '#FFF9FB',
    ink: '#341D25',
    mute: '#765460',
    wine: '#C2405C',
    line: '#F2D2DC',
  },
  midnight: {
    id: 'midnight',
    label: 'Starlight',
    swatch: '#1B192B',
    bg: '#161424',
    card: '#221F35',
    ink: '#F8F4FF',
    mute: '#B4AECB',
    wine: '#FF7597',
    line: '#383354',
    isDark: true,
  },
  matcha: {
    id: 'matcha',
    label: 'Matcha',
    swatch: '#EEF5EE',
    bg: '#EDF4EE',
    card: '#FAFDF9',
    ink: '#1E2E24',
    mute: '#556B5D',
    wine: '#2F7D6D',
    line: '#D4E4D7',
  },
  indian: {
    id: 'indian',
    label: 'Desi Utsav 🪔',
    swatch: '#FFF1DF',
    bg: '#FDF0DF',
    card: '#FFFBF4',
    ink: '#3A1D14',
    mute: '#7B4E3E',
    wine: '#B83A2D',
    line: '#F0CFAF',
  },
  photo: {
    id: 'photo',
    label: 'Couple Photo 📸',
    swatch: 'linear-gradient(135deg, #FF7597, #FFD166)',
    bg: '#F9EEF2',
    card: '#FFFCF9',
    ink: '#2B2320',
    mute: '#625652',
    wine: '#C2405C',
    line: '#EAD5DC',
  },
};

export function getTemplateByKey(key: TemplateKey): TemplateConfig {
  return TEMPLATES.find((t) => t.key === key) ?? TEMPLATES[0];
}
