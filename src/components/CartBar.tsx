import { ArrowRight, ShoppingBag } from "lucide-react";
import type { CartItem } from "../types";
import { formatPrice } from "../utils/format";
import { Button } from "./Button";

export function CartBar({ items, onCheckout }: { items: CartItem[]; onCheckout: () => void }) {
  const quantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.product.priceCents * item.quantity, 0);
  if (!quantity) return null;
  return (
    <div className="cart-bar">
      <div className="cart-summary">
        <span className="cart-icon"><ShoppingBag size={21} /></span>
        <div><strong>{quantity} {quantity === 1 ? "item" : "items"}</strong><span>{formatPrice(subtotal)}</span></div>
      </div>
      <Button onClick={onCheckout}>Checkout <ArrowRight size={17} /></Button>
    </div>
  );
}
