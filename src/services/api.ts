import { supabase } from "../lib/supabase";
import type { AdminOrder, Category, OrderStatus, Product } from "../types";

function toCategory(row: any): Category {
  return { id: row.id, name: row.name, slug: row.slug };
}

function toProduct(row: any): Product {
  const category = row.category ?? { id: row.category_id, name: "", slug: "" };
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    priceCents: row.price_cents,
    imageUrl: row.image_url,
    isVegetarian: row.is_vegetarian,
    isAvailable: row.is_available,
    categoryId: row.category_id,
    category: toCategory(category)
  };
}

export const getCategories = async () => {
  const { data, error } = await supabase
    .from("categories")
    .select("id,name,slug")
    .order("name");
  if (error) throw error;
  return (data ?? []).map(toCategory);
};

export const getProducts = async () => {
  const { data, error } = await supabase
    .from("products")
    .select("*,category:categories(id,name,slug)")
    .order("name");
  if (error) throw error;
  return (data ?? []).map(toProduct);
};

export interface ProductInput {
  name: string;
  description: string;
  priceCents: number;
  imageUrl: string;
  isVegetarian: boolean;
  isAvailable: boolean;
  categoryId: string;
}

export const createCategory = async (name: string) => {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const { data, error } = await supabase
    .from("categories")
    .insert({ name: name.trim(), slug })
    .select("id,name,slug")
    .single();
  if (error) throw error;
  return toCategory(data);
};

export const createProduct = async (input: ProductInput) => {
  const { data, error } = await supabase
    .from("products")
    .insert({
      name: input.name,
      description: input.description,
      price_cents: input.priceCents,
      image_url: input.imageUrl,
      is_vegetarian: input.isVegetarian,
      is_available: input.isAvailable,
      category_id: input.categoryId
    })
    .select("*,category:categories(id,name,slug)")
    .single();
  if (error) throw error;
  return toProduct(data);
};

export const updateProduct = async (id: string, input: ProductInput) => {
  const { data, error } = await supabase
    .from("products")
    .update({
      name: input.name,
      description: input.description,
      price_cents: input.priceCents,
      image_url: input.imageUrl,
      is_vegetarian: input.isVegetarian,
      is_available: input.isAvailable,
      category_id: input.categoryId
    })
    .eq("id", id)
    .select("*,category:categories(id,name,slug)")
    .single();
  if (error) throw error;
  return toProduct(data);
};

export const deleteProduct = async (id: string) => {
  const { error } = await supabase.from("products").delete().eq("id", id);
  if (error) throw error;
};

export const uploadProductImage = async (file: File) => {
  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from("cafe-images").upload(path, file, {
    cacheControl: "3600",
    upsert: false
  });
  if (error) throw error;
  const { data } = supabase.storage.from("cafe-images").getPublicUrl(path);
  return data.publicUrl;
};

export interface CheckoutDetails {
  customerName: string;
  phone: string;
  address: string;
  notes: string;
  items: { productId: string; quantity: number }[];
}

export const createOrder = async (details: CheckoutDetails) => {
  const { data, error } = await supabase.functions.invoke("create-order", { body: details });
  if (error) throw error;
  return data as { orderId: string; message: string };
};

export const adminLogin = async (email: string, password: string) => {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { authenticated: true };
};

export const adminLogout = async () => {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  return { authenticated: false };
};

export const getAdminSession = async () => {
  const { data, error } = await supabase.auth.getUser();
  if (error) return { authenticated: false };
  return { authenticated: Boolean(data.user?.app_metadata?.is_admin) };
};

export const getAdminOrders = async () => {
  const { data, error } = await supabase
    .from("orders")
    .select("*,items:order_items(*)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []).map((row: any) => ({
    id: row.id,
    customerName: row.customer_name,
    phone: row.phone,
    address: row.address,
    notes: row.notes,
    subtotalCents: row.subtotal_cents,
    status: row.status,
    paymentStatus: row.payment_status,
    createdAt: row.created_at,
    items: (row.items ?? []).map((item: any) => ({
      id: item.id,
      productName: item.product_name,
      unitPriceCents: item.unit_price_cents,
      quantity: item.quantity
    }))
  })) as AdminOrder[];
};

export const updateOrderStatus = async (id: string, status: OrderStatus) => {
  const { data, error } = await supabase.from("orders").update({ status }).eq("id", id).select("*").single();
  if (error) throw error;
  return data as AdminOrder;
};

export const updateAvailability = async (id: string, isAvailable: boolean) => {
  const { data, error } = await supabase
    .from("products")
    .update({ is_available: isAvailable })
    .eq("id", id)
    .select("*")
    .single();
  if (error) throw error;
  return toProduct(data);
};
