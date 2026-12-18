const loanPanel = document.querySelector('#loan')
const loanForm = loanPanel.querySelector('form')
const loanExample = profiles.find(p => p.loan).loan
const loanField = id => loanPanel.querySelector('#' + id)
const inr = value => '₹' + Math.round(Math.abs(value)).toLocaleString('en-IN')

function updateLoan() {
  const invalid = [...loanForm.elements].find(field => field.validity && !field.validity.valid)
  loanField('loanResults').hidden = Boolean(invalid)
  loanField('loanError').textContent = invalid ? invalid.validationMessage : ''
  if (invalid) return
  const params = Object.fromEntries(Object.keys(loanExample).map(key => [key, loanForm.elements[key].valueAsNumber]))
  const {currentEmi, proposedEmi, monthlySavings, netSavings, breakEvenMonth} = compareLoans(params)
  const {currentRate, proposedRate, months, fee} = params
  loanField('netLabel').textContent = netSavings < 0 ? 'EXTRA COST AFTER FEES' : 'NET SAVINGS AFTER FEES'
  loanField('net').textContent = inr(netSavings)
  loanField('net').style.color = netSavings < 0 ? '#ffaaa8' : 'var(--lime)'
  loanField('emis').textContent = inr(currentEmi) + ' → ' + inr(proposedEmi)
  loanField('monthlyLabel').textContent = monthlySavings < 0 ? 'Monthly EMI increase' : 'Monthly savings'
  loanField('monthly').textContent = inr(monthlySavings)
  loanField('interestLabel').textContent = monthlySavings < 0 ? 'Extra interest' : 'Interest saved'
  loanField('interest').textContent = inr(monthlySavings * months)
  loanField('recovery').textContent = !fee ? 'No upfront fee' :
    breakEvenMonth === null ? 'Not within term' : 'Month ' + breakEvenMonth
  loanField('draft').textContent = `Subject: Home loan rate review

Dear Loan Services Team,

My home loan rate is ${currentRate}% per year with ${months} months remaining. Could you review my account for ${proposedRate < currentRate ? 'a rate of ' + proposedRate + '%' : 'a lower rate'} and confirm the revised EMI, applicable fees and terms in writing?

Please share a quote only. I will review it before authorizing any changes.

Regards,
[Your name]`
}
function resetLoan() {
  for (const [key,value] of Object.entries(loanExample)) loanForm.elements[key].value = value
  updateLoan()
}
loanForm.addEventListener('input', updateLoan)
loanForm.addEventListener('submit', event => event.preventDefault())
loanField('resetLoan').addEventListener('click', resetLoan)
loanField('closeLoan').addEventListener('click', () => loanPanel.close())
for (const trigger of document.querySelectorAll('[data-loan]')) {
  trigger.addEventListener('click', () => {
    resetLoan()
    loanPanel.querySelector('details').open = false
    loanPanel.showModal()
    loanPanel.scrollTop = 0
  })
}
