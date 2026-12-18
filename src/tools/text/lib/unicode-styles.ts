/**
 * Unicode text styles.
 *
 * Each style is a map from a character to its decorated form. Only the
 * characters that have a well-known mapping are converted, so anything the
 * tables do not cover is left exactly as it was typed.
 */

/** The styles the formatter offers. */
export type UnicodeStyle =
  | 'bold'
  | 'italic'
  | 'boldItalic'
  | 'monospace'
  | 'strikethrough'
  | 'underline'
  | 'doubleUnderline'
  | 'smallCaps'
  | 'circled'
  | 'parenthesised'
  | 'squared'
  | 'fullwidth'
  | 'superscript'
  | 'subscript'
  | 'upsideDown'
  | 'mirrored'
  | 'braille'
  | 'regionalIndicator'

export interface UnicodeStyleInfo {
  value: UnicodeStyle
  label: string
  hint: string
  /** Whether the style can be undone, and by which style. */
  reverse?: UnicodeStyle
}

export const UNICODE_STYLES: UnicodeStyleInfo[] = [
  { value: 'bold', label: 'Bold', hint: 'Mathematical bold letters' },
  { value: 'italic', label: 'Italic', hint: 'Mathematical italic letters' },
  { value: 'boldItalic', label: 'Bold italic', hint: 'Mathematical bold italic letters' },
  { value: 'monospace', label: 'Monospace', hint: 'Fixed-width code letters' },
  { value: 'strikethrough', label: 'Strikethrough', hint: 'Struck-through letters' },
  { value: 'underline', label: 'Underline', hint: 'Single underline' },
  { value: 'doubleUnderline', label: 'Double underline', hint: 'Double underline' },
  { value: 'smallCaps', label: 'Small caps', hint: 'Raised capital letters' },
  { value: 'circled', label: 'Circled', hint: 'Letters in a circle' },
  { value: 'parenthesised', label: 'Parenthesised', hint: 'Letters in brackets' },
  { value: 'squared', label: 'Squared', hint: 'Letters in a square' },
  { value: 'fullwidth', label: 'Full width', hint: 'Wide characters' },
  { value: 'superscript', label: 'Superscript', hint: 'Raised small letters' },
  { value: 'subscript', label: 'Subscript', hint: 'Lowered small letters' },
  { value: 'upsideDown', label: 'Upside down', hint: 'Turned through 180 degrees' },
  { value: 'mirrored', label: 'Mirrored', hint: 'Reversed left to right' },
  { value: 'braille', label: 'Braille', hint: 'Braille dot patterns' },
  { value: 'regionalIndicator', label: 'Regional indicator', hint: 'Letter-like flag symbols' },
]

const BOLD: Record<string, string> = {
  a: '𝐚', b: '𝐛', c: '𝐜', d: '𝐝', e: '𝐞', f: '𝐟', g: '𝐠', h: '𝐡', i: '𝐢', j: '𝐣', k: '𝐤', l: '𝐥',
  m: '𝐦', n: '𝐧', o: '𝐨', p: '𝐩', q: '𝐪', r: '𝐫', s: '𝐬', t: '𝐭', u: '𝐮', v: '𝐯', w: '𝐰', x: '𝐱',
  y: '𝐲', z: '𝐳',
  A: '𝐀', B: '𝐁', C: '𝐂', D: '𝐃', E: '𝐄', F: '𝐅', G: '𝐆', H: '𝐇', I: '𝐈', J: '𝐉', K: '𝐊', L: '𝐋',
  M: '𝐌', N: '𝐍', O: '𝐎', P: '𝐏', Q: '𝐐', R: '𝐑', S: '𝐒', T: '𝐓', U: '𝐔', V: '𝐕', W: '𝐖', X: '𝐗',
  Y: '𝐘', Z: '𝐙',
  0: '𝟎', 1: '𝟏', 2: '𝟐', 3: '𝟑', 4: '𝟒', 5: '𝟓', 6: '𝟔', 7: '𝟕', 8: '𝟖', 9: '𝟗',
}

