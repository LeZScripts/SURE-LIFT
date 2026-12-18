import {rankActions,simulate} from './engine.js'

// Find the smallest common utilization ceiling affordable with this budget.
// Round down to whole rupees, then spend the remainder on the highest ratios.
export function analyze(input) {
  const {cards,budget,ageMonths,missed,enquiries,mixed} = input
  const balance = cards.reduce((s,c)=>s+c.balance,0)
  const limit = cards.reduce((s,c)=>s+c.limit,0)
  const spend = Math.min(balance,budget)
  let lo = 0, hi = Math.max(0,...cards.map(c=>c.balance/c.limit))
  const payment = (c,t)=>Math.max(0,c.balance-t*c.limit)
  for(let i=0;i<80;i++){
    const mid=(lo+hi)/2
    if(cards.reduce((s,c)=>s+payment(c,mid),0)>spend) lo=mid
    else hi=mid
  }
  const amounts=cards.map(c=>Math.floor(payment(c,hi)))
  let left=spend-amounts.reduce((a,b)=>a+b,0)
  const ratio=i=>(cards[i].balance-amounts[i])/cards[i].limit
  while(left>0){
    const i=cards.reduce((best,_,i)=>ratio(i)>ratio(best)?i:best,0)
    amounts[i]++
    left--
  }
  const p={balance,limit,ageMonths,missed,enquiries,mixed}
  const {before,after}=simulate(p,{paydown:spend})
  return {before,after,amounts,unused:budget-spend,actions:rankActions(p)}
}
