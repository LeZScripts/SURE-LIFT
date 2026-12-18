import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {plan} from '../server/plan.js'
import {personas} from '../shared/personas.js'
import {rankActions} from '../shared/engine.js'

test('all plans are wired into the offline dashboard in ranked order', () => {
  const html = readFileSync(new URL('../public/index.html',import.meta.url),'utf8')
  for (const p of personas) {
    const output = plan(p)
    assert.ok(html.includes(output))
    assert.ok(html.includes("getElementById('plan-"+p.id+"').showModal()"))
    assert.deepEqual([...output.matchAll(/\+(\d+) pts/g)].map(m=>Number(m[1])),rankActions(p).map(a=>a.delta))
  }
})
test('each profile gets its own scenario or starter path', () => {
  const [lekhit,rajat,aayush,yash] = personas.map(plan)
  assert.match(lekhit,/₹45,000/)
  assert.match(rajat,/₹21,000/)
  assert.match(aayush,/Starter plan/)
  assert.doesNotMatch(aayush,/pts|NaN|null/)
  assert.match(yash,/854 to 749/)
})
