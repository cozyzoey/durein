export function trackKeyboardInset(target: HTMLElement, getLayoutHeight: () => number) {
  const viewport = window.visualViewport
  if (!viewport) return

  function update() {
    if (!viewport || viewport.scale > 1.01) return
    const inset = Math.max(0, Math.round(getLayoutHeight() - viewport.offsetTop - viewport.height))
    target.style.setProperty('--keyboard-inset', `${inset}px`)
    target.style.setProperty('--visible-height', `${Math.round(viewport.height)}px`)
  }

  update()
  viewport.addEventListener('resize', update)
  viewport.addEventListener('scroll', update)
  return () => {
    viewport.removeEventListener('resize', update)
    viewport.removeEventListener('scroll', update)
  }
}
