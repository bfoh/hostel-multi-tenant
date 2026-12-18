/** The bits of a DOM element this helper touches (so it can be tested without a browser). */
export interface InertNode {
  parentElement: InertNode | null
  children:      ArrayLike<InertNode>
  hasAttribute(name: string): boolean
  setAttribute(name: string, value: string): void
  removeAttribute(name: string): void
}

/**
 * Makes everything on the page except `el` (and its ancestors) inert: not
 * focusable, not clickable, hidden from screen readers. Used by full-window
 * layers such as the kiosk, which sit on top of the staff app, so Tab can't
 * land in the hidden app behind them. Stops at `stopAt` (normally
 * document.body). Returns an undo that clears only what it set.
 */
export function inertOthers(el: InertNode, stopAt?: InertNode | null): () => void {
  const changed: InertNode[] = []
  let node: InertNode = el
  while (node.parentElement && node !== stopAt) {
    const parent: InertNode = node.parentElement
    for (const sib of Array.from(parent.children)) {
      if (sib === node || sib.hasAttribute('inert')) continue
      sib.setAttribute('inert', '')
      changed.push(sib)
    }
    if (parent === stopAt) break
    node = parent
  }
  return () => { for (const n of changed) n.removeAttribute('inert') }
}
