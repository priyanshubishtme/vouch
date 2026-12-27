import { figures } from './figures.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = value => Math.max(0, Math.min(1, value))

// Each glyph is seven rows of six bits. Draw a single crisp outline per line.
const letters = {
  F: [63, 48, 48, 62, 48, 48, 48],
  L: [48, 48, 48, 48, 48, 48, 63],
  M: [51, 63, 63, 51, 51, 51, 51],
  R: [62, 51, 51, 62, 60, 54, 51],
  D: [60, 54, 51, 51, 51, 54, 60],
  V: [51, 51, 51, 51, 51, 30, 12],
  O: [30, 51, 51, 51, 51, 51, 30],
  U: [51, 51, 51, 51, 51, 51, 30],
  C: [30, 51, 48, 48, 48, 51, 30],
  H: [51, 51, 51, 63, 51, 51, 51],
  A: [12, 30, 51, 51, 63, 51, 51],
  I: [63, 12, 12, 12, 12, 12, 63],
  G: [30, 51, 48, 55, 51, 51, 30],
  E: [63, 48, 48, 62, 48, 48, 63],
  N: [51, 51, 59, 63, 55, 51, 51],
  T: [63, 12, 12, 12, 12, 12, 12]
}

class PixelType extends HTMLElement {
  connectedCallback() {
    let x = 0
    let path = ''
    for (const letter of this.textContent) {
      if (letter === ' ') {
        x += 3
        continue
      }
      letters[letter].forEach((row, y) => {
        for (let bit = 0; bit < 6; bit++) {
          if (row & (32 >> bit)) path += 'M' + (x + bit) + ' ' + y + 'h1v1h-1z'
        }
      })
      x += 7
    }
    this.innerHTML = `<svg aria-hidden="true" viewBox="0 0 ${x - 1} 7" shape-rendering="crispEdges">
      <path fill="currentColor" d="${path}"/>
    </svg>`
  }
}
customElements.define('pixel-type', PixelType)

class ClaimPrint extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <div class="paper">
        <strong><svg><use href="#mark"/></svg> Claim Card</strong>
        <div class="serial">№ 214788301</div>
        <div class="stub">Nominee verified <b>✓</b></div>
        <div class="stub">Account matched <b>✓</b></div>
        <div class="barcode"></div>
      </div>
      <div class="paper proof">
        <strong>Certificate</strong>
        <div class="serial">DC-214788301</div>
        <div class="writing"></div>
        <div class="stub">Signed digitally <b>✓</b></div>
      </div>
      <div class="stamp">REVIEWED</div>`
  }
}
customElements.define('claim-print', ClaimPrint)

const stage = document.querySelector('.stage')
const lines = document.querySelector('.lines')
const illustration = document.querySelector('claim-print')
const chapters = [...document.querySelectorAll('.steps article')]
chapters.forEach((chapter, index) => {
  const figure = document.createElement('div')
  figure.className = 'chapter-art'
  figure.setAttribute('aria-hidden', 'true')
  figure.innerHTML = figures[[0, 1, 4][index]]
  chapter.prepend(figure)
  const rail = document.createElement('button')
  rail.textContent = ['01  Cover', '02  Filing', '03  Decision'][index]
  rail.onclick = () => chapter.scrollIntoView({ block: 'center' })
  document.querySelector('.chapters').append(rail)
})

// Repeat the same irregular scan line
// pattern on every visit, including when the viewport is resized.
for (let i = 0; i < 52; i++) {
  const line = document.createElement('i')
  const length = Math.sin(i * 179) * .5 + .5
  const bend = Math.sin(i * .115) * 10
  line.style.width = (84 - i * .75 + bend + length * 12) + '%'
  line.style.setProperty('--gap', (length * 50 + 10) + 'px')
  lines.append(line)
}

function position() {
  const compact = innerWidth <= 760
  const offset = reduced.matches ? 0 : clamp(scrollY / innerHeight)
  stage.style.setProperty('--drift', offset * (compact ? 14 : 70) + 'px')
  stage.style.setProperty('--rise', -offset * (compact ? 36 : 120) + 'px')
  const active = chapters.findLastIndex(item => item.getBoundingClientRect().top < innerHeight * .58)
  const page = Math.max(active, 0)
  illustration.dataset.page = page
  document.querySelectorAll('.chapters button').forEach((button, i) => {
    button.setAttribute('aria-current', i === page ? 'step' : 'false')
  })
  document.querySelector('.sticky small').textContent = '0' + (page + 1) + ' / 03 · How it works'
  chapters.forEach((chapter, index) => chapter.classList.toggle('active', index === active))
}

let pending = false
function schedule() {
  if (pending) return
  pending = true
  requestAnimationFrame(() => {
    position()
    pending = false
  })
}
window.addEventListener('scroll', schedule, { passive: true })
window.addEventListener('resize', schedule)
reduced.addEventListener('change', schedule)
position()
