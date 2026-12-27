export interface Line {
  /** Whether news arrives right away */
  up: () => boolean
  send: () => void
  stop: () => void
}
export interface OnlineOptions {
  /** Runs one of the database's functions */
  call: (name: string, args: Record<string, unknown>) => Promise<unknown>
  line?: (code: string, onNews: () => void) => Line
  /** The match in the address, or null to set up a new one */
  code: string | null
  /** The full address of a match */
  link: (code: string) => string
  /** Goes to a match, or to setting up a new one */
  open: (code: string | null) => void
  /** Goes to the game against the computer */
  solo: () => void
  title?: (text: string) => void
  track?: (event: string, kind: string) => void
}
export function startOnline(root: HTMLElement, options: OnlineOptions): { stop: () => void }
