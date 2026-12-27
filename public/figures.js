// Shared drawing primitives keep the six scenes consistent at any scale.
const ink = '#37233c'
const paper = '#fffdf5'
const linen = '#e9cedf'
const mint = '#addace'
const amber = '#ffca67'
const rose = '#ec98b9'

function rect(x, y, width, height, color = paper, radius = 8) {
  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${radius}" fill="${color}"/>`
}
function circle(x, y, r, color) {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`
}
function path(d, color = 'none') {
  return `<path d="${d}" fill="${color}"/>`
}
function text(x, y, label, size = 16) {
  return `<text x="${x}" y="${y}" stroke="none" fill="${ink}" font-size="${size}" font-weight="650">${label}</text>`
}
function group(transform, children, name = '') {
  return `<g transform="${transform}" class="${name}">${children}</g>`
}
function repeat(n, draw) {
  return Array.from({ length: n }, (_, i) => draw(i)).join('')
}
function tick(x, y, scale = 1) {
  return group(`translate(${x} ${y}) scale(${scale})`,
    circle(0, 0, 29, mint) + path('M-12 0l9 10 17-21'), 'mark')
}

const plant = group('translate(52 222)', `
  ${path('M27 68C22 37 5 29 0 24Q-6 58 27 68', mint)}
  ${path('M28 58Q27 22 43 3Q60 33 28 58', linen)}
  ${path('M27 74Q35 48 58 44Q54 75 27 74', mint)}
  ${path('M27 82L26 57M25 65L11 43M30 54L41 22M31 70L46 56')}
  ${path('M6 78H50L44 116H13Z', rose)}
  ${rect(3, 75, 50, 10, amber, 3)}`)

const bank = `
  ${rect(10, 58, 200, 133, paper, 0)}
  ${repeat(4, i => group('translate(' + (22 + i * 50) + ' 66)',
    rect(5, 0, 18, 116, linen, 0) + rect(0, 0, 28, 9, paper, 2) + rect(0, 108, 28, 9, paper, 2)))}
  ${rect(4, 48, 212, 16)}
  ${path('M-3 50L110 -9L223 50Z', linen)}
  ${circle(110, 27, 14, paper)}
  ${text(104, 34, '₹', 20)}
  ${rect(5, 185, 210, 12, linen, 2)}
  ${rect(-3, 197, 226, 11, paper, 2)}`

const signature = path('M0 25Q38-26 32 8T22 26Q54-5 43 22Q65 6 62 18T81 16L106 14')
const portrait = `
  ${circle(0, 0, 30, linen)}
  ${path('M-22 19Q0-12 22 19Q0 40-22 19', paper)}
  ${circle(0, -6, 12, amber)}`
const card = `
  ${rect(0, 0, 230, 144, paper, 14)}
  ${path('M0 43V14Q0 0 14 0H216Q230 0 230 14V43Z', mint)}
  ${text(17, 28, 'Claim Card', 20)}
  ${group('translate(48 92)', portrait)}
  ${text(94, 80, 'Meera Sharma')}
  ${text(94, 105, '•• 4821')}
  ${path('M94 122H170')}`

function scene(content, sunX, sky) {
  return `<svg viewBox="0 0 520 400" xmlns="http://www.w3.org/2000/svg"
    stroke="${ink}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <g stroke="none">
      ${path('M69 311Q10 243 69 137T258 44Q411 40 463 156T421 327Q263 390 69 311', sky)}
      ${circle(sunX, 105, 43, '#ffe0a4')}
      ${path('M41 310Q171 274 345 307T475 341H44Z', '#e0e6dc')}
    </g>
    ${path('M29 339H483M78 351H178M367 351H449')}
    ${path('M63 167H47M55 159V175M433 100H455M444 89V111M92 101L82 91M97 86V73')}
    ${content}
  </svg>`
}

const nomination = scene(`
  ${group('translate(122 86) scale(1.2)', bank)}
  ${plant}
  ${group('translate(217 183) rotate(3)', card, 'float')}
  ${tick(434, 309)}`, 367, '#edeae2')

const certificate = scene(`
  ${group('translate(141 56) rotate(-5 100 130)', `
    ${rect(0, 0, 211, 266, paper)}
    ${rect(12, 12, 187, 242, paper, 3)}
    ${text(32, 53, 'Death certificate', 18)}
    ${text(32, 83, 'Arjun Sharma')}
    ${path('M32 104H169M32 121H181M32 138H125M32 210H142')}
    ${group('translate(35 165)', signature, 'handwriting')}
    ${text(32, 233, 'Signed copy', 14)}`)}
  ${plant}
  ${group('translate(365 207)', `
    ${path('M36 39L99 105Q108 120 122 103L56 26Z', amber)}
    ${circle(0, 0, 68, linen)}
    ${circle(0, 0, 54, paper)}
    ${path('M-42-7Q-38-34-10-42')}
    ${tick(0, 0)}`, 'lens')}`, 330, '#e9e7e2')

const folder = scene(`
  ${path('M93 317V129Q93 114 108 114H208L237 139H404V317Z', '#e9b569')}
  ${['Policy', 'Nominee', 'Bank'].map((label, i) =>
    group('translate(' + (103 + i * 89) + ' ' + (90 - i * 19) + ') rotate(' + (i * 9 - 10) + ')',
      rect(0, 0, 125, 196, [linen, paper, mint][i]) +
      text(9, 35, label, 15) + path('M15 54H105M15 68H84M15 82H105'))).join('')}
  ${path('M91 324L68 174H446L420 324Z', amber)}
  ${rect(156, 218, 190, 51)}
  ${text(178, 251, 'Claim evidence', 20)}
  ${tick(404, 292, 1.35)}`, 132, '#dfeee7')

const calendar = scene(`
  ${rect(105, 87, 303, 238, paper, 19)}
  ${path('M105 155V106Q105 87 124 87H389Q408 87 408 106V155Z', rose)}
  ${repeat(5, i => rect(146 + 52 * i, 69, 12, 41, paper, 6))}
  ${text(163, 140, 'From the filing date', 19)}
  ${text(137, 221, '15', 54)}
  ${text(132, 255, 'Clean', 18)}
  ${text(282, 221, '45', 54)}
  ${text(247, 255, 'Investigation', 18)}
  ${path('M227 179V279')}
  ${text(138, 294, 'days')}
  ${text(298, 294, 'days')}
  ${circle(411, 284, 54, linen)}
  ${circle(411, 284, 44, paper)}
  ${path('M411 250V284L434 297')}
  ${plant}`, 355, '#f5e7d7')

const decision = scene(`
  ${circle(272, 116, 73, ink)}
  ${circle(334, 73, 28, ink)}
  ${path('M145 302Q144 187 233 171H292Q367 178 402 302Z', linen)}
  ${path('M230 175L263 251L303 172Z', paper)}
  ${path('M242 145V187L264 211L286 186V141', '#efb78d')}
  ${path('M214 108Q259 109 279 72Q288 101 313 106V128C305 196 221 189 214 126Z', '#f7c69d')}
  ${circle(239, 121, 16, paper)}
  ${circle(287, 121, 16, paper)}
  ${path('M255 119H271M239 121V125M287 121V125M255 151Q266 159 276 150')}
  ${rect(60, 296, 408, 42, amber, 4)}
  ${path('M153 303L314 302L347 329H172Z', paper)}
  ${path('M311 234L271 306L282 301L326 238Z', ink)}
  ${path('M366 280L324 258Q308 243 294 262L283 279Q292 299 315 289L357 306Z', '#efb78d')}
  ${group('translate(196 304) scale(.64)', signature)}
  ${group('translate(13 -2)', plant)}
  ${tick(402, 151)}`, 172, '#eae7df')

const settlement = scene(`
  ${group('translate(64 151) scale(.89)', bank)}
  ${path('M183 118Q239 39 325 103M306 106L325 103L322 82')}
  ${group('translate(301 120)', `
    ${rect(0, 0, 139, 216, ink, 20)}
    ${rect(7, 7, 125, 202, paper, 14)}
    ${path('M48 18H91M48 197H91')}
    ${tick(70, 71)}
    ${text(28, 129, 'Receipt', 22)}
    ${text(36, 160, '•• 4821')}`)}
  ${group('translate(250 80)', circle(0, 0, 33, amber) + text(-11, 12, '₹', 32), 'float')}`, 375, '#e4eee1')

export const figures = [nomination, certificate, folder, calendar, decision, settlement]
