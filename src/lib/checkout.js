import { api } from './api.js';

export const PRODUCTS = {
  slapdash_pro_monthly: { label: 'Pro Monthly', price: 'N800/mo' },
  slapdash_pro_yearly: { label: 'Pro Yearly', price: 'N8,000/yr' },
  naija_pack: { label: 'Naija Pack', price: 'N500' },
  birthday_pack: { label: 'Birthday Pack', price: 'N500' },
};

// Frontend only starts checkout. It NEVER grants Pro: access comes from the verified server webhook.
export async function startCheckout(productId) {
  const { checkout_url } = await api('/billing/create-checkout', { method: 'POST', body: { productId } });
  try {
    sessionStorage.setItem('sd_pending_checkout', productId);
  } catch {
    /* storage unavailable */
  }
  const Bachs = window.Bachs;
  if (Bachs?.Checkout?.open) {
    Bachs.Checkout.open({ checkoutUrl: checkout_url });
  } else {
    window.location.assign(checkout_url); // script blocked/offline: hosted page redirect
  }
}