const ITALIC: Record<string, string> = {
  a: '𝑎', b: '𝑏', c: '𝑐', d: '𝑑', e: '𝑒', f: '𝑓', g: '𝑔', h: 'ℎ', i: '𝑖', j: '𝑗', k: '𝑘', l: '𝑙',
  m: '𝑚', n: '𝑛', o: '𝑜', p: '𝑝', q: '𝑞', r: '𝑟', s: '𝑠', t: '𝑡', u: '𝑢', v: '𝑣', w: '𝑤', x: '𝑥',
  y: '𝑦', z: '𝑧',
  A: '𝐴', B: '𝐵', C: '𝐶', D: '𝐷', E: '𝐸', F: '𝐹', G: '𝐺', H: '𝐻', I: '𝐼', J: '𝐽', K: '𝐾', L: '𝐿',
  M: '𝑀', N: '𝑁', O: '𝑂', P: '𝑃', Q: '𝑄', R: '𝑅', S: '𝑆', T: '𝑇', U: '𝑈', V: '𝑉', W: '𝑊', X: '𝑋',
  Y: '𝑌', Z: '𝑍',
}

const BOLD_ITALIC: Record<string, string> = {
  a: '𝒂', b: '𝒃', c: '𝒄', d: '𝒅', e: '𝒆', f: '𝒇', g: '𝒈', h: '𝒉', i: '𝒊', j: '𝒋', k: '𝒌', l: '𝒍',
  m: '𝒎', n: '𝒏', o: '𝒐', p: '𝒑', q: '𝒒', r: '𝒓', s: '𝒔', t: '𝒕', u: '𝒖', v: '𝒗', w: '𝒘', x: '𝒙',
  y: '𝒚', z: '𝒛',
  A: '𝑨', B: '𝑩', C: '𝑪', D: '𝑫', E: '𝑬', F: '𝑭', G: '𝑮', H: '𝑯', I: '𝑰', J: '𝑱', K: '𝑲', L: '𝑳',
  M: '𝑴', N: '𝑵', O: '𝑶', P: '𝑷', Q: '𝑹', R: '𝑺', S: '𝑺', T: '𝑻', U: '𝑼', V: '𝑽', W: '𝑾', X: '𝑿',
  Y: '𝒀', Z: '𝒁',
}

const MONOSPACE: Record<string, string> = {
  a: '𝚊', b: '𝚋', c: '𝚌', d: '𝚍', e: '𝚎', f: '𝚏', g: '𝚐', h: '𝚑', i: '𝚒', j: '𝚓', k: '𝚔', l: '𝚕',
  m: '𝚖', n: '𝚗', o: '𝚘', p: '𝚙', q: '𝚚', r: '𝚛', s: '𝚜', t: '𝚝', u: '𝚞', v: '𝚟', w: '𝚠', x: '𝚡',
  y: '𝚢', z: '𝚣',
  A: '𝙰', B: '𝙱', C: '𝙲', D: '𝙳', E: '𝙴', F: '𝙵', G: '𝙶', H: '𝙷', I: '𝙸', J: '𝙹', K: '𝙺', L: '𝙻',
  M: '𝙼', N: '𝙽', O: '𝙾', P: '𝙿', Q: 'Ｑ', R: '𝚁', S: '𝚂', T: '𝚃', U: '𝚄', V: '𝚅', W: '𝚆', X: '𝚇',
  Y: '𝚈', Z: '𝚉',
  0: '𝟢', 1: '𝟣', 2: '𝟤', 3: '𝟥', 4: '𝟦', 5: '𝟧', 6: '𝟨', 7: '𝟩', 8: '𝟪', 9: '𝟫',
  '.': '․', ',': '‚', '?': '?', '!': '!', '-': '‐', ':': '꞉', ';': '؛', '(': '⎛', ')': '⎞',
  '[': '⎡', ']': '⎤', '{': '⎧', '}': '⎭', '<': '〈', '>': '〉', '=': '꞊', '/': '／', '\\': '＼',
  '_': '＿', '+': '＋',
}

