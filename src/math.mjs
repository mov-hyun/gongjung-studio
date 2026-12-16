// Largest remainders give every won a destination. Ties follow the displayed member order.
/** @param {number} amount @param {number[]} weights */
export function split(amount, weights) {
  const total = weights.reduce((s, n) => s + n, 0)
  if (!total) throw Error('함께한 사람을 선택해 주세요.')
  const shares = weights.map(n => Math.floor(amount * n / total))
  const rank = weights.map((n,i) => ({i, r: amount*n%total})).sort((a,b) => b.r - a.r)
  for(let n = amount - shares.reduce((s,v) => s+v,0); n > 0; n--) shares[rank[n-1].i]++
  return shares
}
/** @param {number} count @param {{amount:number, payer:number, weights:number[]}[]} items */
export function settle(count, items) {
  const totals = Array(count).fill(0).map(()=>({paid:0, share:0}))
  const parts = items.map(item=>{
    const amounts = split(item.amount,item.weights)
    totals[item.payer].paid += item.amount
    amounts.forEach((n,i)=>totals[i].share+=n)
    return amounts
  })
  const balance = totals.map((p,i)=>({i, net:p.paid-p.share}))
  const debt = balance.filter(p=>p.net<0).sort((a,b)=>a.net-b.net)
  const credit = balance.filter(p=>p.net>0).sort((a,b)=>b.net-a.net)
  const transfers = []
  let x=0,y=0
  while(x<debt.length && y<credit.length){
    const from=debt[x], to=credit[y]
    const amount=Math.min(-from.net,to.net)
    transfers.push({from:from.i,to:to.i,amount})
    from.net+=amount;to.net-=amount
    if(!from.net)x++
    if(!to.net)y++
  }
  return {total: totals.reduce((s,p)=>s+p.paid,0), totals, parts, transfers}
}
