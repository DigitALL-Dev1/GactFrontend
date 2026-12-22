// Small event bus between pages and the shell (Ask GACT AI, GCOM point and take, floating Actions).
import { useEffect, useState } from 'react'

export interface PageAction { label: string; onClick?: () => void; to?: string; disabled?: boolean; reason?: string }
export interface PageActions { primary?: PageAction; secondary?: PageAction[]; escalate?: PageAction; /** Hide the floating Actions button on this screen. */ hideFloating?: boolean }

/** Opens Ask GACT AI with a question about the current screen. */
export function askAi(question: string) {
  window.dispatchEvent(new CustomEvent('gact:ask', { detail: question }))
}
/** Opens GCOM point and take with a subject taken from the screen. */
export function gcomTake(subject: string) {
  window.dispatchEvent(new CustomEvent('gact:gcom', { detail: subject }))
}

let current: PageActions = {}
const listeners = new Set<(a: PageActions) => void>()
export function setPageActions(a: PageActions) {
  current = a
  listeners.forEach((l) => l(a))
}
export function usePageActions() {
  const [a, setA] = useState(current)
  useEffect(() => { listeners.add(setA); return () => { listeners.delete(setA) } }, [])
  return a
}
