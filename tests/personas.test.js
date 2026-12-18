import test from 'node:test'
import assert from 'node:assert/strict'
import { personas } from '../shared/personas.js'
import { assess, simulate, compareLoans, trajectory } from '../shared/engine.js'

const [lekhit, rajat, aayush, yash] = personas

test('four stable persona IDs in dashboard order', () => {
  assert.deepEqual(personas.map(p => p.id), ['lekhit', 'rajat', 'aayush', 'yash'])
})
test('Lekhit can compare home loan terms', () => {
  assert.equal(assess(lekhit).score, 566)
  assert.ok(compareLoans(lekhit.loan).netSavings > 0)
})
test('Rajat can simulate a repayment without changing his demo', () => {
  assert.equal(assess(rajat).utilization, 1)
  assert.ok(simulate(rajat, {paydown: 15000}).delta > 0)
  assert.equal(assess(rajat).score, 574)
})
test('Aayush has no numeric score even after time passes', () => {
  assert.equal(assess(aayush).mode, 'NH/NA')
  assert.ok(trajectory(aayush).every(row => row.score === null))
})
test('Yash starts in maintain mode and can explore risk', () => {
  assert.equal(assess(yash).mode, 'maintain')
  assert.equal(assess(yash).score, 854)
  assert.ok(simulate(yash, {missedEmis: 1}).delta < 0)
})

test('dashboard uses numbered demo names', () => {
  assert.deepEqual(personas.map(person => person.name), ['User 1','User 2','User 3','User 4'])
})
