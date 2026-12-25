import { OrderStatus, type OrderStatus as OrderStatusType } from "@prisma/client";
import { z } from "zod";

const orderItemSchema = z.object({
  productId: z.string().trim().min(1).max(100),
  quantity: z.number().int().min(1).max(99)
});

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(100),
  phone: z.string().trim()
    .regex(/^[+\d\s()-]{7,20}$/)
    .refine((value) => value.replace(/\D/g, "").length >= 7),
  address: z.string().trim().min(8).max(500),
  notes: z.string().trim().max(1000).optional().default(""),
  items: z.array(orderItemSchema).min(1).max(100)
}).superRefine((order, context) => {
  const quantities = new Map<string, number>();
  for (const item of order.items) {
    const quantity = (quantities.get(item.productId) ?? 0) + item.quantity;
    if (quantity > 99) {
      context.addIssue({
        code: "custom",
        path: ["items"],
        message: "An item quantity cannot exceed 99."
      });
      return;
    }
    quantities.set(item.productId, quantity);
  }
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type NormalizedOrderItem = { productId: string; quantity: number };

export function normalizeOrderItems(items: CreateOrderInput["items"]): NormalizedOrderItem[] {
  const quantities = new Map<string, number>();
  for (const item of items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }
  return [...quantities].map(([productId, quantity]) => ({ productId, quantity }));
}

const transitions: Record<OrderStatusType, readonly OrderStatusType[]> = {
  [OrderStatus.RECEIVED]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],
  [OrderStatus.PREPARING]: [OrderStatus.DISPATCHED, OrderStatus.CANCELLED],
  [OrderStatus.DISPATCHED]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: []
};

export function canTransitionOrderStatus(current: OrderStatusType, next: OrderStatusType): boolean {
  return transitions[current].includes(next);
}
