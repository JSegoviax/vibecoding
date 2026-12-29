// Headlines move the market. Block parties move your money, or you.
// `warm` is [district, dots]. Money is in thousands of dollars.
export const NEWS = [
  { text: 'A film crew falls in love with one street in Silver Lake, and stays all month.', warm: [[3, 2]] },
  { text: 'Perfect waves, all week, all of Orange County’s coast.', warm: [[5, 2]] },
  { text: 'The jacarandas bloom, and everyone drives to Pasadena to look at them.', warm: [[2, 2]] },
  { text: 'Snow in Julian. The whole county wants a cabin.', warm: [[0, 3]] },
  { text: 'The desert is covered in wildflowers. So is everyone’s feed.', warm: [[0, 2]] },
  { text: 'June gloom won’t lift. The whole coast cools a little.', warm: [[4, -1], [5, -1], [6, -1], [7, -1]] },
  { text: 'Someone finds free parking on the Westside. Word gets out.', warm: [[4, 2]] },
  { text: 'A new train stop opens downtown in Orange, a day early.', warm: [[1, 3]] },
  { text: 'The lane closure is over. It only took eleven years. North coast traffic moves again.', warm: [[6, 2]] },
  { text: 'Dolphins in the bay, every morning at eight. San Diego can’t stop talking about it.', warm: [[7, 2]] },
  { text: 'Buyers get nervous. Every boom has its bubble checked right now.', check: true },
  { text: 'A heat wave sends everyone to the water. The coast warms up.', warm: [[4, 1], [5, 1], [6, 1], [7, 1]] },
];
export const BLOCK = [
  { text: 'Your avocado tree finally has avocados.', cash: 50 },
  { text: 'A movie rents your driveway for the weekend.', cash: 100 },
  { text: 'A neighbor brings back the ladder, and two years of late fees.', cash: 25 },
  { text: 'You win the chili cook-off. Nobody saw it coming.', cash: 75 },
  { text: 'A letter about your lawn flamingos.', cash: -40 },
  { text: 'The surfboard rack was load-bearing.', cash: -75 },
  { text: 'It’s your potluck, and everybody chips in.', each: 30 },
  { text: 'You own a truck, so you help everyone move. Lunch is on you.', each: -25 },
  { text: 'New solar panels pay off.', perBuilding: 20 },
  { text: 'Every roof needs a look before the rain.', perBuilding: -20 },
  { text: 'You know a side street. Keep this and skip your next traffic jam.', pass: true },
  { text: 'All green lights. Drive straight to Payday.', to: 0 },
];
