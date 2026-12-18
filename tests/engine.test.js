import test from 'node:test'
import assert from 'node:assert/strict'
import {assess, simulate, rankActions, trajectory, compareLoans} from '../shared/engine.js'

const p = {balance: 8000, limit: 10000, ageMonths: 48, missed: 2, enquiries: 3, mixed: true}

test('weights and caps', () => {
  assert.deepEqual(assess(p).factors.map(f => f.weight), [35,30,15,10,10])
  const best = {...p, balance: 0, ageMonths: 120, missed: 0, enquiries: 0}
  assert.equal(assess(best).score, 900)
  assert.equal(assess({...best, missed: 1}).score, 749)
})
test('bounds, zero limits and over-limit balances', () => {
  for (const limit of [0,10000]) for (const balance of [0,500,10000,50000]) {
    const profile = {...p, limit, balance}
    const result = assess(profile)
    assert.ok(result.score >= 300 && result.score <= 900)
    assert.ok(result.factors.every(f => f.gap >= 0 && f.points >= 0))
    assert.ok(simulate(profile, {paydown: 50000}).delta >= 0)
  }
})
test('what-if direction and immutability', () => {
  const original = {...p}
  assert.ok(simulate(p, {paydown: 3000}).delta > 0)
  assert.ok(simulate(p, {limitIncrease: 5000}).delta > 0)
  assert.ok(simulate(p, {missedEmis: 1}).delta < 0)
  assert.ok(simulate(p, {newEnquiries: 1}).delta < 0)
  assert.equal(simulate(p, {paydown: 3000}, 890).anchoredEstimate, 900)
  assert.deepEqual(p, original)
})
test('no history stays unscored', () => {
  const thin = {...p, ageMonths: 0}
  assert.equal(simulate(thin, {}, 700).anchoredEstimate, null)
  assert.deepEqual(rankActions(thin), [])
  assert.ok(trajectory(thin).every(row => row.score === null))
})
test('actions ordered by gain per effort and 12 months plus baseline', () => {
  const actions = rankActions(p)
  assert.ok(actions.length >= 2)
  actions.forEach((a,i) => {
    assert.equal(a.priority, a.delta / a.effort)
    if (i) assert.ok(a.priority <= actions[i-1].priority)
  })
  assert.equal(trajectory(p).length, 13)
  assert.equal(trajectory(p)[12].score, assess({...p, ageMonths: 60}).score)
})
const loan = {principal: 120000, months: 12, currentRate: 12, proposedRate: 0}
test('EMI, fees and break-even', () => {
  const result = compareLoans({...loan, fee: 1000})
  assert.equal(result.proposedEmi, 10000)
  assert.equal(result.currentEmi.toFixed(2), '10661.85')
  assert.equal(result.breakEvenMonth, 2)
  assert.equal(result.netSavings, compareLoans(loan).netSavings - 1000)
  assert.equal(compareLoans({...loan, fee: 9000}).breakEvenMonth, null)
})
test('reject invalid inputs', () => {
  assert.throws(() => simulate(p, {paydown: -1}))
  assert.throws(() => assess({...p, balance: NaN}))
  assert.throws(() => compareLoans({...loan, months: 0}))
})
