import type { MohitProductScreenshot } from './catalog';

// Real demo captures. A new template must supply its own shots or package gallery.
const scenes: Record<string, string> = {
  love: 'Connect the stars',
  loveos: 'Catch three hearts',
  bday: 'Blow out the candles',
  bestie: 'Bestie award',
  dinner: 'A table for two',
  diwali: 'Light five diyas',
  thanks: 'Find the hidden gift',
  membook: 'The first chapter',
  sorry: 'The anger meter',
  miss: 'Hold for a hug',
  cheer: 'Clear the clouds',
  starlight: 'Birthday reveal',
  boardexam: 'Exam rules',
  openwhen: 'Sealed letters',
  photopuzzle: 'The photo puzzle',
  missionmanana: 'Clear the storm',
  bdaycountdown: 'Daily surprises',
  dilsefm: 'Tune the radio',
  bestieworld: 'Favourite chapters',
  littleworld: 'Memory folder',
  ourlittleworld: 'Explore your world',
  supposedtobehere: 'Unsent drafts',
  makeyourown: 'The first page',
  nightoflights: 'Light a diya',
  oursong: 'Song dedication',
  dilsebook: 'The Sunday paper and chai menu',
  museum3d: 'Inside the gallery',
  christmas3d: 'The snowy 3D village',
  newyear3d: 'Midnight rooftop fireworks',
  album3d: 'First album spread',
  myhero: 'Award ceremony',
};

export function templateShots(key: string, title: string): MohitProductScreenshot[] {
  if (!Object.hasOwn(scenes, key)) return [];
  return ['Opening', scenes[key]].map((label, i) => ({
    src: '/screenshots/' + key + '/' + i + '.webp',
    step: String(i + 1),
    label,
    title: title + ' — ' + label,
    caption: label,
    sub: title,
  }));
}
