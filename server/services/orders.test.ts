import assert from "node:assert/strict";
import test from "node:test";
import { OrderStatus } from "@prisma/client";
import { canTransitionOrderStatus, createOrderSchema, normalizeOrderItems } from "./orders.js";

test("validates checkout details and rejects malformed contact data", () => {
  const validOrder = {
    customerName: "Alex Morgan",
    phone: "+1 (555) 123-4567",
    address: "100 Market Street, Apt 2",
    items: [{ productId: "bowl-1", quantity: 2 }]
  };
  assert.equal(createOrderSchema.safeParse(validOrder).success, true);
  assert.equal(createOrderSchema.safeParse({ ...validOrder, phone: "call me" }).success, false);
  assert.equal(createOrderSchema.safeParse({ ...validOrder, phone: "-------" }).success, false);
  assert.equal(createOrderSchema.safeParse({ ...validOrder, address: "short" }).success, false);
  assert.equal(createOrderSchema.safeParse({ ...validOrder, items: [] }).success, false);
});

test("combines duplicate product lines and prevents quantities over 99", () => {
  const items = [
    { productId: "bowl-1", quantity: 2 },
    { productId: "bowl-1", quantity: 3 }
  ];
  assert.deepEqual(normalizeOrderItems(items), [{ productId: "bowl-1", quantity: 5 }]);
  assert.equal(createOrderSchema.safeParse({
    customerName: "Alex",
    phone: "5551234567",
    address: "100 Market Street",
    items: [{ productId: "bowl-1", quantity: 99 }, { productId: "bowl-1", quantity: 1 }]
  }).success, false);
});

test("allows only valid forward order transitions and cancellation before dispatch", () => {
  assert.equal(canTransitionOrderStatus(OrderStatus.RECEIVED, OrderStatus.PREPARING), true);
  assert.equal(canTransitionOrderStatus(OrderStatus.PREPARING, OrderStatus.DISPATCHED), true);
  assert.equal(canTransitionOrderStatus(OrderStatus.DISPATCHED, OrderStatus.DELIVERED), true);
  assert.equal(canTransitionOrderStatus(OrderStatus.RECEIVED, OrderStatus.CANCELLED), true);
  assert.equal(canTransitionOrderStatus(OrderStatus.DISPATCHED, OrderStatus.CANCELLED), false);
  assert.equal(canTransitionOrderStatus(OrderStatus.DELIVERED, OrderStatus.PREPARING), false);
});
