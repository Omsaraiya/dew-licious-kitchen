import { useEffect, useState } from "react";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import type { CartItem } from "../types";
import { formatPrice } from "../utils/format";
import { Button } from "./Button";

export function CartBar({
  items,
  onCheckout,
  onQuantityChange,
  onRemove
}: {
  items: CartItem[];
  onCheckout: () => void;
  onQuantityChange: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}) {
  const [bagOpen, setBagOpen] = useState(false);
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.product.priceCents * item.quantity, 0);

  useEffect(() => {
    if (!bagOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setBagOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [bagOpen]);

  return (
    <>
      <div className="cart-bar">
        <button className="cart-summary" type="button" onClick={() => setBagOpen(true)} aria-label={`View bag with ${quantity} items`}>
          <span className="cart-icon"><ShoppingBag size={21} /></span>
          <div><strong>{quantity} {quantity === 1 ? "item" : "items"}</strong><span>{formatPrice(subtotal)} · View bag</span></div>
        </button>
        <Button onClick={onCheckout} disabled={quantity === 0}>Checkout <ArrowRight size={17} /></Button>
      </div>
      {bagOpen && (
        <div className="bag-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setBagOpen(false)}>
          <section className="bag-drawer" role="dialog" aria-modal="true" aria-labelledby="bag-title">
            <header className="bag-header">
              <div><p className="eyebrow">Your order</p><h2 id="bag-title">Your bag</h2></div>
              <button className="bag-close" type="button" onClick={() => setBagOpen(false)} aria-label="Close bag"><X /></button>
            </header>
            <div className="bag-items">
              {items.length === 0 && <div className="bag-empty"><ShoppingBag /><h3>Your bag is empty</h3><p>Add a café favourite whenever you’re ready.</p></div>}
              {items.map((item) => (
                <article className="bag-item" key={item.product.id}>
                  <img src={item.product.imageUrl} alt="" />
                  <div className="bag-item-info">
                    <strong>{item.product.name}</strong>
                    <span>{formatPrice(item.product.priceCents)}</span>
                    <div className="bag-item-actions">
                      <div className="quantity-control" aria-label={`Quantity for ${item.product.name}`}>
                        <button type="button" onClick={() => onQuantityChange(item.product.id, item.quantity - 1)} aria-label={`Decrease ${item.product.name} quantity`} disabled={item.quantity <= 1}><Minus /></button>
                        <span aria-live="polite">{item.quantity}</span>
                        <button type="button" onClick={() => onQuantityChange(item.product.id, item.quantity + 1)} aria-label={`Increase ${item.product.name} quantity`} disabled={item.quantity >= 99}><Plus /></button>
                      </div>
                      <button className="bag-remove" type="button" onClick={() => onRemove(item.product.id)} aria-label={`Remove ${item.product.name}`}><Trash2 /> Remove</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <footer className="bag-footer">
              <div><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></div>
              <Button onClick={() => { setBagOpen(false); onCheckout(); }} disabled={quantity === 0}>Continue to checkout <ArrowRight size={17} /></Button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}
