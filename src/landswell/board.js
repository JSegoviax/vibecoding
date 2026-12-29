// The board: forty spaces on one loop. It starts in the San Diego backcountry, runs north inland
// to Los Angeles, turns at the top, and comes back down the coast. No page code in here.
export const DISTRICTS = [
  { name: 'Backcountry', county: 'SD' },
  { name: 'Central OC', county: 'OC' },
  { name: 'Northeast LA', county: 'LA' },
  { name: 'Central LA', county: 'LA' },
  { name: 'Westside', county: 'LA', coast: true },
  { name: 'OC coast', county: 'OC', coast: true },
  { name: 'North coast', county: 'SD', coast: true },
  { name: 'San Diego bay', county: 'SD', coast: true },
];
const hood = (name, d, price) => ({ kind: 'hood', name, d, price });
const road = (name) => ({ kind: 'road', name, price: 220 });
const draw = (name) => ({ kind: 'draw', name, price: 160 });
const news = { kind: 'news', name: 'Headline' }, block = { kind: 'block', name: 'Block party' };
export const SPACES = [
  { kind: 'payday', name: 'Payday' },
  hood('Borrego Springs', 0, 90), block, hood('Julian', 0, 110),
  { kind: 'fee', name: 'Smog check', fee: 100 },
  road('The 15'),
  hood('Santa Ana', 1, 140), news, hood('Orange', 1, 140), hood('Fullerton', 1, 160),
  { kind: 'jam', name: 'Traffic jam' },
  hood('Pasadena', 2, 190), draw('The Backlot'), hood('Eagle Rock', 2, 190), hood('Highland Park', 2, 210),
  road('The 101'),
  hood('Silver Lake', 3, 240), block, hood('Echo Park', 3, 240), hood('Koreatown', 3, 260),
  { kind: 'beach', name: 'Beach day' },
  hood('Culver City', 4, 290), news, hood('Venice', 4, 290), hood('Santa Monica', 4, 310),
  road('The 405'),
  hood('Huntington Beach', 5, 340), hood('Newport Beach', 5, 340), draw('The Pier'), hood('Laguna Beach', 5, 360),
  { kind: 'detour', name: 'Wrong exit' },
  hood('Oceanside', 6, 400), hood('Encinitas', 6, 400), block, hood('Del Mar', 6, 430),
  road('The 5'), news, hood('La Jolla', 7, 500),
  { kind: 'fee', name: 'Street sweeping', fee: 75 },
  hood('Coronado', 7, 560),
];
export const SIZE = SPACES.length;
export const LOTS = SPACES.map((s, i) => (s.price ? i : -1)).filter((i) => i >= 0);
export const JAM = 10;
export const ROADS = LOTS.filter((i) => SPACES[i].kind === 'road');
export const DRAWS = LOTS.filter((i) => SPACES[i].kind === 'draw');
export const inDistrict = DISTRICTS.map((_, d) => LOTS.filter((i) => SPACES[i].d === d));
