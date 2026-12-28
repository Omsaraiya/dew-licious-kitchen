import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import { OrderStatus, Prisma, type OrderStatus as OrderStatusType } from "@prisma/client";
import { config } from "./config.js";
import { prisma } from "./prisma.js";
import { canTransitionOrderStatus, createOrderSchema, normalizeOrderItems } from "./services/orders.js";

class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "HttpError";
  }
}

const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 600,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests. Please wait a little and try again." }
});

const checkoutRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many order attempts. Please wait before trying again." }
});

const adminRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many dashboard requests. Please wait and try again." }
});

function asyncHandler(
  handler: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    void handler(req, res, next).catch(next);
  };
}

const ADMIN_COOKIE = "dew_admin_session";

function safeEqualText(supplied: string, expected: string) {
  const suppliedBytes = Buffer.from(supplied);
  const expectedBytes = Buffer.from(expected);
  return suppliedBytes.length === expectedBytes.length && timingSafeEqual(suppliedBytes, expectedBytes);
}

function sessionSigningKey() {
  return createHmac("sha256", "dew-licious-admin-session").update(config.adminApiKey).digest();
}

function createAdminSessionCookie() {
  const expiresAt = Date.now() + 8 * 60 * 60 * 1000;
  const nonce = randomBytes(18).toString("base64url");
  const payload = Buffer.from(`${expiresAt}.${nonce}`).toString("base64url");
  const signature = createHmac("sha256", sessionSigningKey()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

function verifyAdminSessionCookie(token: string | undefined) {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  const expected = createHmac("sha256", sessionSigningKey()).update(payload).digest("base64url");
  const supplied = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (supplied.length !== expectedBuffer.length || !timingSafeEqual(supplied, expectedBuffer)) return false;
  try {
    const [expiresAt] = Buffer.from(payload, "base64url").toString("utf8").split(".");
    return Number(expiresAt) > Date.now();
  } catch {
    return false;
  }
}

function readCookie(req: Request, name: string) {
  const cookie = (req.headers.cookie ?? "").split(";").map((item) => item.trim()).find((item) => item.startsWith(`${name}=`));
  return cookie ? decodeURIComponent(cookie.slice(name.length + 1)) : undefined;
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  if (!verifyAdminSessionCookie(readCookie(req, ADMIN_COOKIE))) {
    res.status(401).json({ message: "Admin access required." });
    return;
  }
  next();
}

function isOrderStatus(value: unknown): value is OrderStatusType {
  return typeof value === "string" && Object.values(OrderStatus).some((status) => status === value);
}

function errorStatus(error: unknown): number {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === "P2025") return 404;
    if (error.code === "P2002" || error.code === "P2034") return 409;
  }
  if (
    typeof error === "object" && error !== null && "status" in error &&
    typeof error.status === "number" && error.status >= 400 && error.status < 500
  ) {
    return error.status;
  }
  return 500;
}

function errorMessage(error: unknown, status: number): string {
  if (error instanceof HttpError) return error.message;
  if (status === 404) return "The requested record could not be found.";
  if (status === 409) return "This request conflicts with the latest data. Please refresh and try again.";
  if (status === 413) return "This request is too large.";
  if (status === 400 && error instanceof SyntaxError) return "The request body must be valid JSON.";
  return "Something went wrong. Please try again.";
}

