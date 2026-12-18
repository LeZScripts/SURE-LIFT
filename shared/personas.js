// Fictional demo data. Amounts in INR, annual rates in percent.
// Pass each persona directly to assess(). Scores are never stored here.
export const personas = Object.freeze([
  {
    id: 'lekhit', name: 'User 1', title: 'Rebuilding credit',
    story: 'Two missed payments. Compare repayment options and home loan rates.',
    balance: 75000, limit: 100000, ageMonths: 48, missed: 2, enquiries: 4, mixed: true,
    loan: Object.freeze({
      principal: 3500000, months: 180, currentRate: 9.5, proposedRate: 8.5, fee: 15000
    })
  },
  {
    id: 'rajat', name: 'User 2', title: 'First job, maxed-out card',
    story: 'On-time payments, but the card is maxed out. Try a partial repayment.',
    balance: 30000, limit: 30000, ageMonths: 5, missed: 0, enquiries: 3, mixed: false,
    loan: null
  },
  {
    id: 'aayush', name: 'User 3', title: 'Starting a credit history',
    story: 'No credit accounts yet. Explore the first steps in building a credit history.',
    balance: 0, limit: 0, ageMonths: 0, missed: 0, enquiries: 0, mixed: false,
    loan: null
  },
  {
    id: 'yash', name: 'User 4', title: 'Maintaining strong credit',
    story: 'Eight years of on-time payments. See how a missed EMI changes the estimate.',
    balance: 20000, limit: 200000, ageMonths: 96, missed: 0, enquiries: 1, mixed: true,
    loan: null
  }
].map(Object.freeze))
