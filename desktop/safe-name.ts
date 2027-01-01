/** A suggested file name from the page, with anything that could point elsewhere taken out. */
export function safeName(name: string): string {
  const last = name.split(/[/\\]/).pop() ?? ''
  return last.replace(/[\p{Cc}\p{Cf}<>:"|?*]/gu, '').replace(/^[.\s]+/, '').slice(0, 120) || 'saree'
}
