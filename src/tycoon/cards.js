// Headlines move the market. Block parties move your money, or you.
// `warm` is [district, dots]. Money is in thousands of dollars.
export const NEWS = [
  { text: 'A film crew comes to Santa Cruz for a day and stays all month.', warm: [[3, 2]] },
  { text: 'One very good restaurant opens in downtown Brea. Then four more.', warm: [[5, 2]] },
  { text: 'The jacarandas bloom, and everyone drives to the Westside to look at them.', warm: [[2, 2]] },
  { text: 'Whales off San Pedro, every morning at eight.', warm: [[0, 3]] },
  { text: 'A tall ship docks in Long Beach, and nobody wants it to leave.', warm: [[0, 2]] },
  { text: 'June gloom won’t lift. The Bay Area and Orange County cool a little.', warm: [[4, -1], [5, -1], [6, -1], [7, -1]] },
  { text: 'Someone finds free parking in San Francisco. Word gets out.', warm: [[4, 2]] },
  { text: 'A new train stop opens in Highland Park, a day early.', warm: [[1, 3]] },
  { text: 'The lane closure is over. It only took eleven years. The beach cities are moving again.', warm: [[6, 2]] },
  { text: 'Dolphins off Newport Beach. Nobody gets any work done.', warm: [[7, 2]] },
  { text: 'Buyers get nervous. Every boom has its bubble checked right now.', check: true },
  { text: 'A heat wave hits. The Bay Area and all of Orange County warm up.', warm: [[4, 1], [5, 1], [6, 1], [7, 1]] },
];
// Classic has no market to move, so its headlines send you places and cost or earn you money.
export const CLASSIC_NEWS = [
  { text: 'A film shoot needs extras in Newport Beach. Drive there.', to: 39 },
  { text: 'Your friend’s band sells out a hall in Berkeley. Drive there.', to: 23 },
  { text: 'Someone saves you a parking spot in Venice. Drive there before it’s gone.', to: 13 },
  { text: 'You smell onions. Drive on to the next Quick Cali Burger. If it has an owner, lunch costs double.', near: true },
  { text: 'Your phone is on the roof of the car, three spaces ago. Go back for it.', back: 3 },
  { text: 'The map app says it found a faster way. Go straight to the traffic jam.', jam: true },
  { text: 'All green lights. Drive straight to Payday.', to: 0 },
  { text: 'You find out where the rest of your street gets paid to park cars, and join in.', cash: 100 },
  { text: 'Your old concert posters turn out to be worth something.', cash: 150 },
  { text: 'You drove alone in the carpool lane. The mannequin didn’t count.', cash: -50 },
  { text: 'You lost the bet about the rain. Lunch for both rivals.', each: -50 },
  { text: 'Every building needs new paint before the open house.', perBuilding: -25 },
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
