// LIFT for SURE — illustrative demo rules only. No bureau data or CIBIL formula.
function check(value, name, integer = false) {
  if (!Number.isFinite(value) || value < 0 || (integer && !Number.isSafeInteger(value))) {
    throw new RangeError('Invalid ' + name)
  }
  return value
}

const clamp = value => Math.min(1, Math.max(0, value))
const bounded = score => Math.max(300, Math.min(900, score))

export function assess(profile) {
  const {balance, limit, ageMonths, missed, enquiries, mixed} = profile
  for (const [key, value] of Object.entries({balance, limit})) check(value, key)
  for (const [key, value] of Object.entries({ageMonths, missed, enquiries})) check(value, key, true)
  if (typeof mixed !== 'boolean') throw new TypeError('Expected boolean mixed')
  if (!ageMonths) return {score: null, mode: 'NH/NA', factors: [], cap: null, utilization: null}

  const utilization = limit ? balance / limit : balance ? Infinity : null
  // Allocate 600 points above the 300 floor. No revolving account gets neutral credit.
  const rules = [
    ['payment', 35, 1 - missed * 0.25],
    ['utilization', 30, utilization === null ? 0.5 : 1 - utilization],
    ['age', 15, ageMonths / 120],
    ['mix', 10, mixed ? 1 : 0.5],
    ['enquiries', 10, 1 - enquiries / 6]
  ]
  const factors = rules.map(([name, weight, ratio]) => {
    const maximum = weight * 6
    const points = Math.round(maximum * clamp(ratio))
    return {name, weight, points, maximum, gap: maximum - points}
  })
  const raw = factors.reduce((sum, f) => sum + f.points, 300)
  const cap = Math.min(missed >= 2 ? 699 : missed ? 749 : 900,
    ageMonths < 6 ? 699 : 900, utilization >= 1 ? 699 : 900)
  const score = Math.min(raw, cap)
  return {score, mode: score >= 800 ? 'maintain' : 'improve', factors, cap,
    utilization: Number.isFinite(utilization) ? utilization : null}
}

// elapsedMonths assumes on-time payments. Count changes must be explicit.
export function simulate(profile, changes = {}, anchor = null) {
  const before = assess(profile)
  const {paydown = 0, limitIncrease = 0, newEnquiries = 0, expiredEnquiries = 0,
    missedEmis = 0, elapsedMonths = 0, expiredMisses = 0} = changes
  for (const [key, value] of Object.entries({paydown, limitIncrease})) check(value, key)
  for (const [key, value] of Object.entries({newEnquiries, expiredEnquiries, missedEmis,
    elapsedMonths, expiredMisses})) check(value, key, true)
  if (anchor !== null && (!Number.isInteger(anchor) || anchor !== bounded(anchor))) {
    throw new RangeError('Anchor must be an integer from 300 to 900')
  }
  const updated = {...profile,
    balance: Math.max(0, profile.balance - paydown),
    limit: profile.limit + limitIncrease,
    ageMonths: profile.ageMonths ? profile.ageMonths + elapsedMonths : 0,
    missed: Math.max(0, profile.missed - expiredMisses) + missedEmis,
    enquiries: Math.max(0, profile.enquiries - expiredEnquiries) + newEnquiries}
  const after = assess(updated)
  const delta = before.score === null ? null : after.score - before.score
  const anchoredEstimate = anchor === null || delta === null ? null : bounded(anchor + delta)
  return {before, after, delta, anchoredEstimate, updated}
}

export function rankActions(profile) {
  if (assess(profile).score === null) return []
  const options = [
    ['Reduce balance to 30% of limit', {paydown: Math.max(0, profile.balance - 0.3 * profile.limit)}, 2],
    ['Avoid new enquiries until one ages out', {expiredEnquiries: 1}, 1],
    ['Keep payments current until one missed payment ages out', {expiredMisses: 1}, 3],
    ['Maintain the account for six months', {elapsedMonths: 6}, 2]
  ]
  return options.map(([label, changes, effort]) => {
    const {delta} = simulate(profile, changes)
    return {label, changes, effort, delta, priority: delta / effort}
  }).filter(action => action.delta > 0).sort((a, b) => b.priority - a.priority)
}

export function trajectory(profile) {
  return Array.from({length: 13}, (_, month) => ({
    month, score: simulate(profile, {elapsedMonths: month}).after.score
  }))
}

// Annual rates in percent. Same remaining term, fixed rates, upfront fee in INR.
export function compareLoans({principal, months, currentRate, proposedRate, fee = 0}) {
  for (const [key, value] of Object.entries({principal, currentRate, proposedRate, fee})) check(value, key)
  if (!check(months, 'months', true) || !principal) throw new RangeError('Positive term and principal required')
  function emi(rate) {
    const r = rate / 1200
    return r ? principal * r / -Math.expm1(-months * Math.log1p(r)) : principal / months
  }
  const currentEmi = emi(currentRate)
  const proposedEmi = emi(proposedRate)
  const monthlySavings = currentEmi - proposedEmi
  const netSavings = monthlySavings * months - fee
  const breakEvenMonth = monthlySavings > 0 && netSavings >= 0 ? Math.ceil(fee / monthlySavings) : null
  return {currentEmi, proposedEmi, monthlySavings, netSavings, breakEvenMonth}
}
