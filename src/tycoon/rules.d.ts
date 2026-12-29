export interface Rule {
  /** An SVG drawing, as HTML */
  icon: string
  title: string
  text: string
}
export function rulesFor(mode: 'boom' | 'classic'): Rule[]
/** Three pictures: dots filling up, the boom, the crash */
export function boomStrip(): string
export function listHtml(rules: Rule[]): string