const STRIKETHROUGH: Record<string, string> = {
  a: '̶a̶', b: '̶b̶', c: '̶c̶', d: '̶d̶', e: '̶e̶', f: '̶f̶', g: '̶g̶', h: '̶h̶', i: '̶i̶', j: '̶j̶',
  k: '̶k̶', l: '̶l̶', m: '̶m̶', n: '̶n̶', o: '̶o̶', p: '̶p̶', q: '̶q̶', r: '̶r̶', s: '̶s̶', t: '̶t̶',
  u: '̶u̶', v: '̶v̶', w: '̶w̶', x: '̶x̶', y: '̶y̶', z: '̶z̶',
  A: '̶A̶', B: '̶B̶', C: '̶C̶', D: '̶D̶', E: '̶E̶', F: '̶F̶', G: '̶G̶', H: '̶H̶', I: '̶I̶', J: '̶J̶',
  K: '̶K̶', L: '̶L̶', M: '̶M̶', N: '̶N̶', O: '̶O̶', P: '̶P̶', Q: '̶Q̶', R: '̶R̶', S: '̶S̶', T: '̶T̶',
  U: '̶U̶', V: '̶V̶', W: '̶W̶', X: '̶X̶', Y: '̶Y̶', Z: '̶Z̶',
}

const UNDERLINE: Record<string, string> = {
  a: 'a̲', b: 'b̲', c: 'c̲', d: 'd̲', e: 'e̲', f: 'f̲', g: 'g̲', h: 'h̲', i: 'i̲', j: 'j̲', k: 'k̲', l: 'l̲',
  m: 'm̲', n: 'n̲', o: 'o̲', p: 'p̲', q: 'q̲', r: 'r̲', s: 's̲', t: 't̲', u: 'u̲', v: 'v̲', w: 'w̲', x: 'x̲',
  y: 'y̲', z: 'z̲',
  A: 'A̲', B: 'B̲', C: 'C̲', D: 'D̲', E: 'E̲', F: 'F̲', G: 'G̲', H: 'H̲', I: 'I̲', J: 'J̲', K: 'K̲', L: 'L̲',
  M: 'M̲', N: 'N̲', O: 'O̲', P: 'P̲', Q: 'Q̲', R: 'R̲', S: 'S̲', T: 'T̲', U: 'U̲', V: 'V̲', W: 'W̲', X: 'X̲',
  Y: 'Y̲', Z: 'Z̲',
  ' ': '̲', '!': '!̲', '?': '?̲', '.': '.̲', ',': ',̲', ':': ':̲', ';': ';̲', '-': '-̲', _: '_̲',
}

const DOUBLE_UNDERLINE: Record<string, string> = {
  a: 'a̳', b: 'b̳', c: 'c̳', d: 'd̳', e: 'e̳', f: 'f̳', g: 'g̳', h: 'h̳', i: 'i̳', j: 'j̳', k: 'k̳', l: 'l̳',
  m: 'm̳', n: 'n̳', o: 'o̳', p: 'p̳', q: 'q̳', r: 'r̳', s: 's̳', t: 't̳', u: 'u̳', v: 'v̳', w: 'w̳', x: 'x̳',
  y: 'y̳', z: 'z̳',
  A: 'A̳', B: 'B̳', C: 'C̳', D: 'D̳', E: 'E̳', F: 'F̳', G: 'G̳', H: 'H̳', I: 'I̳', J: 'J̳', K: 'K̳', L: 'L̳',
  M: 'M̳', N: 'N̳', O: 'O̳', P: 'P̳', Q: 'Q̳', R: 'R̳', S: 'S̳', T: 'T̳', U: 'U̳', V: 'V̳', W: 'W̳', X: 'X̳',
  Y: 'Y̳', Z: 'Z̳',
}

const SMALL_CAPS: Record<string, string> = {
  a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ',
  m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 's', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x',
  y: 'ʏ', z: 'ᴢ',
}

