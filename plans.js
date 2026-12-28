// Fictional term-life products. The sale is backdated so filing can be tried immediately.
export const plans = [
  { id: 'custom', name: 'Family', policy: '214788304', amount: 2500000, years: 20, premium: 390 },
  { id: 'starter', name: 'Essential', policy: '214788305', amount: 1000000, years: 10, premium: 180 },
  { id: 'extended', name: 'Extended', policy: '214788306', amount: 7500000, years: 30, premium: 990 }
]
export const scenarios = ['standard', 'recent', 'large', ...plans.map(plan => plan.id)]
export const validName = name => typeof name === 'string' && name.length <= 64 &&
  /^[\p{L}][\p{L}\p{M} .’'-]*[\p{L}\p{M}]$/u.test(name)
