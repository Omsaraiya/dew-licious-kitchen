import type { CartItem, Product } from "../types";

const CART_STORAGE_KEY = "dew-licious-cart";

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null || !("product" in value) || !("quantity" in value)) {
    return false;
  }
  const product = value.product;
  return typeof value.quantity === "number" && Number.isInteger(value.quantity) && value.quantity > 0 && value.quantity <= 99 &&
    typeof product === "object" && product !== null &&
    "id" in product && typeof product.id === "string" &&
    "name" in product && typeof product.name === "string" &&
    "priceCents" in product && typeof product.priceCents === "number" && Number.isFinite(product.priceCents) && product.priceCents >= 0 &&
    "imageUrl" in product && typeof product.imageUrl === "string" &&
    "description" in product && typeof product.description === "string" &&
    "isVegetarian" in product && typeof product.isVegetarian === "boolean" &&
    "isAvailable" in product && typeof product.isAvailable === "boolean" &&
    "categoryId" in product && typeof product.categoryId === "string" &&
    "category" in product && typeof product.category === "object" && product.category !== null &&
    "id" in product.category && typeof product.category.id === "string" &&
    "name" in product.category && typeof product.category.name === "string" &&
    "slug" in product.category && typeof product.category.slug === "string";
}

export function loadCart(): CartItem[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter(isCartItem);
  } catch (error) {
    console.error("Could not restore the saved cart:", error);
    return [];
  }
}

export function saveCart(cart: CartItem[]) {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch (error) {
    console.error("Could not save the cart:", error);
  }
}

export function addProduct(cart: CartItem[], product: Product): CartItem[] {
  const existing = cart.find((item) => item.product.id === product.id);
  if (existing) {
    if (existing.quantity >= 99) return cart;
    return cart.map((item) =>
      item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
    );
  }
  return [...cart, { product, quantity: 1 }];
}