const CIRCLED: Record<string, string> = {
  a: 'ⓐ', b: 'ⓑ', c: 'ⓒ', d: 'ⓓ', e: 'ⓔ', f: 'ⓕ', g: 'ⓖ', h: 'ⓗ', i: 'ⓘ', j: 'ⓙ', k: 'ⓚ', l: 'ⓛ',
  m: 'ⓜ', n: 'ⓝ', o: 'ⓞ', p: 'ⓟ', q: 'ⓠ', r: 'ⓡ', s: 'ⓢ', t: 'ⓣ', u: 'ⓤ', v: 'ⓥ', w: 'ⓦ', x: 'ⓧ',
  y: 'ⓨ', z: 'ⓩ',
  A: 'Ⓐ', B: 'Ⓑ', C: 'Ⓒ', D: 'Ⓓ', E: 'Ⓔ', F: 'Ⓕ', G: 'Ⓖ', H: 'Ⓗ', I: 'Ⓘ', J: 'Ⓙ', K: 'Ⓚ', L: 'Ⓛ',
  M: 'Ⓜ️', N: 'Ⓝ', O: 'Ⓞ', P: 'Ⓟ', Q: 'Ⓠ', R: 'Ⓡ', S: 'Ⓢ', T: 'Ⓣ', U: 'Ⓤ', V: 'Ⓥ', W: 'Ⓦ', X: 'Ⓧ',
  Y: 'Ⓨ', Z: 'Ⓩ',
  1: '①', 2: '②', 3: '③', 4: '④', 5: '⑤', 6: '⑥', 7: '⑦', 8: '⑧', 9: '⑨', 0: '⓿',
}

const PARENTHESISED: Record<string, string> = {
  a: '⒜', b: '⒝', c: '⒞', d: '⒟', e: '⒠', f: '⒡', g: '⒢', h: '⒣', i: '⒤', j: '⒥', k: '⒦', l: '⒧',
  m: '⒨', n: '⒩', o: '⒪', p: '⒫', q: '⒬', r: '⒭', s: '⒮', t: '⒯', u: '⒰', v: '⒱', w: '⒲', x: '⒳',
  y: '⒴', z: '⒵',
  A: 'Ⓐ', B: 'Ⓑ', C: 'Ⓒ', D: 'Ⓓ', E: 'Ⓔ', F: 'Ⓕ', G: 'Ⓖ', H: 'Ⓗ', I: 'Ⓘ', J: 'Ⓙ', K: 'Ⓚ', L: 'Ⓛ',
  M: 'Ⓜ️', N: 'Ⓝ', O: 'Ⓞ', P: 'Ⓟ', Q: 'Ⓠ', R: 'Ⓡ', S: 'Ⓢ', T: 'Ⓣ', U: 'Ⓤ', V: 'Ⓥ', W: 'Ⓦ', X: 'Ⓧ',
  Y: 'Ⓨ', Z: 'Ⓩ',
  1: '⑴', 2: '⑵', 3: '⑶', 4: '⑷', 5: '⑸', 6: '⑹', 7: '⑺', 8: '⑻', 9: '⑼', 0: '⑽',
}

const SQUARED: Record<string, string> = {
  a: '🅐', b: '🅑', c: '🅒', d: '🅓', e: '🅔', f: '🅕', g: '🅖', h: '🅗', i: '🅘', j: '🅙', k: '🅚', l: '🅛',
  m: '🅜', n: '🅝', o: '🅞', p: '🅟', q: '🅠', r: '🅡', s: '🅢', t: '🅣', u: '🅤', v: '🅥', w: '🅦', x: '🅧',
  y: '🅨', z: '🅩',
  A: '🅐', B: '🅑', C: '🅒', D: '🅓', E: '🅔', F: '🅕', G: '🅖', H: '🅗', I: '🅘', J: '🅙', K: '🅚', L: '🅛',
  M: '🅜', N: '🅝', O: '🅞', P: '🅟', Q: '🅠', R: '🅡', S: '🅢', T: '🅣', U: '🅤', V: '🅥', W: '🅦', X: '🅧',
  Y: '🅨', Z: '🅩',
}

