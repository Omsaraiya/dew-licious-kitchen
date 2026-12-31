import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL");
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS"
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return Response.json({ message: "Method not allowed." }, { status: 405, headers: corsHeaders });
  }

  if (!supabaseUrl || !serviceRoleKey) {
    return Response.json({ message: "Order service is not configured." }, { status: 500, headers: corsHeaders });
  }

  try {
    const body = await request.json();
    const items = body.items as { productId: string; quantity: number }[];
    const customerName = String(body.customerName ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const address = String(body.address ?? "").trim();
    const notes = String(body.notes ?? "").trim();

    if (!customerName || !phone || !address || !Array.isArray(items) || items.length === 0) {
      return Response.json({ message: "Please check your contact details and cart." }, { status: 400, headers: corsHeaders });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const productIds = [...new Set(items.map((item) => item.productId))];
    const { data: products, error: productsError } = await supabase
      .from("products")
      .select("id,name,price_cents,is_available")
      .in("id", productIds);

    if (productsError) throw productsError;
    if (!products || products.length !== productIds.length) {
      return Response.json({ message: "One or more items are no longer available." }, { status: 409, headers: corsHeaders });
    }

    const normalized = new Map<string, number>();
    for (const item of items) {
      if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
        return Response.json({ message: "Please check item quantities." }, { status: 400, headers: corsHeaders });
      }
      normalized.set(item.productId, Math.min(99, (normalized.get(item.productId) ?? 0) + item.quantity));
    }

    const productById = new Map(products.map((product) => [product.id, product]));
    let subtotalCents = 0;
    for (const [productId, quantity] of normalized) {
      const product = productById.get(productId);
      if (!product || !product.is_available) {
        return Response.json({ message: "One or more items are sold out." }, { status: 409, headers: corsHeaders });
      }
      subtotalCents += product.price_cents * quantity;
    }

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .insert({
        customer_name: customerName,
        phone,
        address,
        notes: notes || null,
        subtotal_cents: subtotalCents
      })
      .select("id")
      .single();

    if (orderError) throw orderError;

    const orderItems = [...normalized].map(([productId, quantity]) => {
      const product = productById.get(productId)!;
      return {
        order_id: order.id,
        product_id: productId,
        product_name: product.name,
        unit_price_cents: product.price_cents,
        quantity
      };
    });

    const { error: itemsError } = await supabase.from("order_items").insert(orderItems);
    if (itemsError) {
      await supabase.from("orders").delete().eq("id", order.id);
      throw itemsError;
    }

    return Response.json({ orderId: order.id, message: "Your order is in the kitchen!" }, { status: 201, headers: corsHeaders });
  } catch (error) {
    console.error(error);
    return Response.json({ message: "Couldn't place your order." }, { status: 500, headers: corsHeaders });
  }
});
