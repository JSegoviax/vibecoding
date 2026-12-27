export interface Rule {
  /** An SVG drawing, as HTML */
  icon: string
  title: string
  text: string
}
export const RULES: Rule[]
export const CARD_RULES: Rule[]
export function listHtml(rules: Rule[]): string