const FULLWIDTH: Record<string, string> = {
  '!': '！', '"': '＂', '#': '＃', $: '＄', '%': '％', '&': '＆', "'": '＇', '(': '（', ')': '）', '*': '＊',
  '+': '＋', ',': '，', '-': '－', '.': '．', '/': '／',
  0: '０', 1: '１', 2: '２', 3: '３', 4: '４', 5: '５', 6: '６', 7: '７', 8: '８', 9: '９',
  ':': '：', ';': '；', '<': '＜', '=': '＝', '>': '＞', '?': '？', '@': '＠',
  A: 'Ａ', B: 'Ｂ', C: 'Ｃ', D: 'Ｄ', E: 'Ｅ', F: 'Ｆ', G: 'Ｇ', H: 'Ｈ', I: 'Ｉ', J: 'Ｊ', K: 'Ｋ', L: 'Ｌ',
  M: 'Ｍ', N: 'Ｎ', O: 'Ｏ', P: 'Ｐ', Q: 'Ｑ', R: 'Ｒ', S: 'Ｓ', T: 'Ｔ', U: 'Ｕ', V: 'Ｖ', W: 'Ｗ', X: 'Ｘ',
  Y: 'Ｙ', Z: 'Ｚ',
  '[': '［', '\\': '＼', ']': '］', '^': '＾', _: '＿', '`': '｀',
  a: 'ａ', b: 'ｂ', c: 'ｃ', d: 'ｄ', e: 'ｅ', f: 'ｆ', g: 'ｇ', h: 'ｈ', i: 'ｉ', j: 'ｊ', k: 'ｋ', l: 'ｌ',
  m: 'ｍ', n: 'ｎ', o: 'ｏ', p: 'ｐ', q: 'ｑ', r: 'ｒ', s: 'ｓ', t: 'ｔ', u: 'ｕ', v: 'ｖ', w: 'ｗ', x: 'ｘ',
  y: 'ｙ', z: 'ｚ',
  '{': '｛', '|': '｜', '}': '｝', '~': '～',
}

const SUPERSCRIPT: Record<string, string> = {
  a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ',
  m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', q: 'ᑫ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ',
  y: 'ʸ', z: 'ᶻ',
  A: 'ᴬ', B: 'ᴮ', C: 'ᶜ', D: 'ᴰ', E: 'ᴱ', F: 'ᶠ', G: 'ᴳ', H: 'ᴴ', I: 'ᴵ', J: 'ᴶ', K: 'ᴷ', L: 'ᴸ',
  M: 'ᴹ', N: 'ᴺ', O: 'ᴼ', P: 'ᴾ', Q: 'Q', R: 'ᴿ', S: 'ˢ', T: 'ᵀ', U: 'ᵁ', V: 'ⱽ', W: 'ᵂ', X: 'ˣ',
  Y: 'ʸ', Z: 'ᶻ',
  0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾',
}

const SUBSCRIPT: Record<string, string> = {
  a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ',
  s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
  0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉',
  '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
}

const UPSIDE_DOWN: Record<string, string> = {
  a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l',
  m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x',
  y: 'ʎ', z: 'z',
  A: '∀', B: 'q', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'Ⅎ', G: 'פ', H: 'H', I: 'I', J: 'ſ', K: 'ʞ', L: '˥',
  M: 'W', N: 'N', O: 'O', P: 'Ԁ', Q: 'Q', R: 'ᴚ', S: 'S', T: '⊥', U: '∩', V: 'Λ', W: 'M', X: 'X',
  Y: '⅄', Z: 'Z',
  0: '0', 1: 'Ɩ', 2: 'ᄅ', 3: 'Ɛ', 4: 'ㄣ', 5: 'ϛ', 6: '9', 7: 'ㄥ', 8: '8', 9: '6',
  '.': '˙', ',': "'", "'": ',', '"': '„', '`': ',', '?': '¿', '!': '¡', '[': ']', ']': '[', '(': ')',
  ')': '(', '{': '}', '}': '{', '<': '>', '>': '<', '&': '⅋', '_': '‾',
  '⁄': '⁄',
}

