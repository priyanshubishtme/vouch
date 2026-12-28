import { figures } from './figures.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = value => Math.max(0, Math.min(1, value))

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
