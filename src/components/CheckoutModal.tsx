import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, X } from "lucide-react";
import type { CartItem } from "../types";
import { formatPrice } from "../utils/format";
import { checkoutSchema } from "../../shared/checkout-validation";
import { Button } from "./Button";

export interface CheckoutForm {
  customerName: string;
  phone: string;
  address: string;
  notes: string;
}

export function CheckoutModal({
  items,
  busy,
  onClose,
  onSubmit
}: {
  items: CartItem[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (form: CheckoutForm) => void | Promise<void>;
}) {
  const [form, setForm] = useState<CheckoutForm>({ customerName: "", phone: "", address: "", notes: "" });
  const [phoneError, setPhoneError] = useState("");
  const [submissionError, setSubmissionError] = useState("");
  const firstInput = useRef<HTMLInputElement>(null);
  const busyRef = useRef(busy);
  const onCloseRef = useRef(onClose);
  busyRef.current = busy;
  onCloseRef.current = onClose;
  const total = items.reduce((sum, item) => sum + item.product.priceCents * item.quantity, 0);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.style.overflow = "hidden";
    firstInput.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busyRef.current) onCloseRef.current();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = checkoutSchema.safeParse({
      ...form,
      items: items.map((item) => ({ productId: item.product.id, quantity: item.quantity }))
    });
    if (!parsed.success) {
      setPhoneError(parsed.error.issues.some((issue) => issue.path.includes("phone"))
        ? "Enter a valid phone number with at least 7 digits."
        : "");
      return;
    }
    setPhoneError("");
    setSubmissionError("");
    try {
      await onSubmit(form);
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : "Couldn't place your order.");
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => !busy && event.target === event.currentTarget && onClose()}>
      <section className="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
        <button className="modal-close" aria-label="Close checkout" onClick={onClose} disabled={busy}><X /></button>
        <button className="back-link" onClick={onClose} disabled={busy}><ArrowLeft size={16} /> Back to menu</button>
        <p className="eyebrow">One last thing</p>
        <h2 id="checkout-title">Where should we bring it?</h2>
        <form className="checkout-form" onSubmit={submit}>
          <label>Your name<input ref={firstInput} required minLength={2} maxLength={100} autoComplete="name" value={form.customerName} onChange={(e) => setForm({ ...form, customerName: e.target.value })} placeholder="Alex Morgan" /></label>
          <label>WhatsApp phone number<input required type="tel" inputMode="tel" minLength={7} maxLength={20} autoComplete="tel" aria-invalid={Boolean(phoneError)} aria-describedby={phoneError ? "phone-error" : undefined} value={form.phone} onChange={(e) => { setForm({ ...form, phone: e.target.value }); setPhoneError(""); }} placeholder="+1 (555) 123-4567" />{phoneError && <span className="field-error" id="phone-error" role="alert">{phoneError}</span>}</label>
          <label>Delivery address<textarea required minLength={8} maxLength={500} rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Street, building, apartment, city" /></label>
          <label>Notes <span className="optional">(optional)</span><textarea maxLength={1000} rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Allergies, delivery instructions..." /></label>
          <div className="checkout-items">
            {items.map((item) => (
              <div key={item.product.id}><span>{item.quantity} × {item.product.name}</span><strong>{formatPrice(item.product.priceCents * item.quantity)}</strong></div>
            ))}
          </div>
          <div className="checkout-total"><span>Subtotal</span><strong>{formatPrice(total)}</strong></div>
          {submissionError && <div className="submission-error" role="alert">{submissionError}</div>}
          <Button type="submit" className="checkout-submit" disabled={busy}>{busy ? "Sending your order..." : "Place order"}</Button>
          <p className="payment-note">Payment is arranged with the kitchen after your order is confirmed.</p>
        </form>
      </section>
    </div>
  );
}
