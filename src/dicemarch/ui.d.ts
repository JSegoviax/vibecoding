export interface StartOptions {
  /** Added to the end of a shared result */
  link?: string
  /** Told when a match starts ('game_started') and ends ('game_finished', with the score) */
  track?: (event: string, kind: string, score?: number) => void
  /** Opens the page for playing with friends. Without it, the game doesn't offer that. */
  friends?: () => void
}
export function start(root: HTMLElement, options?: StartOptions): { stop: () => void }
