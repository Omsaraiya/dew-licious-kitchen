export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  imageUrl: string;
  isVegetarian: boolean;
  isAvailable: boolean;
  categoryId: string;
  category: Category;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type OrderStatus = "RECEIVED" | "PREPARING" | "DISPATCHED" | "DELIVERED" | "CANCELLED";

export interface AdminOrder {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  notes: string | null;
  subtotalCents: number;
  status: OrderStatus;
  paymentStatus: "PENDING" | "PAID" | "FAILED";
  createdAt: string;
  items: { id: string; productName: string; unitPriceCents: number; quantity: number }[];
}
