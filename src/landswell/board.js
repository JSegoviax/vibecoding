// The board: forty spaces on a square, eleven to a side. Prices climb from Los Angeles through
// Northern California to Orange County. No page code in here.
export const DISTRICTS = [
  { name: 'LA harbor', region: 'LA' },
  { name: 'Northeast LA', region: 'LA' },
  { name: 'Westside', region: 'LA' },
  { name: 'Up north', region: 'NC' },
  { name: 'Bay Area', region: 'NC' },
  { name: 'North OC', region: 'OC' },
  { name: 'Beach cities', region: 'OC' },
  { name: 'Gold coast', region: 'OC' },
];
const hood = (name, d, price) => ({ kind: 'hood', name, d, price });
const burger = { kind: 'burger', name: 'Quick Cali Burger', price: 220 };   // one in the middle of each side
const draw = (name) => ({ kind: 'draw', name, price: 160 });
const news = { kind: 'news', name: 'Headline' }, block = { kind: 'block', name: 'Block party' };
export const SPACES = [
  { kind: 'payday', name: 'Payday' },
  hood('San Pedro', 0, 90), block, hood('Long Beach', 0, 110),
  { kind: 'fee', name: 'Smog check', fee: 100 },
  burger,
  hood('Highland Park', 1, 140), news, hood('Eagle Rock', 1, 140), hood('Pasadena', 1, 160),
  { kind: 'jam', name: 'Traffic jam' },
  hood('Culver City', 2, 190), draw('The Backlot'), hood('Venice', 2, 190), hood('Santa Monica', 2, 210),
  burger,
  hood('Sacramento', 3, 240), block, hood('Santa Cruz', 3, 240), hood('San Jose', 3, 260),
  { kind: 'beach', name: 'Beach day' },
  hood('Oakland', 4, 290), news, hood('Berkeley', 4, 290), hood('San Francisco', 4, 310),
  burger,
  hood('Brea', 5, 340), hood('Fullerton', 5, 340), draw('The Pier'), hood('Orange', 5, 360),
  { kind: 'detour', name: 'Wrong exit' },
  hood('Huntington Beach', 6, 400), hood('San Clemente', 6, 400), block, hood('Dana Point', 6, 430),
  burger, news, hood('Laguna Beach', 7, 500),
  { kind: 'fee', name: 'Street sweeping', fee: 75 },
  hood('Newport Beach', 7, 560),
];
export const SIZE = SPACES.length;
export const LOTS = SPACES.map((s, i) => (s.price ? i : -1)).filter((i) => i >= 0);
export const JAM = 10;
export const BURGERS = LOTS.filter((i) => SPACES[i].kind === 'burger');
export const DRAWS = LOTS.filter((i) => SPACES[i].kind === 'draw');
export const inDistrict = DISTRICTS.map((_, d) => LOTS.filter((i) => SPACES[i].d === d));
