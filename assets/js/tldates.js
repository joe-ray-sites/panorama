/* Dates for the timeline's split-flap board, and one line on each movement.
   Written for this app; everything else on the timeline is lifted from the workbook.

   D: one row per mark, in the order of tldata.js: [qualifier, from, to, word]
   Years BC are negative. No qualifier = printed in the workbook (pp. 5, 83, 97, 98, 117, 125, 131, 136-138, 142, 150).
   'About' = worked out or a common estimate:
     Exodus 1446: Solomon began in 971 (p. 83), his 4th year is 966, and 1 Kings 6:1 puts the Exodus 480 years earlier.
     Patriarchs: 430 years before the Exodus (Ex. 12:40), with the ages at death printed on pp. 26-32.
     Joshua: 40 years in the wilderness (p. 46). Judges: 14th to 11th century (p. 78).
     Samuel: 1 Samuel covers 115 years (p. 83), ending with Saul's death in 1011.
     Acts: common dates that fit the workbook's 33 AD for the cross and 68 AD for Paul's death.
   'Before' = only a latest date can be given, from the ages in Genesis. */
const B = 'About', F = 'Before', _ = '';
export const D = [
  [_, 0, 0, 'BEFORE TIME'], ['In the', 0, 0, 'BEGINNING'], ['In the', 0, 0, 'BEGINNING'], [F, -4000], [F, -4000], [F, -2500], [F, -2200],
  [B, -2166, -1991], [B, -2066, -1886], [B, -2006, -1859], [B, -1915, -1805],
  [B, -1800, -1446], [B, -1526, -1406], [B, -1446], [B, -1446], [B, -1446], [B, -1446], [B, -1445], [B, -1445], [B, -1445], [B, -1445], [B, -1445, -1406], [B, -1406],
  [B, -1406], [B, -1406], [B, -1406], [B, -1406, -1400], [B, -1400], [B, -1375],
  [B, -1375], [B, -1375, -1051], [B, -1375, -1051], [B, -1375, -1051], [B, -1100],
  [B, -1126], [B, -1100, -1015], [_, -1051, -1011], [_, -1011, -971], [_, -971, -931], [_, -931],
  [_, -931], [_, -931, -910], [_, -931, -722], [_, -722], [_, -840, -415], [_, -931, -913], [_, -931, -586], [_, -586],
  [_, -605, -581], [_, -605, -539], [_, -539], [_, -516, -515],
  [_, -537, -515], [B, -458], [_, -444], [_, -520, -415], [B, -415], [_, -539, -332], [_, -332, -167], [_, -167, -63], [_, -63, 70], [B, -415, -5],
  [B, -6, -5], [_, -5, -4], [B, 29], [B, 29], [_, 29, 33], [_, 29, 33], [_, 29, 33], [_, 33], [_, 33], [_, 33], [_, 33], [_, 33], [_, 33], [_, 33], [_, 33],
  [_, 33], [_, 33], [B, 33, 35], [B, 35, 46], [B, 47, 62], [B, 47, 57], [B, 48, 95], [B, 60, 62],
  [_, 0, 0, 'TODAY'], [_, 0, 0, 'TODAY'], [_, 0, 0, 'YET TO COME'], [_, 0, 0, 'YET TO COME'], [_, 0, 0, '1000 YEARS'], [_, 0, 0, 'YET TO COME'], [_, 0, 0, 'YET TO COME'], [_, 0, 0, 'ETERNITY'], [_, 0, 0, 'YET TO COME']
];
/* Marks that share a place on the line get one stop: [x, row, name] */
export const SKIP = new Set([41, 42, 43, 44, 45, 46, 47, 82, 93]);
export const EXTRA = [[3191, [_, -931, -910], 'Jeroboam I, Rehoboam'], [3244, [_, -931, -586], 'Israel, Judah'], [3286, [_, -722, -586], 'Assyrian Captivity, Babylonian Captivity']];
/* the year to pass through while moving, where a mark's first year would run the count backwards */
export const TICK = { 52: -514, 30: -1300, 31: -1230, 32: -1160, 33: -1110, 34: -1105, 35: -1080, 49: -560, 55: -430, 57: -410, 60: -63, 61: -20, 66: 30, 67: 31, 68: 32, 80: 40, 81: 50, 83: 58 };
export const SUM = [
  'God creates a good world, people turn from Him, and nations scatter from Babel.',
  'God promises Abraham a land, a nation, and a blessing for the whole world.',
  'God frees Israel, gives them His word, and leads them through the wilderness.',
  'Joshua leads Israel into the land God promised to Abraham.',
  'Israel stops short of full obedience and falls into a cycle of sin and rescue.',
  'Israel asks for a king and gets three: Saul, then David, then Solomon.',
  'The kingdom splits: Israel in the north, Judah in the south. Both turn from God.',
  'Judah is carried off to Babylon for 70 years, but God does not forget them.',
  'A remnant returns to rebuild. Then the prophets fall silent for 400 years.',
  'Jesus, the promised King, teaches, heals, dies on a cross, and rises again.',
  'The Spirit comes at Pentecost, and the gospel goes from Jerusalem to the world.',
  'Christ returns, evil is judged, and God makes a new heaven and a new earth.'
];
export const era = y => y < 0 ? 'BC' : 'AD';
export const text = ([q, a, b, w]) => { if (w) return (q ? q + ' ' : '') + w.toLowerCase(); const s = b && era(a) !== era(b) ? `${-a} BC to ${b} AD` : b ? `${Math.abs(a)} to ${Math.abs(b)} ${era(b)}` : `${Math.abs(a)} ${era(a)}`; return q ? `${q} ${s}` : s; };