export function createApp() {
  const app = express();
  const allowedOrigins = new Set([
    ...config.corsOrigins,
    ...(config.environment === "development"
      ? ["http://localhost:5173", "http://127.0.0.1:5173"]
      : [])
  ]);
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxyHops);

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        connectSrc: ["'self'", ...config.corsOrigins],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        imgSrc: ["'self'", "data:", "https://images.unsplash.com"],
        objectSrc: ["'none'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        upgradeInsecureRequests: config.environment === "production" ? [] : null
      }
    }
  }));
  app.use((req, res, next) => {
    const origin = req.get("origin");
    const requestOrigin = `${req.protocol}://${req.get("host")}`;
    if (origin && origin !== requestOrigin && !allowedOrigins.has(origin)) {
      res.status(403).json({ message: "This origin is not allowed." });
      return;
    }
    cors({ origin: origin ?? false, credentials: true })(req, res, next);
  });
  app.use(express.json({ limit: "32kb" }));
  app.use("/api", apiRateLimit);

  app.post("/api/admin/login", adminRateLimit, asyncHandler(async (req, res) => {
    const submitted = typeof req.body?.key === "string" ? req.body.key : "";
    if (!safeEqualText(submitted, config.adminApiKey)) {
      res.status(401).json({ message: "Invalid admin key." });
      return;
    }
    const secure = config.environment === "production";
    res.setHeader("Set-Cookie", `${ADMIN_COOKIE}=${createAdminSessionCookie()}; Path=/api/admin; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}; Max-Age=28800`);
    res.json({ authenticated: true });
  }));

  app.post("/api/admin/logout", adminRateLimit, (_req, res) => {
    const secure = config.environment === "production";
    res.setHeader("Set-Cookie", `${ADMIN_COOKIE}=; Path=/api/admin; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}; Max-Age=0`);
    res.json({ authenticated: false });
  });

  app.get("/api/admin/session", adminRateLimit, (req, res) => {
    res.json({ authenticated: verifyAdminSessionCookie(readCookie(req, ADMIN_COOKIE)) });
  });

  app.get("/api/health/live", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/health/ready", asyncHandler(async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ready" });
    } catch (error) {
      console.error("Database readiness check failed:", error);
      res.status(503).json({ status: "not_ready", message: "The database is temporarily unavailable." });
    }
  }));
  app.get("/api/ready", asyncHandler(async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: "ready" });
    } catch (error) {
      console.error("Database readiness check failed:", error);
      res.status(503).json({ status: "not_ready", message: "The database is temporarily unavailable." });
    }
  }));

  app.get("/api/categories", asyncHandler(async (_req, res) => {
    const categories = await prisma.category.findMany({
      where: { slug: { notIn: ["brunch", "bowls", "treats"] } },
      orderBy: { name: "asc" },
      include: { products: { orderBy: { name: "asc" } } }
    });
    res.json(categories);
  }));

  app.get("/api/products", asyncHandler(async (_req, res) => {
    const products = await prisma.product.findMany({
      where: { category: { slug: { notIn: ["brunch", "bowls", "treats"] } } },
      include: { category: true },
      orderBy: { name: "asc" }
    });
    res.json(products);
  }));

  app.post("/api/orders", checkoutRateLimit, asyncHandler(async (req, res) => {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Please check your contact details and cart." });
      return;
    }

    const orderItems = normalizeOrderItems(parsed.data.items);
    const result = await prisma.$transaction(async (transaction) => {
      const products = await transaction.product.findMany({
        where: { id: { in: orderItems.map((item) => item.productId) } }
      });
      if (products.length !== orderItems.length) {
        throw new HttpError(409, "One or more items are no longer available. Please refresh your cart.");
      }

      const productById = new Map(products.map((product) => [product.id, product]));
      const unavailable = products.find((product) => !product.isAvailable);
      if (unavailable) {
        throw new HttpError(409, `${unavailable.name} is sold out. Please update your cart.`);
      }
      if (products.some((product) => !Number.isSafeInteger(product.priceCents) || product.priceCents < 0)) {
        throw new HttpError(409, "A menu price is invalid. Please contact the kitchen.");
      }

      const subtotalCents = orderItems.reduce(
        (sum, item) => sum + productById.get(item.productId)!.priceCents * item.quantity,
        0
      );
      if (!Number.isSafeInteger(subtotalCents) || subtotalCents > 2_147_483_647) {
        throw new HttpError(400, "The order total is too large to process.");
      }
      return transaction.order.create({
        data: {
          customerName: parsed.data.customerName,
          phone: parsed.data.phone,
          address: parsed.data.address,
          notes: parsed.data.notes || null,
          subtotalCents,
          items: {
            create: orderItems.map((item) => {
              const product = productById.get(item.productId)!;
              return {
                productId: product.id,
                productName: product.name,
                unitPriceCents: product.priceCents,
                quantity: item.quantity
              };
            })
          }
        },
        include: { items: true }
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });

    res.status(201).json({ orderId: result.id, message: "Your order is in the kitchen!" });
  }));

  app.get("/api/admin/orders", adminRateLimit, requireAdmin, asyncHandler(async (_req, res) => {
    const orders = await prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: "desc" },
      take: 200
    });
    res.json(orders);
  }));

  app.patch("/api/admin/orders/:id/status", adminRateLimit, requireAdmin, asyncHandler(async (req, res) => {
    const requestedStatus: unknown = req.body?.status;
    if (!isOrderStatus(requestedStatus)) {
      res.status(400).json({ message: "Choose a valid order status." });
      return;
    }
    const order = await prisma.order.findUnique({ where: { id: req.params.id } });
    if (!order) {
      res.status(404).json({ message: "The requested order could not be found." });
      return;
    }
    if (!canTransitionOrderStatus(order.status, requestedStatus)) {
      res.status(409).json({ message: "That order status change is not allowed." });
      return;
    }
    const updateResult = await prisma.order.updateMany({
      where: { id: order.id, status: order.status },
      data: { status: requestedStatus }
    });
    if (updateResult.count === 0) {
      throw new HttpError(409, "The order changed while you were updating it. Refresh and try again.");
    }
    const updated = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { items: true }
    });
    res.json(updated);
  }));

  app.patch("/api/admin/products/:id/availability", adminRateLimit, requireAdmin, asyncHandler(async (req, res) => {
    if (typeof req.body?.isAvailable !== "boolean") {
      res.status(400).json({ message: "Choose whether this item is in stock." });
      return;
    }
    const product = await prisma.product.update({
      where: { id: req.params.id },
      data: { isAvailable: req.body.isAvailable }
    });
    res.json(product);
  }));

  app.use("/api", (_req, res) => res.status(404).json({ message: "That API route could not be found." }));

  if (config.environment === "production") {
    const webRoot = resolve(process.cwd(), "dist");
    if (!existsSync(resolve(webRoot, "index.html"))) {
      throw new Error("The frontend build is missing. Run `npm run build` before starting in production.");
    }
    app.use(express.static(webRoot, {
      index: false,
      maxAge: "1d",
      setHeaders(response, filePath) {
        if (filePath.includes(`${resolve(webRoot, "assets")}`)) {
          response.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      }
    }));
    app.get("*", (_req, res) => res.sendFile(resolve(webRoot, "index.html")));
  }

  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = errorStatus(error);
    if (status === 500) console.error("API request failed:", error);
    res.status(status).json({ message: errorMessage(error, status) });
  });

  return app;
}
