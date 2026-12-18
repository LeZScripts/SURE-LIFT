import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

test('offline simulator and loan calculator update and reset independently', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url),'utf8')
  const script = html.split('<script type="module">')[1].split('</script>')[0]
  const node = () => ({style:{},dataset:{}, addEventListener(event, fn){this[event]=fn}})
  const buttons = [...html.matchAll(/data-simulate="(\w+)"/g)].map(([,simulate])=>({...node(),dataset:{simulate}}))
  assert.deepEqual(buttons.map(b=>b.dataset.simulate), ['lekhit','rajat','yash'])
  const ranges = [...html.matchAll(/type="range" name="(\w+)"/g)].map(([,name])=>({...node(),name,get value(){return String(this.valueAsNumber)},set value(v){this.valueAsNumber=Number(v)}}))
  const anchor = {validity:{valid:true}}
  const form = {...node(),elements:{anchor,...Object.fromEntries(ranges.map(r=>[r.name,r]))},querySelectorAll:()=>ranges,
    reset(){anchor.value=''; ranges.forEach(r=>r.valueAsNumber=0)}}
  const fields = {form}
  const panel = {...node(),showModal(){},querySelector:key=>fields[key]??=node()}
  const loanButton = node()
  const elements = []
  for (const [,name] of html.matchAll(/name="(principal|months|currentRate|proposedRate|fee)"/g)) {
    elements[name] = {validity:{valid:true},get valueAsNumber(){return Number(this.value)}}
    elements.push(elements[name])
  }
  const loan = {form:{...node(),elements}}
  const loanPanel = {...node(),showModal(){},querySelector:key=>loan[key]??={...node(),style:{}}}
  const document = {
    querySelector:key=>({'#simulator':panel,'#loan':loanPanel})[key],
    querySelectorAll:key=>({'[data-simulate]':buttons,'[data-loan]':[loanButton]})[key]
  }
  runInNewContext(script.replaceAll('export function','function'),{document})
  buttons[1].click()
  assert.equal(fields['#original'].textContent,574)
  ranges[0].valueAsNumber=15000
  anchor.value='650'
  anchor.valueAsNumber=650
  form.input()
  assert.equal(fields['#estimate'].textContent,664)
  assert.match(fields['#reference'].textContent,/740/)
  assert.equal(fields['#paydownValue'].value,15000)
  assert.equal(fields['#paydownValue'].max,30000)
  assert.equal(fields['#projectedBar'].style.width,(664-300)/6+'%')
  const boxes = [...html.matchAll(/data-for="(\w+)"/g)].map(m=>m[1])
  assert.deepEqual(boxes,ranges.map(r=>r.name))
  for(const [i,key] of boxes.entries()){
    const box=fields['#'+key+'Value']
    box.dataset.for=key
    box.validity={valid:true}
    box.value=['12347','10739','2','1','10'][i]
    form.input({target:box})
    assert.equal(ranges[i].valueAsNumber,Number(box.value))
  }
  const lastScore=fields['#estimate'].textContent
  const box=fields['#paydownValue']
  box.validity.valid=false
  box.value='99999'
  form.input({target:box})
  assert.match(fields['#inputNotice'].textContent,/30000/)
  assert.equal(fields['#estimate'].textContent,lastScore)
  form.focusout({target:box})
  assert.equal(box.value,12347)
  fields['#resetScenario'].click()
  assert.equal(fields['#estimate'].textContent,574)
  assert.equal(fields['#reference'].textContent,'')
  assert.equal(fields['#currentBar'].style.width,fields['#projectedBar'].style.width)
  for(const key of boxes) assert.equal(fields['#'+key+'Value'].value,0)
  buttons[2].click()
  assert.equal(fields['#original'].textContent,854)
  ranges.find(r=>r.name==='missedEmis').valueAsNumber=1
  form.input()
  assert.equal(fields['#estimate'].textContent,749)

  assert.equal((html.match(/<button data-loan>/g)||[]).length,4)
  loanButton.click()
  assert.equal(loan['#net'].textContent,'₹3,59,756')
  assert.equal(loan['#monthly'].textContent,'₹2,082')
  assert.equal(loan['#recovery'].textContent,'Month 8')
  elements.months.value = 6
  loan.form.input()
  assert.equal(loan['#recovery'].textContent,'Not within term')
  elements.proposedRate.value = 11
  loan.form.input()
  assert.match(loan['#netLabel'].textContent,/EXTRA COST/)
  elements.months.validity.valid = false
  loan.form.input()
  assert.equal(loan['#loanResults'].hidden,true)
  elements.months.validity.valid = true
  loan['#resetLoan'].click()
  assert.equal(loan['#loanResults'].hidden,false)
  assert.equal(loan['#recovery'].textContent,'Month 8')
})
