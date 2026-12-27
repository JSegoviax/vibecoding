/**
 * Works out which try at Dicemarch's daily island each day uses, for src/dicemarch/picks.js.
 * Prints one digit a day. Only needed when map making or shapes change, or when the list runs
 * out in December 2029. Never change the digit of a day that has been played.
 *
 * usage: node scripts/dicemarch-picks.mjs FIRST COUNT   (0 is December 26, 2026)
 */
import { dayIndex, fromIndex } from '../src/daily/day.js'
import { dailyMap, FIRST_DAY } from '../src/dicemarch/game.js'
import { readsWell } from '../src/dicemarch/shape.js'

const [first, count] = process.argv.slice(2).map(Number)
let out = ''
for (let i = first; i < first + count; i++) {
  const day = fromIndex(dayIndex(FIRST_DAY) + i)
  let t = 0
  while (t < 9 && !readsWell(dailyMap(day, undefined, t))) t++
  out += t
}
console.log(out)
