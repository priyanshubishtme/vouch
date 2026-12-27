const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const clamp = value => Math.max(0, Math.min(1, value))

// Each glyph is seven rows of six bits. Draw a single crisp outline per line.
const letters = {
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

// Screen-print the fur. The local darkness determines the thickness of
// each stripe. A soft highlight runs along the left side of the silhouette.
class PrintCat extends HTMLElement {
  async connectedCallback() {
    const source = new Image()
    source.src = './kitten.png'
    await source.decode()
    const size = 1254
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    ctx.drawImage(source, 0, 0, size, size)
    const pixels = ctx.getImageData(0, 0, size, size)
    const data = pixels.data
    const pitch = 19
    for (let y = 0; y < size; y++) {
      const edge = Math.abs((y % pitch) - 9) / 9
      for (let x = 0; x < size; x++) {
        const index = (y * size + x) * 4
        const shade = (255 - data[index]) / 255
        const light = clamp((x - 125 + y * .08) / 470)
        const density = clamp((shade - .045) * 1.85) * (.18 + light * .82)
        const stripe = clamp((density - edge) * 7 + .35)
        const ink = clamp(stripe * .46 + shade * .95 + Math.max(0, shade - .55))
        const tone = 251 - ink * 215
        data[index] = tone
        data[index + 1] = tone + ink * 33
        data[index + 2] = tone + ink * 75
        data[index + 3] = 255 * clamp((shade - .01) * 10)
      }
    }
    ctx.putImageData(pixels, 0, 0)
    this.append(canvas)
  }
}
customElements.define('print-cat', PrintCat)

class ClaimPrint extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <div class="paper">
        <strong><svg><use href="#cat"/></svg> Claim Card</strong>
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

// Broken rules echo the scan lines in the cat. Repeat the same irregular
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
