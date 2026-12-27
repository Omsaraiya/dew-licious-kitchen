import type { AdminOrder, Category, Product, OrderStatus } from "../types";

const API_URL = import.meta.env.VITE_API_URL ?? "/api";

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  try {
    const response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: { "Content-Type": "application/json", ...options.headers }
    });
    const contentType = response.headers.get("content-type") ?? "";
    const data: unknown = contentType.includes("application/json") ? await response.json() : null;
    if (!response.ok) {
      const message =
        typeof data === "object" && data !== null && "message" in data && typeof data.message === "string"
          ? data.message
          : "The request could not be completed.";
      throw new Error(message);
    }
    return data as T;
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === "Failed to fetch") {
        throw new Error("We couldn't reach the kitchen. Please try again in a moment.");
      }
      throw error;
    }
    throw new Error("Something went wrong. Please try again.");
  }
}

export const getCategories = () => request<Category[]>("/categories");
export const getProducts = () => request<Product[]>("/products");

export interface CheckoutDetails {
  customerName: string;
  phone: string;
  address: string;
  notes: string;
  items: { productId: string; quantity: number }[];
}

export const createOrder = (details: CheckoutDetails) =>
  request<{ orderId: string; message: string }>("/orders", {
    method: "POST",
    body: JSON.stringify(details)
  });

export const adminLogin = (key: string) =>
  request<{ authenticated: boolean }>("/admin/login", { method: "POST", body: JSON.stringify({ key }) });
export const adminLogout = () =>
  request<{ authenticated: boolean }>("/admin/logout", { method: "POST" });
export const getAdminSession = () =>
  request<{ authenticated: boolean }>("/admin/session");

export const getAdminOrders = () =>
  request<AdminOrder[]>("/admin/orders");

export const updateOrderStatus = (id: string, status: OrderStatus) =>
  request<AdminOrder>(`/admin/orders/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status })
  });

export const updateAvailability = (id: string, isAvailable: boolean) =>
  request<Product>(`/admin/products/${id}/availability`, {
    method: "PATCH",
    body: JSON.stringify({ isAvailable })
  });
