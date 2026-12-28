import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Instagram, Leaf, MapPin, Sparkles } from "lucide-react";
import { Link, Route, Routes } from "react-router-dom";
import { AdminBoard } from "./components/AdminBoard";
import { Button } from "./components/Button";
import { CartBar } from "./components/CartBar";
import { CategoryNav } from "./components/CategoryNav";
import { CheckoutModal, type CheckoutForm } from "./components/CheckoutModal";
import { ProductCard } from "./components/ProductCard";
import { Toast, type ToastMessage } from "./components/Toast";
import { createOrder, getCategories, getProducts } from "./services/api";
import { addProduct, loadCart, saveCart } from "./services/cart";
import type { CartItem, Category, Product } from "./types";

function Storefront() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>(loadCart);
  const [activeCategory, setActiveCategory] = useState("all");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [loadError, setLoadError] = useState("");
  const [menuLoading, setMenuLoading] = useState(true);
  const submittingRef = useRef(false);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  const loadMenu = useCallback(async () => {
    setMenuLoading(true);
    setLoadError("");
    try {
      const [nextCategories, nextProducts] = await Promise.all([getCategories(), getProducts()]);
      setCategories(nextCategories);
      setProducts(nextProducts);
      setCart((current) => {
        const byId = new Map<string, CartItem>();
        let adjusted = false;
        for (const item of current) {
          const liveProduct = nextProducts.find((product) => product.id === item.product.id);
          if (!liveProduct || !liveProduct.isAvailable) {
            adjusted = true;
            continue;
          }
          const existing = byId.get(item.product.id);
          if (existing) {
            adjusted = true;
            byId.set(item.product.id, { ...existing, product: liveProduct, quantity: Math.min(99, existing.quantity + item.quantity) });
          } else {
            byId.set(item.product.id, { ...item, product: liveProduct });
          }
        }
        if (adjusted) setToast({ type: "error", text: "Unavailable items were removed and duplicate cart entries were combined." });
        return [...byId.values()];
      });
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : "Couldn't load the menu.");
    } finally {
      setMenuLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMenu();
  }, [loadMenu]);

  const visibleProducts = useMemo(
    () => activeCategory === "all" ? products : products.filter((product) => product.categoryId === activeCategory),
    [products, activeCategory]
  );

  function handleAdd(product: Product) {
    if (cart.find((item) => item.product.id === product.id)?.quantity === 99) {
      setToast({ type: "error", text: "The maximum quantity for one item is 99." });
      return;
    }
    setCart((current) => addProduct(current, product));
    setToast({ type: "success", text: `${product.name} added to your bag.` });
  }

  async function submitOrder(form: CheckoutForm) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await createOrder({
        ...form,
        items: cart.map((item) => ({ productId: item.product.id, quantity: item.quantity }))
      });
      setCart([]);
      setCheckoutOpen(false);
      setToast({ type: "success", text: `${result.message} Order ${result.orderId.slice(-6).toUpperCase()}.` });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (error) {
      throw error instanceof Error ? error : new Error("Couldn't place your order.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  return (
    <div className="storefront">
      <header className="site-header">
        <Link to="/" className="brand"><span className="brand-mark">d.</span><span>Dew-licious <small>KITCHEN</small></span></Link>
        <nav className="header-links" aria-label="Main navigation"><a href="#menu">Our menu</a><a href="#story">Our story</a><Link to="/admin">Kitchen login</Link></nav>
        <a className="header-order" href="#menu">Order now <ArrowDown size={15} /></a>
      </header>

      <main>
        <section className="hero">
          <div className="hero-copy">
            <div className="hero-kicker"><span className="kicker-sparkle"><Sparkles size={14} /></span> GOOD FOOD, GENTLE MOOD</div>
            <h1>A little joy<br />in <span>every bite.</span></h1>
            <p>Fresh, feel-good food made with a little sunshine and a lot of love. Your new happy place, delivered.</p>
            <a href="#menu" className="hero-cta">Find your feel-good <span><ArrowDown size={17} /></span></a>
            <div className="hero-note"><span className="avatar-stack"><i>🌱</i><i>🥑</i><i>🍓</i></span><span>Loved by <strong>2,000+</strong> happy eaters</span></div>
          </div>
          <div className="hero-art">
            <img src="https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=1200&q=90" alt="Colorful fresh food bowl" />
            <div className="image-sticker"><span>MADE FRESH</span><strong>with love</strong><span>✳ EVERY DAY ✳</span></div>
            <div className="hero-leaf"><Leaf size={24} /></div>
            <div className="hero-caption">Fresh picks, happy plates.</div>
          </div>
          <span className="hero-decoration decor-one">✳</span><span className="hero-decoration decor-two">✽</span>
        </section>

        <section className="promise-strip" id="story">
          <div><span className="promise-icon">🌿</span><span><strong>Fresh, always</strong><small>Little batches, every day</small></span></div>
          <div><span className="promise-icon">💛</span><span><strong>Feel-good ingredients</strong><small>Thoughtful & full of flavor</small></span></div>
          <div><span className="promise-icon">🛵</span><span><strong>At your doorstep</strong><small>Made with love, delivered</small></span></div>
        </section>

        <section className="menu-section" id="menu">
          <div className="section-heading">
            <div><p className="eyebrow">The good stuff</p><h2>A menu to <span>make you smile.</span></h2></div>
            <p>Good food should feel like a little love note<br className="desktop-break" /> to yourself. Start with a favorite.</p>
          </div>
          <CategoryNav categories={categories} activeCategory={activeCategory} onSelect={setActiveCategory} />
          {menuLoading ? (
            <div className="menu-loading menu-loading-skeleton" aria-label="Loading menu" aria-busy="true">
              {[0, 1, 2].map((item) => <div className="menu-skeleton-card" key={item}><span /><div /></div>)}
            </div>
          ) : loadError ? (
            <div className="menu-error"><span>🥣</span><h3>Our menu is taking a little breather.</h3><p>{loadError}</p><Button variant="secondary" onClick={() => void loadMenu()} disabled={menuLoading}>{menuLoading ? "Loading..." : "Try again"}</Button></div>
          ) : visibleProducts.length ? (
            <div className="product-grid">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  quantity={cart.find((item) => item.product.id === product.id)?.quantity ?? 0}
                  onAdd={handleAdd}
                />
              ))}
            </div>
          ) : (
            <div className="menu-empty"><span>🍽️</span><h3>Nothing on this menu just yet.</h3><p>Please check back soon.</p></div>
          )}
        </section>
        <section className="closing-note">
          <span className="closing-doodle">✳</span><p>A good meal is a little reminder<br />to <em>take care of you.</em></p><span>Made fresh, just for you — Dew-licious Kitchen</span>
        </section>
      </main>

      <footer className="site-footer">
        <Link to="/" className="brand footer-brand"><span className="brand-mark">d.</span><span>Dew-licious <small>KITCHEN</small></span></Link>
        <p>Fresh food, happy hearts. Made daily with a little extra love.</p>
        <div className="footer-links"><a href="https://instagram.com" target="_blank" rel="noreferrer"><Instagram size={16} /> Instagram</a><a href="mailto:hello@dewlicious.example">hello@dewlicious.example</a><a href="tel:+15551234567">+1 (555) 123-4567</a><span><MapPin size={15} /> Made in your neighborhood</span></div>
        <small className="copyright">© {new Date().getFullYear()} Dew-licious Kitchen</small>
      </footer>
      <CartBar
        items={cart}
        onCheckout={() => setCheckoutOpen(true)}
        onQuantityChange={(productId, quantity) => {
          setCart((current) => quantity <= 0
            ? current.filter((item) => item.product.id !== productId)
            : current.map((item) => item.product.id === productId
              ? { ...item, quantity: Math.min(99, quantity) }
              : item));
        }}
        onRemove={(productId) => setCart((current) => current.filter((item) => item.product.id !== productId))}
      />
      {checkoutOpen && <CheckoutModal items={cart} busy={submitting} onClose={() => setCheckoutOpen(false)} onSubmit={submitOrder} />}
      {toast && <Toast message={toast} onClose={() => setToast(null)} />}
    </div>
  );
}

function AdminPage() {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  return <><AdminBoard setToast={setToast} />{toast && <Toast message={toast} onClose={() => setToast(null)} />}</>;
}

function NotFound() {
  return (
    <main className="not-found"><span>🥄</span><p className="eyebrow">404 · wrong turn</p><h1>Nothing tasty<br />to see here.</h1><p>This page seems to have wandered off the menu.</p><Link to="/" className="button button-primary">Back to the good stuff</Link></main>
  );
}

export default function App() {
  return <Routes><Route path="/" element={<Storefront />} /><Route path="/admin" element={<AdminPage />} /><Route path="*" element={<NotFound />} /></Routes>;
}
