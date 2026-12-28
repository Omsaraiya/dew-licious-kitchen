import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowRight, ChefHat, Clock3, LogOut, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { adminLogin, adminLogout, getAdminOrders, getAdminSession, getProducts, updateAvailability, updateOrderStatus } from "../services/api";
import type { AdminOrder, OrderStatus, Product } from "../types";
import { formatPrice, formatTime } from "../utils/format";
import { Button } from "./Button";
import type { ToastMessage } from "./Toast";

const columns: { status: OrderStatus; title: string; next?: OrderStatus }[] = [
  { status: "RECEIVED", title: "New orders", next: "PREPARING" },
  { status: "PREPARING", title: "Preparing", next: "DISPATCHED" },
  { status: "DISPATCHED", title: "Out for delivery", next: "DELIVERED" },
  { status: "DELIVERED", title: "Completed" },
  { status: "CANCELLED", title: "Cancelled" }
];

export function AdminBoard({ setToast }: { setToast: (message: ToastMessage) => void }) {
  const [authenticated, setAuthenticated] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState("");
  const [busyOrderIds, setBusyOrderIds] = useState<Set<string>>(() => new Set());
  const [busyProductIds, setBusyProductIds] = useState<Set<string>>(() => new Set());
  const [orderSearch, setOrderSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | OrderStatus>("ALL");
  const sessionCheckedRef = useRef(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setDashboardError("");
    try {
      const [nextOrders, nextProducts] = await Promise.all([getAdminOrders(), getProducts()]);
      setOrders(nextOrders);
      setProducts(nextProducts);
    } catch (error) {
      setOrders([]);
      setProducts([]);
      setDashboardError(error instanceof Error ? error.message : "Couldn't load the kitchen dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (sessionCheckedRef.current) return;
    sessionCheckedRef.current = true;
    getAdminSession()
      .then((session) => {
        setAuthenticated(session.authenticated);
        if (session.authenticated) void loadDashboard();
      })
      .catch((error: unknown) => {
        setAuthenticated(false);
        setDashboardError(error instanceof Error ? error.message : "Couldn't check your admin session.");
      })
      .finally(() => setSessionLoading(false));
  }, [loadDashboard]);

  useEffect(() => {
    if (!authenticated) return;
    const intervalId = window.setInterval(() => {
      void getAdminOrders()
        .then(setOrders)
        .catch((error: unknown) => {
          setOrders([]);
          setProducts([]);
          setDashboardError(error instanceof Error ? error.message : "Couldn't refresh orders.");
        });
    }, 60_000);
    return () => window.clearInterval(intervalId);
  }, [authenticated, setToast]);

  const filteredOrders = useMemo(() => {
    const query = orderSearch.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== "ALL" && order.status !== statusFilter) return false;
      if (!query) return true;
      return order.id.toLowerCase().includes(query) ||
        order.id.slice(-6).toLowerCase().includes(query) ||
        order.customerName.toLowerCase().includes(query) ||
        order.phone.toLowerCase().includes(query);
    });
  }, [orders, orderSearch, statusFilter]);

  async function changeStatus(order: AdminOrder, status: OrderStatus) {
    setBusyOrderIds((current) => new Set(current).add(order.id));
    try {
      const updated = await updateOrderStatus(order.id, status);
      setOrders((current) => current.map((item) => item.id === order.id ? { ...item, status: updated.status } : item));
      setToast({ type: "success", text: `Order for ${order.customerName} moved to ${status.toLowerCase()}.` });
    } catch (error) {
      setToast({ type: "error", text: error instanceof Error ? error.message : "Couldn't update the order." });
    } finally {
      setBusyOrderIds((current) => {
        const next = new Set(current);
        next.delete(order.id);
        return next;
      });
    }
  }

  async function changeAvailability(product: Product) {
    setBusyProductIds((current) => new Set(current).add(product.id));
    try {
      const updated = await updateAvailability(product.id, !product.isAvailable);
      setProducts((current) => current.map((item) => item.id === product.id ? { ...item, isAvailable: updated.isAvailable } : item));
      setToast({ type: "success", text: `${product.name} marked ${updated.isAvailable ? "in stock" : "sold out"}.` });
    } catch (error) {
      setToast({ type: "error", text: error instanceof Error ? error.message : "Couldn't update menu availability." });
    } finally {
      setBusyProductIds((current) => {
        const next = new Set(current);
        next.delete(product.id);
        return next;
      });
    }
  }

  async function signOut() {
    try { await adminLogout(); } finally { setAuthenticated(false); setEmailInput(""); setPasswordInput(""); }
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    try {
      await adminLogin(emailInput.trim(), passwordInput);
      setAuthenticated(true);
      setPasswordInput("");
      await loadDashboard();
    } catch (error) {
      setToast({ type: "error", text: error instanceof Error ? error.message : "Couldn't sign in." });
    } finally { setLoading(false); }
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <Link to="/" className="brand brand-dark"><span className="brand-mark">d.</span><span>DEW-LICIOUS <small>CAFÉ & KITCHEN</small></span></Link>
        <div className="admin-header-actions">
          {authenticated && <Button variant="quiet" size="small" onClick={() => void loadDashboard()} disabled={loading}><RefreshCw size={15} /><span className="admin-action-label">Refresh</span></Button>}
          {authenticated && <Button variant="quiet" size="small" onClick={() => void signOut()}><LogOut size={15} /><span className="admin-action-label">Sign out</span></Button>}
          <span className="admin-badge"><ShieldCheck size={15} /> Kitchen admin</span>
        </div>
      </header>
      <main className="admin-main">
        <div className="admin-title-row">
          <div><p className="eyebrow">Behind the counter</p><h1>Kitchen dashboard</h1></div>
          <div className="live-status" role="status" aria-label="Orders refresh every 30 seconds"><span /><span className="live-label">Orders refresh every 30 sec</span></div>
        </div>
        {sessionLoading ? (
          <div className="admin-loading" role="status" aria-live="polite">Loading the kitchen dashboard...</div>
        ) : !authenticated ? (
          <>
            {dashboardError && <div className="dashboard-error" role="alert"><span>{dashboardError}</span></div>}
            <form className="admin-login" onSubmit={(event) => void submitLogin(event)}>
              <div className="login-icon"><ChefHat /></div>
              <h2>Welcome to the kitchen</h2>
              <p>Sign in with your authorized kitchen account.</p>
              <label htmlFor="admin-email">Email</label>
              <input id="admin-email" type="email" autoComplete="email" required value={emailInput} onChange={(e) => setEmailInput(e.target.value)} />
              <label htmlFor="admin-password">Password</label>
              <input id="admin-password" type="password" autoComplete="current-password" required value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} />
              <Button type="submit" disabled={loading}>{loading ? "Checking..." : "Open dashboard"}</Button>
            </form>
          </>
        ) : (
          <>
            {dashboardError && (
              <div className="dashboard-error" role="alert">
                <span>{dashboardError}</span>
                <Button variant="secondary" size="small" onClick={() => void loadDashboard()} disabled={loading}>{loading ? "Retrying..." : "Retry"}</Button>
              </div>
            )}
            <section className="menu-stock">
              <div className="stock-heading"><div><h2>Menu availability</h2><p>Toggle dishes as they sell out or come back in.</p></div><span className="stock-count">{products.filter((item) => item.isAvailable).length} available</span></div>
              <div className="stock-list">
                {products.map((product) => (
                  <div className="stock-row" key={product.id}>
                    <span className={`food-indicator ${product.isVegetarian ? "food-veg" : "food-nonveg"}`}><span /></span>
                    <div className="stock-product"><strong>{product.name}</strong><span>{formatPrice(product.priceCents)}</span></div>
                    <button
                      type="button"
                      className={`stock-toggle ${product.isAvailable ? "in-stock" : "sold-stock"}`}
                      onClick={() => void changeAvailability(product)}
                      disabled={busyProductIds.has(product.id)}
                      aria-label={`Mark ${product.name} ${product.isAvailable ? "sold out" : "in stock"}`}
                    >
                      <span />{product.isAvailable ? "In stock" : "Sold out"}
                    </button>
                  </div>
                ))}
              </div>
            </section>
            <section className="orders-section">
              <div className="orders-heading"><div><h2>Order flow</h2><p>Keep every order moving with a tap.</p></div><span className="orders-total"><Clock3 size={15} /> {orders.filter((order) => !["DELIVERED", "CANCELLED"].includes(order.status)).length} active</span></div>
              <div className="order-tools">
                <label className="order-search">
                  <Search size={15} />
                  <input value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} placeholder="Search by order ID, name or phone" />
                </label>
                <div className="status-filter" aria-label="Filter orders by status">
                  {(["ALL", "RECEIVED", "PREPARING", "DISPATCHED", "DELIVERED", "CANCELLED"] as const).map((status) => (
                    <button type="button" key={status} className={statusFilter === status ? "active" : ""} onClick={() => setStatusFilter(status)}>
                      {status === "ALL" ? "All" : columns.find((column) => column.status === status)?.title ?? status.toLowerCase()}
                    </button>
                  ))}
                </div>
              </div>
              {loading ? (
                <div className="admin-loading" role="status">Loading dashboard data...</div>
              ) : !dashboardError && filteredOrders.length === 0 ? (
                <div className="dashboard-empty"><span>📋</span><h3>{orderSearch || statusFilter !== "ALL" ? "No matching orders" : "No orders yet"}</h3><p>{orderSearch || statusFilter !== "ALL" ? "Try another search or status filter." : "New orders will appear here when they come in."}</p></div>
              ) : (
                <div className="kanban">
                {columns.map((column) => {
                  const columnOrders = filteredOrders.filter((order) => order.status === column.status);
                  if (statusFilter !== "ALL" && column.status !== statusFilter) return null;
                  return (
                    <section className="kanban-column" key={column.status}>
                      <div className="kanban-column-heading"><h3>{column.title}</h3><span>{columnOrders.length}</span></div>
                      <div className="order-list">
                        {columnOrders.map((order) => (
                          <article className="order-card" key={order.id}>
                            <div className="order-card-top"><span>#{order.id.slice(-6).toUpperCase()}</span>                            <time dateTime={order.createdAt}>{formatTime(order.createdAt)}</time></div>
                            <h4>{order.customerName}</h4>
                            <a className="order-phone" href={`https://wa.me/${order.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">{order.phone}</a>
                            <p className="order-address">{order.address}</p>
                            <ul>{order.items.map((item) => <li key={item.id}><span>{item.quantity} × {item.productName}</span><strong>{formatPrice(item.unitPriceCents * item.quantity)}</strong></li>)}</ul>
                            {order.notes && <p className="order-notes">Note: {order.notes}</p>}
                            <div className="order-card-bottom"><strong>{formatPrice(order.subtotalCents)}</strong><span className="payment-pending">Payment pending</span></div>
                            {column.next && (
                              <div className="order-actions">
                                <Button
                                  size="small"
                                  className="advance-order"
                                  disabled={busyOrderIds.has(order.id)}
                                  onClick={() => void changeStatus(order, column.next!)}
                                >
                                  {column.next === "PREPARING" ? "Start preparing" : column.next === "DISPATCHED" ? "Mark dispatched" : "Mark delivered"} <ArrowRight size={15} />
                                </Button>
                                {["RECEIVED", "PREPARING"].includes(order.status) && (
                                  <Button
                                    size="small"
                                    variant="quiet"
                                    className="cancel-order"
                                    disabled={busyOrderIds.has(order.id)}
                                    onClick={() => void changeStatus(order, "CANCELLED")}
                                  >
                                    Cancel order
                                  </Button>
                                )}
                              </div>
                            )}
                          </article>
                        ))}
                        {columnOrders.length === 0 && <div className="empty-column">No orders here yet.</div>}
                      </div>
                    </section>
                  );
                })}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
