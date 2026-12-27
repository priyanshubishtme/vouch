const $ = selector => document.querySelector(selector)
const micIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
  <rect x="9" y="2" width="6" height="13" rx="3"/>
  <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>
</svg>`

const escape = text => String(text).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const transcript = new Map()
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
let voice

export function silence() {
  const recognition = voice
  voice = null
  recognition?.abort()
}

function dictate() {
  const status = $('#dictation')
  const input = $('#chat input')
  const button = $('#mic')
  if (voice) return voice.stop()
  if (!Recognition) {
    status.textContent = 'Voice input is unavailable here. Try a browser with speech recognition or type below.'
    input.focus()
    return
  }
  const recognition = new Recognition()
  voice = recognition
  recognition.lang = 'en-IN'
  recognition.interimResults = true
  recognition.continuous = false
  const prefix = input.value.trim()
  let message = 'No speech detected. Try again or type a question.'
  function finish() {
    if (recognition !== voice) return
    voice = null
    status.textContent = message
    button.setAttribute('aria-pressed', 'false')
    button.setAttribute('aria-label', 'Dictate question')
    input.readOnly = false
    input.focus()
  }
  recognition.onresult = event => {
    if (recognition !== voice) return
    const text = Array.from(event.results, result => result[0].transcript).join(' ')
    input.value = (prefix + ' ' + text).trim().slice(0, 300)
    message = 'Review your question before sending.'
  }
  recognition.onerror = event => {
    message = {
      'not-allowed': 'Microphone access denied. Allow it in browser settings or type instead.',
      'audio-capture': 'No microphone found. Type your question instead.',
      network: 'The speech service is unavailable. Type your question instead.'
    }[event.error] || 'Could not hear you. Try again or type below.'
    finish()
  }
  recognition.onend = finish
  status.textContent = 'Listening… Tap the mic to stop.'
  button.setAttribute('aria-pressed', 'true')
  button.setAttribute('aria-label', 'Stop listening')
  input.readOnly = true
  try {
    recognition.start()
  } catch {
    message = 'Voice input could not start. You can still type.'
    finish()
  }
}

export function assistant(card, show) {
  const history = transcript.get(card.policy) || []
  const options = card.filed
    ? ['What happens next?', 'When will I get paid?', 'What records are accessed?']
    : ['What documents do I need?', 'How much is my cover?', 'Who is the nominee?']
  show('Ask Vouch', `
    <div class="context">
      <div><strong>${card.insured}</strong><br>Policy ${card.policy}</div>
      <button data-go="${card.filed ? 'track' : 'card'}">${card.filed ? 'Track claim' : 'View card'} ↗</button>
    </div>
    <div class="conversation" role="log" aria-label="Conversation">
      ${history.length ? history.map(exchange).join('') : `
        <div class="welcome">
          <div class="portrait" aria-hidden="true">
            <svg viewBox="0 0 128 108" fill="none">
              <circle cx="64" cy="54" r="52" fill="#f9e7ee"/>
              <path d="M22 56 24 17Q25 12 30 16L48 30Q64 26 80 30L98 16Q103 12 104 17L106 56C119 108 9 108 22 56Z" fill="#452343"/>
              <path d="M31 37V26L42 34M86 34 97 26V37" fill="#f5abc0"/>
              <g stroke-linecap="round" stroke-width="4">
                <path class="blink" d="M41 55q5-9 10 0m26 0q5-9 10 0" stroke="#fffaf0"/>
                <path d="M56 65q4 7 8 0 4 7 8 0" stroke="#ffcc7a"/>
                <path d="m26 62-14-3m14 9-14 3m90-9 14-3m-14 9 14 3" stroke="#874162"/>
              </g>
              <path d="M64 100 53 90C43 79 59 73 64 81 69 73 85 79 75 90Z" fill="#ffca67"/>
            </svg>
          </div>
          <h3>What would you like to know?</h3>
          <p>I can check your cover, documents and next steps.</p>
          <div class="prompts">
            ${options.map(question => `<button type="button" data-question="${question}">${question}<span>↗</span></button>`).join('')}
          </div>
        </div>`}
    </div>
    <div class="composer">
      <div id="dictation" role="status">Use fictional details only. Your browser may process speech online.</div>
      <form id="chat">
        <input aria-label="Question" name="question" placeholder="Type a question…" required maxlength="300" autocomplete="off">
        <button type="button" id="mic" aria-label="Dictate question" title="Dictate question" aria-pressed="false">${micIcon}</button>
        <button type="submit" aria-label="Send question"><svg><use href="#arrow"/></svg></button>
      </form>
    </div>`, 'assistant')
  $('#mic').onclick = dictate
  const log = $('.conversation')
  log.scrollTop = log.scrollHeight
}

function exchange([question, reply, action]) {
  const label = { card: 'View policy', track: 'Track claim', start: 'Start a claim', account: 'My account', access: 'Claim services' }[action]

  return `<div class="question">${escape(question)}</div>
    <div class="answer"><svg><use href="#cat"/></svg><span>${escape(reply)}
      <button class="reply-action" data-go="${action}">${label} →</button></span></div>`
}

export async function query(question, card, api) {
  if (voice) {
    voice.stop()
    return
  }
  const input = $('#chat input')
  question = question.trim()
  if (!question) {
    input.focus()
    throw Error('Enter a question first.')
  }
  const log = $('.conversation')
  const placeholder = document.createElement('div')
  placeholder.innerHTML = `<div class="question">${escape(question)}</div>
    <div class="typing" aria-label="Checking policy"><i></i><i></i><i></i></div>`
  $('.welcome')?.remove()
  input.value = ''
  input.readOnly = true
  $('#mic').disabled = true
  log.append(placeholder)
  log.scrollTop = log.scrollHeight
  try {
    const [{ reply, action }] = await Promise.all([
      api('ask', { question }),
      new Promise(resolve => setTimeout(resolve, 330))
    ])
    const history = transcript.get(card.policy) || []
    history.push([question, reply, action])
    transcript.set(card.policy, history)
    placeholder.outerHTML = exchange([question, reply, action])
    log.scrollTop = log.scrollHeight
  } catch (error) {
    placeholder.remove()
    input.value = question
    throw error
  } finally {
    input.readOnly = false
    if ($('#mic')) $('#mic').disabled = false
    if (input.isConnected) input.focus({ preventScroll: true })
  }
}
