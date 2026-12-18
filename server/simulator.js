// Inlined alongside shared/engine.js so file:// previews need no imports.
const panel = document.querySelector('#simulator')
const controls = panel.querySelector('form')
const anchor = controls.elements.anchor
const ranges = [...controls.querySelectorAll('input[type=range]')]
const show = (id, text) => { panel.querySelector('#'+id).textContent = text }
const rupees = n => '₹' + n.toLocaleString('en-IN')
let active

function renderScenario(event) {
  const edited = event?.target
  if (edited?.dataset.for) {
    const range = controls.elements[edited.dataset.for]
    if (!edited.validity.valid) {
      show('inputNotice', 'Enter a whole number from 0 to ' + range.max + '.')
      return
    }
    range.value = edited.value
  }
  show('inputNotice', '')
  const changes = {}
  for (const input of ranges) {
    const value = input.valueAsNumber
    changes[input.name] = value
    const box = panel.querySelector('#'+input.name+'Value')
    if (box !== edited) box.value = value
  }
  const valid = anchor.validity.valid && (anchor.value === '' || Number.isInteger(anchor.valueAsNumber))
  const reference = valid && anchor.value !== '' ? anchor.valueAsNumber : null
  const result = simulate(active, changes, reference)
  const {before, after, delta, updated, anchoredEstimate} = result
  show('original', before.score)
  show('estimate', after.score)
  panel.querySelector('#currentBar').style.width = (before.score - 300)/6 + '%'
  panel.querySelector('#projectedBar').style.width = (after.score - 300)/6 + '%'
  show('difference', (delta > 0 ? '+' : '') + delta + ' pts')
  panel.dataset.direction = Math.sign(delta)
  show('usage', Math.round(before.utilization*100) + '% → ' + (after.utilization*100).toFixed(1) + '%')
  show('outstanding', rupees(updated.balance) + ' of ' + rupees(updated.limit))
  show('reference', !valid ? 'Enter a whole number from 300 to 900.' :
    reference === null ? '' : 'Your score with the same change applied: ' + anchoredEstimate)
  show('capNote', after.score === after.cap && after.cap < 900 ? 'LIFT caps this scenario at ' + after.cap + '.' : '')
}

function resetScenario() {
  controls.reset()
  renderScenario()
}

for (const button of document.querySelectorAll('[data-simulate]')) {
  button.addEventListener('click', () => {
    active = profiles.find(p => p.id === button.dataset.simulate)
    show('scenarioName', active.name + ' / What-if simulator')
    controls.elements.paydown.max = active.balance
    panel.querySelector('#paydownValue').max = active.balance
    resetScenario()
    panel.showModal()
  })
}
controls.addEventListener('input', renderScenario)
controls.addEventListener('focusout', ({target}) => {
  if (target.dataset.for && !target.validity.valid) renderScenario()
})
controls.addEventListener('submit', event => event.preventDefault())
panel.querySelector('#resetScenario').addEventListener('click', resetScenario)
panel.querySelector('#closeScenario').addEventListener('click', () => panel.close())
panel.addEventListener('close', () => controls.reset())
