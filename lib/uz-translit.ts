// ============================================================
// UZBEK LATIN <-> CYRILLIC TRANSLITERATION (Stage 6.4)
// ============================================================

const CYR_TO_LAT: Record<string, string> = {
  А: 'A', а: 'a', Б: 'B', б: 'b', В: 'V', в: 'v', Г: 'G', г: 'g',
  Д: 'D', д: 'd', Е: 'E', е: 'e', Ё: 'Yo', ё: 'yo', Ж: 'J', ж: 'j',
  З: 'Z', з: 'z', И: 'I', и: 'i', Й: 'Y', й: 'y', К: 'K', к: 'k',
  Л: 'L', л: 'l', М: 'M', м: 'm', Н: 'N', н: 'n', О: 'O', о: 'o',
  П: 'P', п: 'p', Р: 'R', р: 'r', С: 'S', с: 's', Т: 'T', т: 't',
  У: 'U', у: 'u', Ф: 'F', ф: 'f', Х: 'X', х: 'x', Ц: 'Ts', ц: 'ts',
  Ч: 'Ch', ч: 'ch', Ш: 'Sh', ш: 'sh', Ъ: "'", ъ: "'", Ь: '', ь: '',
  Э: 'E', э: 'e', Ю: 'Yu', ю: 'yu', Я: 'Ya', я: 'ya',
  Ў: "O'", ў: "o'", Қ: 'Q', қ: 'q', Ғ: "G'", ғ: "g'", Ҳ: 'H', ҳ: 'h',
}

const LAT_DIGRAPHS: [RegExp, string][] = [
  [/O'|O‘|O`/g, 'Ў'], [/o'|o‘|o`/g, 'ў'],
  [/G'|G‘|G`/g, 'Ғ'], [/g'|g‘|g`/g, 'ғ'],
  [/SH|Sh/g, 'Ш'], [/sh/g, 'ш'],
  [/CH|Ch/g, 'Ч'], [/ch/g, 'ч'],
  [/YO|Yo/g, 'Ё'], [/yo/g, 'ё'],
  [/YU|Yu/g, 'Ю'], [/yu/g, 'ю'],
  [/YA|Ya/g, 'Я'], [/ya/g, 'я'],
  [/TS|Ts/g, 'Ц'], [/ts/g, 'ц'],
]

const LAT_SINGLE: Record<string, string> = {
  A: 'А', a: 'а', B: 'Б', b: 'б', D: 'Д', d: 'д', E: 'Е', e: 'е',
  F: 'Ф', f: 'ф', G: 'Г', g: 'г', H: 'Ҳ', h: 'ҳ', I: 'И', i: 'и',
  J: 'Ж', j: 'ж', K: 'К', k: 'к', L: 'Л', l: 'л', M: 'М', m: 'м',
  N: 'Н', n: 'н', O: 'О', o: 'о', P: 'П', p: 'п', Q: 'Қ', q: 'қ',
  R: 'Р', r: 'р', S: 'С', s: 'с', T: 'Т', t: 'т', U: 'У', u: 'у',
  V: 'В', v: 'в', X: 'Х', x: 'х', Y: 'Й', y: 'й', Z: 'З', z: 'з',
}

export function isCyrillic(text: string): boolean {
  return /[\u0400-\u04FF]/.test(text)
}

export function cyrillicToLatin(text: string): string {
  return text
    .split('')
    .map((ch) => CYR_TO_LAT[ch] ?? ch)
    .join('')
}

export function latinToCyrillic(text: string): string {
  let out = text
  for (const [re, rep] of LAT_DIGRAPHS) {
    out = out.replace(re, rep)
  }
  out = out.replace(/(^|\s)E/g, '$1Э').replace(/(^|\s)e/g, '$1э')
  return out
    .split('')
    .map((ch) => LAT_SINGLE[ch] ?? ch)
    .join('')
}

export function normalizeQueryToLatin(text: string): { latin: string; wasCyrillic: boolean } {
  const wasCyrillic = isCyrillic(text)
  return {
    latin: wasCyrillic ? cyrillicToLatin(text) : text,
    wasCyrillic,
  }
}

export function matchOutputScript(text: string, preferCyrillic: boolean): string {
  if (!preferCyrillic) return text
  return isCyrillic(text) ? text : latinToCyrillic(text)
}
