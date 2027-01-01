// Amounts use integer USD cents so switching periods or boosts cannot compound rounding.
export const foundersOffer = {
  enabled: true,
  percentOff: 50,
  signupDeadline: 'July 1, 2027',
  failedPaymentGraceDays: 28,
};

export const foundersTerms = {
  priceLock: 'Once you obtain a founders subscription, that price is locked forever while your subscription remains active and your account stays in good standing.',
  grace: `If a payment fails, you have a grace period of at least ${foundersOffer.failedPaymentGraceDays} days to resolve it and keep your price lock.`,
  ends: 'Your price lock ends if you cancel, a failed payment remains unresolved after the grace period, or your account is deleted or banned.',
};

export const cents = (amount: number) => Math.round(amount * 100);
export const money = (amount: number) => amount === 0 ? '$0' :
  (amount / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' });

// Round the discounted price down to a whole cent to match live checkout billing.
export function foundersPrice(regular: number): number {
  return foundersOffer.enabled ? regular - Math.round(regular * foundersOffer.percentOff / 100) : regular;
}

// Smallest gross charge (in USD cents) that nets at least netCents after
// standard US card processing fees (2.9% + $0.30, rounded half-up).
export function afterburnerGrossCharge(netCents: number): number {
  if (netCents <= 0) return 0;
  let gross = Math.max(netCents + 30, Math.floor(((netCents + 30) * 1000 - 500) / 971));
  while (gross - (Math.floor((gross * 29 + 500) / 1000) + 30) < netCents) {
    gross++;
  }
  return gross;
}

export function afterburnerSplit(targetNetCents: number, contributors: number, minPledgeCents: number) {
  if (targetNetCents <= 0 || contributors <= 0) return { perContributor: 0, pool: 0 };
  const baseNet = Math.floor(targetNetCents / contributors);
  const remainder = targetNetCents % contributors;
  let pool = 0;
  for (let i = 0; i < contributors; i++) {
    const shareNet = Math.max(minPledgeCents, baseNet + (i < remainder ? 1 : 0));
    pool += afterburnerGrossCharge(shareNet);
  }
  return { perContributor: Math.round(pool / contributors), pool };
}

export function selectedPrice(monthly: number, yearly: number, monthlyAdjustment: number, yearlyAdjustment: number, annual: boolean) {
  const regular = annual && yearly > 0 ? yearly + yearlyAdjustment : monthly + monthlyAdjustment;
  let period = '';
  if (regular !== 0) period = annual && yearly > 0 ? '/year' : '/month';
  return { regular, founders: foundersPrice(regular), period };
}

export function updateFoundersPrice(price: HTMLElement, annual: boolean) {
  const selected = selectedPrice(Number(price.dataset.monthly), Number(price.dataset.yearly),
    Number(price.dataset.monthlyAdjustment || 0), Number(price.dataset.yearlyAdjustment || 0), annual);
  const set = (selector: string, value: string) => {
    const element = price.querySelector<HTMLElement>(selector);
    if (element) element.textContent = value;
  };
  set('[data-regular]', money(selected.regular));
  set('[data-founders]', money(selected.founders));
  price.querySelectorAll<HTMLElement>('[data-period]').forEach(element => { element.textContent = selected.period; });
  const members = Number(price.dataset.members || 0);
  if (members) set('[data-per-member]', `About ${money(Math.round(selected.founders / members))}${selected.period} per member at ${members} members`);
}
