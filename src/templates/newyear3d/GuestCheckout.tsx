import { useEffect, useRef, useState } from 'react';
import type { CardPayload } from '../../types/card';
import { loadRazorpayScript } from '../../utils/payment';



type Receipt = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type Confirmation = Receipt & { claim_id: string };
const receiptKey = 'sp.newyear.razorpay.v2';

function readPending(): Confirmation | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(receiptKey) || 'null');
    if (saved?.expires > Date.now() && saved.receipt?.claim_id?.startsWith('nyc_')) return saved.receipt;
  } catch { /* Storage may be unavailable in a private tab. */ }
  return null;
}

type Order = { key_id: string; order_id: string; claim_id: string; amount: number; currency: string };
type Checkout = new (options: Record<string, unknown>) => { open: () => void };

async function request<T>(action: string, body: object): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), action === 'create_order' ? 25000 : 12000);
  try {
    const response = await fetch('/api/guest-template-checkout.php?action=' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: controller.signal,
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result || result.error) {
      throw new Error(result?.error || 'Could not reach checkout. Please try again.');
    }
    return result;
  } catch (err) {
    if (controller.signal.aborted) throw new Error('Checkout timed out. Check your connection and retry.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export function GuestCheckout({ card, price, onClose, onPublished }: {
  card: CardPayload;
  price: number;
  onClose: () => void;
  onPublished: (url: string, email: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<Confirmation | null>(readPending);
  const sdk = useRef<Promise<boolean> | null>(null);
  const submitting = useRef(false);

  useEffect(() => {
    const modal = dialog.current!;
    modal.showModal();
    if (!readPending()) sdk.current ??= loadRazorpayScript();
    return () => modal.close();
  }, []);

  async function verify(receipt: Confirmation) {
    setPending(receipt);
    setBusy(true);
    setError('');
    try {
      sessionStorage.setItem(receiptKey, JSON.stringify({ receipt, expires: Date.now() + 86400000 }));
    } catch { /* Keep the in-memory retry available. */ }
    for (const delay of [0, 1400, 3200]) {
      if (delay) await new Promise(resolve => setTimeout(resolve, delay));
      if (!dialog.current) return;
      try {
        const result = await request<{verified: boolean; card_id: string; email: string}>('verify_payment', receipt);
        if (!result.verified || !/^[a-f0-9]{8}$/.test(result.card_id)) continue;
        if (!dialog.current) return;
        try { sessionStorage.removeItem(receiptKey); } catch { /* Optional storage. */ }
        onPublished(location.origin + '/newyear3d/#c=' + result.card_id, result.email);
        return;
      } catch { /* Retry the same receipt, never start a second charge. */ }
    }
    setError('Please retry confirmation without paying again. Order ' + receipt.razorpay_order_id);
    setBusy(false);
    submitting.current = false;
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || submitting.current) return;
    if (pending) {
      submitting.current = true;
      return verify(pending);
    }
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email')).trim().toLowerCase();
    const phone = String(form.get('phone')).replace(/[\s-]/g, '').replace(/^\+91/, '');
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter a 10-digit Indian mobile number.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      const ready = await (sdk.current ??= loadRazorpayScript());
      if (!ready) {
        sdk.current = null;
        throw new Error('Razorpay could not load. Check your connection and retry.');
      }
      const order = await request<Order>('create_order', {
        template_slug: 'new-year-2027-3d', email, phone, newyear_card: card,
      });
      if (!order.claim_id?.startsWith('nyc_') || !order.order_id || !/^rzp_(live|test)_/.test(order.key_id)) {
        throw new Error('The New Year checkout update is not available on this server yet. No payment was taken.');
      }
      if (order.amount !== price * 100 || order.currency !== 'INR') {
        throw new Error('The price changed. Refresh before paying.');
      }
      const Razorpay = (window as unknown as { Razorpay?: Checkout }).Razorpay;
      if (!Razorpay) throw new Error('Razorpay could not load. Please retry.');
      const modal = dialog.current;
      if (!modal?.isConnected) return;
      let confirming = false;
      const checkout = new Razorpay({
        key: order.key_id, order_id: order.order_id, amount: order.amount, currency: order.currency,
        name: 'SmoochPage', description: 'New Year 2027 3D Party',
        prefill: { email, contact: '+91' + phone }, readonly: { email: true, contact: true },
        theme: { color: '#b90b48' },
        handler: (receipt: Receipt) => {
          if (confirming) return;
          if (receipt.razorpay_order_id !== order.order_id || !receipt.razorpay_payment_id || !receipt.razorpay_signature) {
            confirming = true;
            if (modal.isConnected && !modal.open) modal.showModal();
            setError('Could not confirm payment. Check your email before retrying. Order ' + order.order_id);
            setBusy(false);
            return;
          }
          confirming = true;
          if (!modal.open && modal.isConnected) modal.showModal();
          void verify({ ...receipt, claim_id: order.claim_id });
        },
        modal: { ondismiss: () => {
          if (confirming || !modal.isConnected) return;
          if (!modal.open) modal.showModal();
          submitting.current = false;
          setBusy(false);
        } },
      });
      // Native dialogs sit above the Razorpay iframe and would block its controls.
      modal.close();
      checkout.open();
    } catch (err) {
      if (dialog.current && !dialog.current.open) dialog.current.showModal();
      submitting.current = false;
      setError(err instanceof Error ? err.message : 'Unable to start payment.');
      setBusy(false);
    }
  }

  return <dialog ref={dialog} className="ny3d-pay" aria-labelledby="ny3d-pay-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <form onSubmit={submit}>
      <h2 id="ny3d-pay-title">Publish your surprise</h2>
      {pending ? <p role="status">Confirming your payment. You won’t be charged again.</p> : <>
      <p>Pay securely with Razorpay. We’ll save your gift under this email and send the link there.</p>
      <label>Your email<input name="email" autoComplete="email" type="email" required readOnly={busy || !!pending}/></label>
      <label>Mobile number<input name="phone" type="tel" autoComplete="tel" placeholder="+91" required readOnly={busy || !!pending}/></label>
      </>}
      {error && <p role="alert">{error}</p>}
      <button disabled={busy} type="submit">{busy ? (pending ? 'Checking payment…' : 'Opening checkout…') : pending ? 'Retry confirmation' : 'Pay ₹' + price + ' with Razorpay'}</button>
      <button disabled={busy} type="button" onClick={onClose}>Close</button>
    </form>
  </dialog>;
}
