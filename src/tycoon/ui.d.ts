export function start(
  root: HTMLElement,
  opts?: { link?: string; track?: (event: string, kind?: string, score?: number) => void },
): { stop: () => void }
