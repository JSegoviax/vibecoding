export interface Rule {
  /** An SVG drawing, as HTML */
  icon: string
  title: string
  text: string
}
export function rulesFor(mode: 'boom' | 'classic'): Rule[]
export function listHtml(rules: Rule[]): string
