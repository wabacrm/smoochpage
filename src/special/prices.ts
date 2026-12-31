// What each gift costs, in rupees, for showing on the page. The server sets the amount that is charged
// (SPECIAL_GIFTS in public/api/lib/special_orders.php); tests/special_checkout_test.php keeps the two equal.
export const prices={
  'new-year-story':99,
  'birthday-island':149,
  'maan-jao-rooftop':99,
  'thank-you-khat':29,
  'rose-for-her':19,
  'your-eyes':29,
  'love-photo':19,
  'best-friend':19,
  'photo-mosaic':29,
  'love-video':29
} as const
export type Product=keyof typeof prices
export const roadTrip=50