/** The mirror-image table — the same letters, reflected. */
const MIRRORED: Record<string, string> = {
  a: 'ɒ', b: 'd', c: 'ɔ', d: 'b', e: 'ɘ', f: 'ꟻ', g: 'ƃ', h: 'ɥ', i: 'i', j: 'ɿ', k: 'ʞ', l: 'l',
  m: 'ɯ', n: 'n', o: 'o', p: 'q', q: 'p', r: 'ɿ', s: 's', t: 't', u: 'u', v: 'ʌ', w: 'ʍ', x: 'x',
  y: 'ʏ', z: 'z',
  A: 'A', B: 'ᗺ', C: 'Ɔ', D: 'ᗡ', E: 'Ǝ', F: 'ꟻ', G: 'ꓨ', H: 'H', I: 'I', J: 'ſ', K: 'ʞ', L: '˥',
  M: 'M', N: 'И', O: 'O', P: 'ꟼ', Q: 'Q', R: 'Я', S: 'Ƨ', T: 'T', U: 'U', V: 'V', W: 'W', X: 'X',
  Y: 'Y', Z: 'Z',
  '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<',
}

const BRAILLE: Record<string, string> = {
  a: '⠁', b: '⠃', c: '⠉', d: '⠙', e: '⠑', f: '⠋', g: '⠛', h: '⠓', i: '⠊', j: '⠚', k: '⠅', l: '⠇',
  m: '⠍', n: '⠝', o: '⠕', p: '⠏', q: '⠟', r: '⠗', s: '⠎', t: '⠞', u: '⠥', v: '⠧', w: '⠺', x: '⠭',
  y: '⠽', z: '⠵',
}

const REGIONAL: Record<string, string> = {
  a: '🇦', b: '🇧', c: '🇨', d: '🇩', e: '🇪', f: '🇫', g: '🇬', h: '🇭', i: '🇮', j: '🇯', k: '🇰', l: '🇱',
  m: '🇲', n: '🇳', o: '🇮', p: '🇵', q: '🇶', r: '🇷', s: '🇸', t: '🇹', u: '🇺', v: '🇻', w: '🇼', x: '🇽',
  y: '🇾', z: '🇿',
}

/** The table used for each style. */
const TABLES: Record<UnicodeStyle, Record<string, string>> = {
  bold: BOLD,
  italic: ITALIC,
  boldItalic: BOLD_ITALIC,
  monospace: MONOSPACE,
  strikethrough: STRIKETHROUGH,
  underline: UNDERLINE,
  doubleUnderline: DOUBLE_UNDERLINE,
  smallCaps: SMALL_CAPS,
  circled: CIRCLED,
  parenthesised: PARENTHESISED,
  squared: SQUARED,
  fullwidth: FULLWIDTH,
  superscript: SUPERSCRIPT,
  subscript: SUBSCRIPT,
  upsideDown: UPSIDE_DOWN,
  mirrored: MIRRORED,
  braille: BRAILLE,
  regionalIndicator: REGIONAL,
}

/**
 * Apply a style to a piece of text.
 *
 * Characters the table does not cover are left alone, so spaces and
 * punctuation survive.
 */
export function applyUnicodeStyle(text: string, style: UnicodeStyle): string {
  const table = TABLES[style]
  if (!table) return text

  if (style === 'upsideDown') {
    // The whole string is turned, so the character order is reversed too.
    return [...text].reverse().map((char) => table[char] ?? char).join('')
  }

  return [...text].map((char) => table[char] ?? char).join('')
}

/**
 * Undo a style.
 *
 * The decorated characters are mapped back to their plain forms. Styles that
 * wrap a character (the strike-through and underline ones) are handled by
 * stripping the extra characters rather than by an exact lookup.
 */
export function removeUnicodeStyle(text: string, style: UnicodeStyle): string {
  if (style === 'strikethrough') {
    return text.replace(/̶/g, '')
  }
  if (style === 'underline') {
    return text.replace(/̲/g, '')
  }
  if (style === 'doubleUnderline') {
    return text.replace(/̳/g, '')
  }

  const table = TABLES[style]
  const reverse = new Map<string, string>()
  for (const [plain, decorated] of Object.entries(table)) {
    if (!reverse.has(decorated)) reverse.set(decorated, plain)
  }

  if (style === 'upsideDown') {
    return [...text].reverse().map((char) => reverse.get(char) ?? char).join('')
  }

  return [...text].map((char) => reverse.get(char) ?? char).join('')
}

