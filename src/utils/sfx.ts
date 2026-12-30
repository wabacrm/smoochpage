export type Cue = 'paper'|'key'|'wax'|'pop'|'ping'|'tick'|'slap'|'shutter'|'chime'|'lock'|'stamp'|'heat'
  |'knock'|'creak'|'blow'|'burst'|'step'|'sparkle'|'bubble'|'whoosh'|'boing'|'giggle'|'type'|'fire'|'motor'
type Track = 'moonlit'|'terrace'|'island'
type Voice = {delay?:number, noise?:boolean, volume?:number, wave?:OscillatorType}

export function createSound(track: Track = 'moonlit') {
  let ctx: AudioContext | undefined
  let master: GainNode
  let music: HTMLAudioElement | undefined
  let noise: AudioBuffer | undefined
  let enabled = false

  function background(audio: AudioContext) {
    if (typeof Audio === 'undefined') return
    if (!music) {
      music = new Audio('/assets/gift-scenes/'+track+'.mp3')
      music.loop = true
      const volume = audio.createGain()
      // Level-match the three local masters before the shared mute gain.
      volume.gain.value = {moonlit:.93,terrace:.8,island:.31}[track]
      audio.createMediaElementSource(music).connect(volume).connect(master)
    }
    if (enabled) void music.play().catch(() => {})
    else music.pause()
  }
  // A phone in a pocket shouldn't keep playing.
  function onVisibility() {
    if (!ctx || !music) return
    if (document.hidden) music.pause()
    else if (enabled) void music.play().catch(() => {})
  }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisibility)

  function hiss(audio: AudioContext) {
    if (!noise) {
      noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
      const samples = noise.getChannelData(0)
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random()*2-1
    }
    return noise
  }

  function play(cue: Cue, heat = 0) {
    if (!ctx || !enabled) return
    const audio = ctx
    function hit(from: number, to: number, duration: number, {delay=0, noise: noisy=false, volume=.22, wave='sine'}: Voice = {}) {
      const start = audio.currentTime + delay
      const envelope = audio.createGain()
      envelope.gain.setValueAtTime(.001, start)
      envelope.gain.exponentialRampToValueAtTime(volume, start + Math.min(.005, duration/4))
      envelope.gain.exponentialRampToValueAtTime(.001, start + duration)
      envelope.connect(master)
      if (noisy) {
        const src = audio.createBufferSource(), filter = audio.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.setValueAtTime(from, start)
        filter.frequency.exponentialRampToValueAtTime(to, start + duration)
        src.buffer = hiss(audio)
        src.loop = true
        src.connect(filter).connect(envelope)
        src.start(start, Math.random()*.5)
        src.stop(start + duration)
      } else {
        const osc = audio.createOscillator()
        osc.type = wave
        osc.frequency.setValueAtTime(from, start)
        osc.frequency.exponentialRampToValueAtTime(to, start + duration)
        osc.connect(envelope)
        osc.start(start)
        osc.stop(start + duration)
      }
    }
    const air = (from: number, to: number, duration: number, volume = .22, delay = 0) => hit(from, to, duration, {noise:true, volume, delay})
    switch (cue) {
      case 'paper': air(900,5500,.22); air(3700,650,.27,.22,.085); break
      case 'wax': air(6100,800,.08,.65); air(3300,240,.13,.5,.052); hit(260,62,.17,{delay:.04}); break
      case 'lock': hit(170,75,.15); hit(1400,1200,.12,{delay:.07}); break
      case 'key': hit(1320,840,.068); air(4000,620,.04); break
      case 'pop': hit(300,1250,.12); break
      case 'ping': hit(1320,1320,.55); hit(2640,2640,.3,{volume:.07}); break
      case 'tick': hit(950,300,.04); break
      case 'type': air(2600,1500,.03,.09); break
      case 'slap': air(2500,220,.19,.6); hit(190,55,.16); break
      case 'shutter': air(3300,550,.08); air(1800,300,.12,.22,.09); break
      case 'stamp': hit(135,42,.21); air(800,200,.12); break
      case 'heat': hit(550+heat*660,630+heat*660,.29,{volume:.06}); break
      case 'chime': [660,830,990,1320].forEach((f,i) => hit(f,f,.74,{delay:i*.09,volume:.13})); break
      case 'knock': [0,.23,.46].forEach(delay => {hit(165,62,.14,{delay,volume:.5}); air(520,170,.05,.3,delay)}); break
      case 'creak': for (let i=0;i<9;i++) hit(210+i*19+i%2*34,250+i*15,.085,{delay:i*.07,volume:.045,wave:'sawtooth'}); air(420,900,.7,.05); break
      case 'blow': air(500,1900,.34,.3); air(1700,320,.5,.24,.28); break
      case 'burst': air(1900,300,.11,.7); hit(520,70,.13,{volume:.3}); air(5200,2500,.2,.09,.05); break
      case 'step': hit(105+Math.random()*24,58,.075,{volume:.12}); air(620,260,.045,.05); break
      case 'sparkle': for (let i=0;i<6;i++) {const f=1500+Math.random()*1900; hit(f,f*1.02,.34,{delay:i*.06,volume:.055})} break
      case 'bubble': for (let i=0;i<5;i++) hit(230+i*60,620+i*90,.1,{delay:i*.085+Math.random()*.03,volume:.11}); break
      case 'whoosh': air(420,2700,.17,.24); air(2500,480,.25,.18,.14); break
      case 'boing': for (let i=0;i<5;i++) hit(i%2?210:390,i%2?390:170,.085,{delay:i*.075,volume:.17/(1+i*.4),wave:'triangle'}); break
      case 'giggle': [0,1,2,3,4].forEach(i => hit(640+i%2*130-i*18,820+i%2*90-i*24,.075,{delay:i*.105,volume:.1,wave:'triangle'})); break
      case 'fire': for (let i=0;i<7;i++) air(1800+Math.random()*2600,700,.035,.15,i*.1+Math.random()*.06); break
      case 'motor': hit(68,112,.8,{volume:.13,wave:'sawtooth'}); hit(520,520,.11,{delay:.85,volume:.09,wave:'square'}); hit(520,520,.16,{delay:1.02,volume:.09,wave:'square'})
    }
  }
  return {
    play,
    toggle() {
      try {
        if (!ctx) {
          ctx = new AudioContext()
          master = ctx.createGain()
          master.connect(ctx.destination)
        }
        enabled = !enabled
        if (enabled) void ctx.resume().catch(() => {})
        master.gain.setTargetAtTime(enabled ? .65 : 0, ctx.currentTime, .016)
        background(ctx)
        play('ping')
      } catch { enabled = false }
      return enabled
    },
    close() {
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibility)
      music?.pause(); music = undefined
      void ctx?.close(); ctx = undefined; enabled = false
    }
  }
}
