import {test} from 'node:test'
import assert from 'node:assert/strict'
import {analyze} from '../shared/planner.js'
import {readFileSync} from 'node:fs'

test('whole-rupee allocation minimizes peak utilization across two cards',()=>{
  for(const limit of [3,7,10]) for(let b=0;b<=10;b++) for(let budget=0;budget<=20;budget++){
    const cards=[{limit,balance:b},{limit:8,balance:9}]
    const {amounts:[x,y],unused}=analyze({cards,budget,ageMonths:24,missed:0,mixed:false,enquiries:0})
    const spend=Math.min(b+9,budget)
    assert.equal(x+y,spend)
    assert.equal(unused,budget-spend)
    assert.ok(x>=0&&y>=0&&x<=b&&y<=9)
    const peak=i=>Math.max((b-i)/limit,(9-spend+i)/8)
    for(let i=Math.max(0,spend-9);i<=Math.min(b,spend);i++) assert.ok(peak(x)<=peak(i))
  }
})
test('standalone workspace bundle parses',()=>{
  const html=readFileSync('public/index.html','utf8')
  const code=html.slice(html.indexOf('<script>')+8,html.lastIndexOf('</script>'))
  assert.ok(!code.includes('</script>')&&code.includes('Try 3 cards'))
  new Function(code)
})
