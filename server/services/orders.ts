import { OrderStatus, type OrderStatus as OrderStatusType } from "@prisma/client";
import { checkoutSchema, normalizeOrderItems } from "../../shared/checkout-validation.js";

export const createOrderSchema = checkoutSchema;
export { normalizeOrderItems };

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
