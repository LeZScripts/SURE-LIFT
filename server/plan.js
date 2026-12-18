import {assess, rankActions, simulate} from '../shared/engine.js'

const money = n => '₹' + n.toLocaleString('en-IN')
const starter = [
  ['Check your credit report', 'Look for any accounts that should already appear. This demo has no reported history.'],
  ['Compare starter cards', 'If exploring a secured card, check the deposit, annual fee and repayment terms.'],
  ['Plan the first payment', 'Choose a spending limit you can cover and set a reminder before the first due date.']
]

function explain(p, {changes}) {
  if (changes.paydown) return [
    'Explore a ' + money(changes.paydown) + ' repayment',
    'The balance would fall from ' + money(p.balance) + ' to ' + money(p.balance - changes.paydown) +
    '. That uses 30% of the limit in this example.'
  ]
  if (changes.expiredMisses) return [
    'Set payment reminders',
    'Check upcoming due dates. The estimate assumes one past missed payment eventually stops counting. A reminder alone adds no points.'
  ]
  if (changes.expiredEnquiries) return [
    'Review upcoming applications',
    'This profile has ' + p.enquiries + (p.enquiries === 1 ? ' enquiry.' : ' enquiries.') +
    ' The estimate assumes one stops counting and no new enquiries appear.'
  ]
  return ['Track six months of payments', 'This scenario adds six months of account age and keeps all other factors unchanged.']
}

export function plan(p) {
  const {mode, score} = assess(p)
  const actions = rankActions(p)
  const steps = score === null ? starter : actions.map(a => explain(p,a))
  const title = score === null ? 'Starter plan' : mode === 'maintain' ? 'Maintain your score' : 'Action plan'
  const risk = mode === 'maintain' ? `<p>One missed EMI would move this estimate from ${score} to ${simulate(p,{missedEmis:1}).after.score}. Check your next due date.</p>` : ''
  return `<dialog class="plan" id="plan-${p.id}" aria-label="${p.name} action plan">
    <form method="dialog"><button aria-label="Close action plan">×</button></form>
    <small>${p.name.toUpperCase()} / ${score ?? 'NH/NA'}</small><h2>${title}</h2>
    ${risk}
    <p>${score === null ? 'There is no score to project yet.' : 'Ranked by estimated points per unit of effort. Each scenario starts from '+score+'. Gains overlap, so don’t add them together.'}</p>
    <ol>${steps.map(([heading,detail],i) => {
      const action = actions[i]
      return `<li><details ${i===0?'open':''}><summary>
        <small>0${i+1}</small><span>${heading}</span>
        ${action ? `<em>+${action.delta} pts</em>` : ''}</summary>
        <p>${detail}</p>
        ${action ? `<div>Effort · ${['Low','Medium','High'][action.effort-1]} &nbsp; / &nbsp; LIFT estimate · ${score+action.delta}</div>` : ''}
      </details></li>`
    }).join('')}</ol>
    <p>Fictional profile. LIFT uses illustrative rules. Actual credit outcomes can differ.</p>
  </dialog>`
}
