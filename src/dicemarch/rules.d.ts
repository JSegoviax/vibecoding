export interface Rule {
  /** An SVG drawing, as HTML */
  icon: string
  title: string
  text: string
}
import type { Ruleset } from './rulesets.js'
export function rulesFor(set?: Ruleset, death?: boolean): Rule[]
export function cardRules(set: Ruleset): Rule[]
/** The two sets of rules and the two ways to end a match */
export const WAYS: Rule[]
/** What's different with friends */
export const ONLINE_RULES: Rule[]
export function listHtml(rules: Rule[]): string