/**
 * A map from a decorated string back to the plain character it came from.
 *
 * Only decorations that contain at least one non-ASCII character are listed.
 * A table entry such as the upside-down "l" produces plain ASCII, and adding
 * it here would rewrite ordinary text by mistake.
 */
const PLAIN_REVERSE = (() => {
  const map = new Map<string, string>()
  for (const style of Object.keys(TABLES) as UnicodeStyle[]) {
    for (const [plain, decorated] of Object.entries(TABLES[style])) {
      const codes = [...decorated].map((char) => char.codePointAt(0) ?? 0)
      if (!codes.some((code) => code > 0x7f)) continue
      if (!map.has(decorated)) map.set(decorated, plain)
    }
  }
  return map
})()

/** The decoration keys grouped by their first character, longest first. */
const PLAIN_REVERSE_BY_FIRST = (() => {
  const groups = new Map<string, string[]>()
  for (const key of PLAIN_REVERSE.keys()) {
    const first = [...key][0]
    const list = groups.get(first)
    if (list) list.push(key)
    else groups.set(first, [key])
  }
  for (const list of groups.values()) {
    list.sort((a, b) => [...b].length - [...a].length)
  }
  return groups
})()

/** Whether a character belongs in a plain sentence. */
function isPlainCharacter(char: string): boolean {
  const code = char.codePointAt(0) ?? 0
  if (code < 0x80) return true
  // Keep the characters that make up a normal sentence.
  return (
    char === '’' ||
    char === '‘' ||
    char === '“' ||
    char === '”' ||
    char === '–' ||
    char === '—' ||
    char === '…' ||
    char === '·' ||
    char === '°' ||
    char === '€' ||
    char === '£' ||
    char === '¥' ||
    char === '©' ||
    char === '®' ||
    char === '™' ||
    char === '×' ||
    char === '÷' ||
    char === '±' ||
    char === '§' ||
    char === '¶' ||
    char === '•' ||
    char === '»' ||
    char === '«' ||
    (code >= 0x2010 && code <= 0x203a)
  )
}

/**
 * The plain text behind a styled string.
 *
 * Used by the "strip the styling" button. Decorated characters are first
 * mapped back to the plain letter they came from, so bold text reads as
 * bold text rather than as a run of dropped letters. What is left is then
 * filtered down to plain letters, digits and common punctuation, so the
 * result is a best effort rather than an exact undo.
 */
export function stripToPlain(text: string): string {
  const chars = [...text]
  const out: string[] = []
  let index = 0

  while (index < chars.length) {
    // Try the longest decoration that starts here.
    let matched = false
    const candidates = PLAIN_REVERSE_BY_FIRST.get(chars[index]) ?? []
    for (const key of candidates) {
      const keyChars = [...key]
      if (keyChars.length > chars.length - index) continue
      let same = true
      for (let offset = 0; offset < keyChars.length; offset += 1) {
        if (chars[index + offset] !== keyChars[offset]) {
          same = false
          break
        }
      }
      if (!same) continue
      const plain = PLAIN_REVERSE.get(key) ?? ''
      if (isPlainCharacter(plain)) out.push(plain)
      index += keyChars.length
      matched = true
      break
    }
    if (matched) continue

    const char = chars[index]
    if (isPlainCharacter(char)) out.push(char)
    index += 1
  }

  return out.join('')
}

/** How many characters the style actually changed. */
export function countChanged(text: string, style: UnicodeStyle): number {
  const styled = applyUnicodeStyle(text, style)
  let changed = 0
  const plain = [...text]
  const decorated = [...styled]
  const length = Math.min(plain.length, decorated.length)
  for (let index = 0; index < length; index += 1) {
    if (plain[index] !== decorated[index]) changed += 1
  }
  return changed + Math.abs(decorated.length - plain.length)
}
