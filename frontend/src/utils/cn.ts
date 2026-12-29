/** className 합치기 (false · null · undefined 는 뺀다) */
export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ')
}
