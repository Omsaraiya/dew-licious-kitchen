import { Plus } from "lucide-react";
import type { Product } from "../types";
import { formatPrice } from "../utils/format";
import { Button } from "./Button";

export function ProductCard({
  product,
  quantity,
  onAdd
}: {
  product: Product;
  quantity: number;
  onAdd: (product: Product) => void;
}) {
  return (
    <article className={`product-card ${!product.isAvailable ? "product-unavailable" : ""}`}>
      <div className="product-image-wrap">
        <img src={product.imageUrl} alt={product.name} className="product-image" loading="lazy" />
        <span className={`food-indicator ${product.isVegetarian ? "food-veg" : "food-nonveg"}`} aria-label={product.isVegetarian ? "Vegetarian" : "Non-vegetarian"}>
          <span />
        </span>
        {!product.isAvailable && <span className="sold-out-tag">Sold out</span>}
      </div>
      <div className="product-content">
        <div>
          <h3>{product.name}</h3>
          <p>{product.description}</p>
        </div>
        <div className="product-footer">
          <strong>{formatPrice(product.priceCents)}</strong>
          {quantity >= 99 && product.isAvailable ? (
            <Button size="small" variant="secondary" disabled aria-label={`Maximum quantity reached for ${product.name}`}>Max quantity</Button>
          ) : (
          <Button
            size="small"
            variant={quantity ? "secondary" : "primary"}
            disabled={!product.isAvailable}
            onClick={() => onAdd(product)}
            aria-label={`Add ${product.name} to cart`}
          >
            <Plus size={16} /> {quantity ? `Add (${quantity})` : "Add +"}
          </Button>
          )}
        </div>
      </div>
    </article>
  );
}
