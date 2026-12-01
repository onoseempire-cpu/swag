import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { db, initDb, DEFAULT_SETTINGS } from './db.js';
import {
  hashPassword,
  verifyPassword,
  createToken,
  verifyToken,
  checkLoginRateLimit,
  recordFailedLogin,
  clearFailedLogins,
} from './auth.js';
import { UPLOADS_DIR, uploadMedia, uploadProof } from './upload.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

const PORT = Number(process.env.PORT || 5000);
const SECRET_FILE = path.join(__dirname, 'data', '.token_secret');

function getJwtSecret() {
  if (process.env.ADMIN_TOKEN_SECRET) return process.env.ADMIN_TOKEN_SECRET;
  if (fs.existsSync(SECRET_FILE)) {
    return fs.readFileSync(SECRET_FILE, 'utf8').trim();
  }
  const secret = crypto.randomBytes(48).toString('hex');
  fs.mkdirSync(path.dirname(SECRET_FILE), { recursive: true });
  fs.writeFileSync(SECRET_FILE, secret, 'utf8');
  return secret;
}

initDb();
const JWT_SECRET = getJwtSecret();

const app = express();
app.set('trust proxy', true);

// Flexible CORS for separate domain hosting (e.g., shop.swagtheory.com & admin.swagtheory.com)
const allowedOriginsEnv = process.env.ALLOWED_ORIGINS || '';
const allowedOrigins = allowedOriginsEnv
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.length === 0) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Origin not allowed by CORS'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '4mb' }));
app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

// ---------- Helpers ----------

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

function uniqueSlug(table, baseSlug, excludeId = null) {
  let candidate = slugify(baseSlug);
  let counter = 1;
  while (true) {
    const row = excludeId
      ? db.prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`).get(candidate, excludeId)
      : db.prepare(`SELECT id FROM ${table} WHERE slug = ?`).get(candidate);
    if (!row) return candidate;
    counter += 1;
    candidate = `${slugify(baseSlug)}-${counter}`;
  }
}

function getSettingsMap() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const map = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}

function safeJsonParse(str, fallback = []) {
  try {
    const parsed = JSON.parse(str);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function hydrateProduct(row) {
  if (!row) return null;
  const price = Number(row.price || 0);
  const salePrice = row.sale_price !== null && row.sale_price !== undefined ? Number(row.sale_price) : null;
  const hasDiscount = salePrice !== null && salePrice > 0 && salePrice < price;
  const effectivePrice = hasDiscount ? salePrice : price;
  const discountPercent = hasDiscount
    ? Math.round(((price - salePrice) / price) * 100)
    : Number(row.discount_percent || 0);

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    category_id: row.category_id,
    category_name: row.category_name || '',
    category_slug: row.category_slug || '',
    collection_id: row.collection_id,
    collection_title: row.collection_title || '',
    collection_slug: row.collection_slug || '',
    description: row.description || '',
    fabric_details: row.fabric_details || '',
    price,
    sale_price: hasDiscount ? salePrice : null,
    discount_percent: hasDiscount ? discountPercent : 0,
    effective_price: effectivePrice,
    has_discount: hasDiscount,
    stock: Number(row.stock || 0),
    sold_out: Boolean(row.sold_out) || Number(row.stock || 0) <= 0,
    featured: Boolean(row.featured),
    new_arrival: Boolean(row.new_arrival),
    published: Boolean(row.published),
    sizes: safeJsonParse(row.sizes_json, []),
    colors: safeJsonParse(row.colors_json, []),
    images: safeJsonParse(row.images_json, []),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function hydrateOrder(row) {
  if (!row) return null;
  return {
    ...row,
    items: safeJsonParse(row.items_json, []),
    subtotal: Number(row.subtotal || 0),
    delivery_fee: Number(row.delivery_fee || 0),
    total: Number(row.total || 0),
  };
}

function generateOrderNumber() {
  const year = new Date().getFullYear();
  const code = crypto.randomBytes(2).toString('hex').toUpperCase();
  const num = Math.floor(1000 + Math.random() * 9000);
  return `ST-${year}-${num}${code.slice(0, 2)}`;
}

// ---------- Auth Middleware ----------

function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const decoded = verifyToken(token, JWT_SECRET);
  if (!decoded || decoded.role !== 'admin') {
    return res.status(401).json({ error: 'Unauthorized. Please sign in to the admin console.' });
  }
  req.admin = decoded;
  next();
}

// ==========================================
// PUBLIC STOREFRONT ROUTES
// ==========================================

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, brand: 'SWAG THEORY', timestamp: new Date().toISOString() });
});

app.get('/api/store/bootstrap', (_req, res) => {
  const settings = getSettingsMap();
  const categories = db
    .prepare('SELECT * FROM categories WHERE active = 1 ORDER BY sort_order ASC, id ASC')
    .all();
  const collections = db
    .prepare('SELECT * FROM collections WHERE active = 1 ORDER BY sort_order ASC, id ASC')
    .all()
    .map((c) => ({ ...c, featured: Boolean(c.featured), active: Boolean(c.active) }));
  const comingSoon = db
    .prepare('SELECT * FROM coming_soon WHERE published = 1 ORDER BY sort_order ASC, id ASC')
    .all()
    .map((c) => ({
      ...c,
      countdown_enabled: Boolean(c.countdown_enabled),
      published: Boolean(c.published),
    }));

  const productsRaw = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug,
             col.title AS collection_title, col.slug AS collection_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN collections col ON p.collection_id = col.id
      WHERE p.published = 1
      ORDER BY p.featured DESC, p.new_arrival DESC, p.id DESC
    `)
    .all();

  res.json({
    settings,
    categories,
    collections,
    comingSoon,
    products: productsRaw.map(hydrateProduct),
  });
});

app.get('/api/products', (req, res) => {
  const {
    search = '',
    category = '',
    collection = '',
    size = '',
    color = '',
    minPrice = '',
    maxPrice = '',
    featured = '',
    newArrival = '',
    sort = 'newest',
  } = req.query;

  const rows = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug,
             col.title AS collection_title, col.slug AS collection_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN collections col ON p.collection_id = col.id
      WHERE p.published = 1
    `)
    .all();

  let items = rows.map(hydrateProduct);

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    items = items.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category_name.toLowerCase().includes(q) ||
        p.collection_title.toLowerCase().includes(q)
    );
  }
  if (category) {
    items = items.filter((p) => p.category_slug === category || String(p.category_id) === String(category));
  }
  if (collection) {
    items = items.filter((p) => p.collection_slug === collection || String(p.collection_id) === String(collection));
  }
  if (size) {
    items = items.filter((p) => p.sizes.some((s) => s.toLowerCase() === String(size).toLowerCase()));
  }
  if (color) {
    items = items.filter((p) => p.colors.some((c) => c.toLowerCase() === String(color).toLowerCase()));
  }
  if (featured === 'true') {
    items = items.filter((p) => p.featured);
  }
  if (newArrival === 'true') {
    items = items.filter((p) => p.new_arrival);
  }
  if (minPrice !== '' && !Number.isNaN(Number(minPrice))) {
    items = items.filter((p) => p.effective_price >= Number(minPrice));
  }
  if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
    items = items.filter((p) => p.effective_price <= Number(maxPrice));
  }

  switch (sort) {
    case 'price_asc':
      items.sort((a, b) => a.effective_price - b.effective_price);
      break;
    case 'price_desc':
      items.sort((a, b) => b.effective_price - a.effective_price);
      break;
    case 'featured':
      items.sort((a, b) => Number(b.featured) - Number(a.featured) || b.id - a.id);
      break;
    default:
      items.sort((a, b) => b.id - a.id);
      break;
  }

  res.json({ products: items });
});

app.get('/api/products/:slugOrId', (req, res) => {
  const key = req.params.slugOrId;
  const row = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug,
             col.title AS collection_title, col.slug AS collection_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN collections col ON p.collection_id = col.id
      WHERE (p.slug = ? OR p.id = ?) AND p.published = 1
    `)
    .get(key, Number.isNaN(Number(key)) ? -1 : Number(key));

  if (!row) return res.status(404).json({ error: 'Product not found.' });
  const product = hydrateProduct(row);

  const relatedRows = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug,
             col.title AS collection_title, col.slug AS collection_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN collections col ON p.collection_id = col.id
      WHERE p.published = 1 AND p.id != ?
        AND (p.category_id = ? OR p.collection_id = ?)
      ORDER BY p.featured DESC, p.id DESC
      LIMIT 4
    `)
    .all(product.id, product.category_id || -1, product.collection_id || -1);

  res.json({ product, related: relatedRows.map(hydrateProduct) });
});

// Upload payment proof (customer checkout)
app.post('/api/orders/upload-proof', (req, res) => {
  uploadProof.single('proof')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload failed.' });
    if (!req.file) return res.status(400).json({ error: 'No payment proof file uploaded.' });
    res.json({ url: `/uploads/proofs/${req.file.filename}` });
  });
});

// Place order (manual payment verification enforced)
app.post('/api/orders', (req, res) => {
  try {
    const {
      customer_name,
      phone,
      email = '',
      address,
      state,
      city,
      delivery_notes = '',
      items = [],
      payment_proof_url = '',
    } = req.body || {};

    if (!customer_name?.trim() || !phone?.trim() || !address?.trim() || !state?.trim() || !city?.trim()) {
      return res.status(400).json({ error: 'Please complete all required delivery fields.' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }
    if (!payment_proof_url?.trim()) {
      return res.status(400).json({ error: 'Please upload your transfer payment proof screenshot before submitting.' });
    }

    const settings = getSettingsMap();
    const baseDeliveryFee = Math.max(0, Number(settings.delivery_fee || 0));
    const freeThreshold = Math.max(0, Number(settings.free_delivery_threshold || 0));

    let subtotal = 0;
    const verifiedItems = [];

    db.exec('BEGIN IMMEDIATE');
    try {
      for (const reqItem of items) {
        const qty = Math.max(1, Math.floor(Number(reqItem.quantity || 1)));
        const row = db
          .prepare('SELECT * FROM products WHERE id = ? AND published = 1')
          .get(Number(reqItem.productId));

        if (!row) {
          throw new Error(`Product "${reqItem.name || reqItem.productId}" is no longer available.`);
        }
        const product = hydrateProduct(row);
        if (product.sold_out || product.stock < qty) {
          throw new Error(
            product.sold_out
              ? `"${product.name}" is sold out.`
              : `Only ${product.stock} left in stock for "${product.name}".`
          );
        }

        const unitPrice = product.effective_price;
        const lineTotal = unitPrice * qty;
        subtotal += lineTotal;

        verifiedItems.push({
          product_id: product.id,
          name: product.name,
          slug: product.slug,
          image: product.images[0] || '',
          size: reqItem.size || product.sizes[0] || 'Standard',
          color: reqItem.color || product.colors[0] || 'Default',
          quantity: qty,
          unit_price: unitPrice,
          original_price: product.price,
          line_total: lineTotal,
        });

        const nextStock = product.stock - qty;
        db.prepare('UPDATE products SET stock = ?, sold_out = ?, updated_at = ? WHERE id = ?').run(
          nextStock,
          nextStock <= 0 ? 1 : 0,
          new Date().toISOString(),
          product.id
        );
      }

      const delivery_fee = freeThreshold > 0 && subtotal >= freeThreshold ? 0 : baseDeliveryFee;
      const total = subtotal + delivery_fee;
      const orderNumber = generateOrderNumber();
      const now = new Date().toISOString();

      const insert = db.prepare(`
        INSERT INTO orders (
          order_number, customer_name, phone, email, address, state, city,
          delivery_notes, items_json, subtotal, delivery_fee, total,
          payment_method, payment_proof_url, payment_status, order_status, admin_notes,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PalmPay Transfer', ?, 'Pending Verification', 'Pending', '', ?, ?)
      `);

      const result = insert.run(
        orderNumber,
        customer_name.trim(),
        phone.trim(),
        String(email || '').trim(),
        address.trim(),
        state.trim(),
        city.trim(),
        String(delivery_notes || '').trim(),
        JSON.stringify(verifiedItems),
        subtotal,
        delivery_fee,
        total,
        payment_proof_url.trim(),
        now,
        now
      );

      db.exec('COMMIT');

      const createdOrder = hydrateOrder(
        db.prepare('SELECT * FROM orders WHERE id = ?').get(result.lastInsertRowid)
      );

      return res.status(201).json({
        order: createdOrder,
        message:
          'Order submitted! Payment remains Pending Verification until manually confirmed by our team.',
      });
    } catch (innerErr) {
      db.exec('ROLLBACK');
      return res.status(400).json({ error: innerErr.message });
    }
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Unable to place order.' });
  }
});

// Public Order Lookup by Order Number + Phone
app.get('/api/orders/track', (req, res) => {
  const { orderNumber = '', phone = '' } = req.query;
  if (!orderNumber.trim() || !phone.trim()) {
    return res.status(400).json({ error: 'Order number and phone number are required.' });
  }
  const row = db
    .prepare('SELECT * FROM orders WHERE UPPER(order_number) = UPPER(?)')
    .get(orderNumber.trim());

  if (!row) return res.status(404).json({ error: 'Order not found.' });
  const normInput = phone.replace(/\D/g, '').slice(-8);
  const normStored = row.phone.replace(/\D/g, '').slice(-8);
  if (!normInput || normInput !== normStored) {
    return res.status(403).json({ error: 'Phone number does not match this order.' });
  }

  const order = hydrateOrder(row);
  // Strip private internal admin notes from customer view
  delete order.admin_notes;
  res.json({ order });
});

// ==========================================
// ADMIN AUTHENTICATION ROUTES
// ==========================================

app.post('/api/admin/login', (req, res) => {
  const ip = req.ip || 'unknown';
  const limit = checkLoginRateLimit(ip);
  if (!limit.allowed) {
    return res.status(429).json({
      error: `Too many login attempts. Try again in ${limit.retryAfterSec} seconds.`,
    });
  }

  const { password = '' } = req.body || {};
  const adminRow = db.prepare('SELECT * FROM admin_auth WHERE id = 1').get();
  if (!adminRow || !verifyPassword(password, adminRow.password_hash, adminRow.password_salt)) {
    recordFailedLogin(ip);
    return res.status(401).json({ error: 'Invalid administrator credentials.' });
  }

  clearFailedLogins(ip);
  const token = createToken({ role: 'admin' }, JWT_SECRET);
  res.json({ token, expiresInHours: 12 });
});

app.get('/api/admin/verify', requireAdmin, (_req, res) => {
  res.json({ valid: true, role: 'admin' });
});

app.post('/api/admin/change-password', requireAdmin, (req, res) => {
  const { currentPassword = '', newPassword = '' } = req.body || {};
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long.' });
  }
  const adminRow = db.prepare('SELECT * FROM admin_auth WHERE id = 1').get();
  if (!adminRow || !verifyPassword(currentPassword, adminRow.password_hash, adminRow.password_salt)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  const { hash, salt } = hashPassword(newPassword);
  db.prepare('UPDATE admin_auth SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = 1').run(
    hash,
    salt,
    new Date().toISOString()
  );
  const freshToken = createToken({ role: 'admin' }, JWT_SECRET);
  res.json({ ok: true, token: freshToken, message: 'Administrator password updated securely.' });
});

// ==========================================
// ADMIN DASHBOARD & ANALYTICS
// ==========================================

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all().map(hydrateOrder);
  const products = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug,
             col.title AS collection_title, col.slug AS collection_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN collections col ON p.collection_id = col.id
    `)
    .all()
    .map(hydrateProduct);

  const statusCounts = {
    Pending: 0,
    Paid: 0,
    Processing: 0,
    Shipped: 0,
    Delivered: 0,
    Cancelled: 0,
  };
  let confirmedRevenue = 0;

  for (const o of orders) {
    if (statusCounts[o.order_status] !== undefined) {
      statusCounts[o.order_status] += 1;
    }
    if (o.payment_status === 'Confirmed' && o.order_status !== 'Cancelled') {
      confirmedRevenue += o.total;
    }
  }

  const lowStockProducts = products.filter((p) => !p.sold_out && p.stock > 0 && p.stock <= 5);
  const soldOutProducts = products.filter((p) => p.sold_out);

  res.json({
    stats: {
      totalOrders: orders.length,
      pendingOrders: statusCounts.Pending,
      paidOrders: statusCounts.Paid,
      processingOrders: statusCounts.Processing,
      shippedOrders: statusCounts.Shipped,
      deliveredOrders: statusCounts.Delivered,
      cancelledOrders: statusCounts.Cancelled,
      pendingPaymentVerification: orders.filter((o) => o.payment_status === 'Pending Verification').length,
      confirmedRevenue,
      totalProducts: products.length,
      lowStockCount: lowStockProducts.length,
      soldOutCount: soldOutProducts.length,
    },
    lowStockProducts,
    soldOutProducts,
    recentOrders: orders.slice(0, 8),
  });
});

// Admin Image Upload (products, collections, coming soon, hero)
app.post('/api/admin/upload', requireAdmin, (req, res) => {
  uploadMedia.array('images', 10)(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Image upload failed.' });
    const files = req.files || [];
    if (files.length === 0) return res.status(400).json({ error: 'No images received.' });
    const urls = files.map((f) => `/uploads/products/${f.filename}`);
    res.json({ urls });
  });
});

// ==========================================
// ADMIN ORDERS MANAGEMENT
// ==========================================

app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const { search = '', status = '', paymentStatus = '' } = req.query;
  let orders = db.prepare('SELECT * FROM orders ORDER BY id DESC').all().map(hydrateOrder);

  if (search.trim()) {
    const q = search.trim().toLowerCase();
    orders = orders.filter(
      (o) =>
        o.order_number.toLowerCase().includes(q) ||
        o.customer_name.toLowerCase().includes(q) ||
        o.phone.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q) ||
        o.state.toLowerCase().includes(q)
    );
  }
  if (status) {
    orders = orders.filter((o) => o.order_status === status);
  }
  if (paymentStatus) {
    orders = orders.filter((o) => o.payment_status === paymentStatus);
  }

  res.json({ orders });
});

app.patch('/api/admin/orders/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Order not found.' });

  const { action, order_status, payment_status, admin_notes } = req.body || {};
  const validStatuses = new Set(['Pending', 'Paid', 'Processing', 'Shipped', 'Delivered', 'Cancelled']);

  let nextOrderStatus = existing.order_status;
  let nextPaymentStatus = existing.payment_status;
  const nextNotes = admin_notes !== undefined ? String(admin_notes) : existing.admin_notes;

  if (action === 'confirm_payment') {
    nextPaymentStatus = 'Confirmed';
    if (nextOrderStatus === 'Pending') nextOrderStatus = 'Paid';
  } else if (action === 'reject_payment') {
    nextPaymentStatus = 'Rejected';
  } else {
    if (payment_status) nextPaymentStatus = payment_status;
    if (order_status && validStatuses.has(order_status)) nextOrderStatus = order_status;
  }

  // Restore reserved stock if transitioning into Cancelled from a non-Cancelled state
  db.exec('BEGIN IMMEDIATE');
  try {
    if (existing.order_status !== 'Cancelled' && nextOrderStatus === 'Cancelled') {
      const items = safeJsonParse(existing.items_json, []);
      for (const item of items) {
        const prod = db.prepare('SELECT stock FROM products WHERE id = ?').get(item.product_id);
        if (prod) {
          const restored = Number(prod.stock || 0) + Number(item.quantity || 0);
          db.prepare('UPDATE products SET stock = ?, sold_out = ?, updated_at = ? WHERE id = ?').run(
            restored,
            restored <= 0 ? 1 : 0,
            new Date().toISOString(),
            item.product_id
          );
        }
      }
    }

    db.prepare(
      'UPDATE orders SET payment_status = ?, order_status = ?, admin_notes = ?, updated_at = ? WHERE id = ?'
    ).run(nextPaymentStatus, nextOrderStatus, nextNotes, new Date().toISOString(), id);

    db.exec('COMMIT');
    const updated = hydrateOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id));
    res.json({ order: updated });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err.message });
  }
});

// ==========================================
// ADMIN PRODUCTS MANAGEMENT
// ==========================================

app.get('/api/admin/products', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug,
             col.title AS collection_title, col.slug AS collection_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN collections col ON p.collection_id = col.id
      ORDER BY p.id DESC
    `)
    .all();
  res.json({ products: rows.map(hydrateProduct) });
});

app.post('/api/admin/products', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.name?.trim() || Number(b.price) <= 0) {
    return res.status(400).json({ error: 'Product name and valid price are required.' });
  }

  const price = Math.round(Number(b.price));
  let salePrice = b.sale_price !== null && b.sale_price !== undefined && b.sale_price !== ''
    ? Math.round(Number(b.sale_price))
    : null;
  let discountPercent = Math.max(0, Math.min(95, Math.round(Number(b.discount_percent || 0))));

  if (salePrice !== null && salePrice > 0 && salePrice < price) {
    discountPercent = Math.round(((price - salePrice) / price) * 100);
  } else if (discountPercent > 0) {
    salePrice = Math.round(price * (1 - discountPercent / 100));
  } else {
    salePrice = null;
    discountPercent = 0;
  }

  const stock = Math.max(0, Math.round(Number(b.stock ?? 0)));
  const soldOut = b.sold_out ? 1 : stock <= 0 ? 1 : 0;
  const slug = uniqueSlug('products', b.slug || b.name);
  const now = new Date().toISOString();

  const info = db
    .prepare(`
      INSERT INTO products (
        name, slug, category_id, collection_id, description, fabric_details,
        price, sale_price, discount_percent, stock, sold_out, featured, new_arrival,
        published, sizes_json, colors_json, images_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      b.name.trim(),
      slug,
      b.category_id ? Number(b.category_id) : null,
      b.collection_id ? Number(b.collection_id) : null,
      String(b.description || ''),
      String(b.fabric_details || ''),
      price,
      salePrice,
      discountPercent,
      stock,
      soldOut,
      b.featured ? 1 : 0,
      b.new_arrival ? 1 : 0,
      b.published === false ? 0 : 1,
      JSON.stringify(Array.isArray(b.sizes) ? b.sizes : []),
      JSON.stringify(Array.isArray(b.colors) ? b.colors : []),
      JSON.stringify(Array.isArray(b.images) ? b.images : []),
      now,
      now
    );

  const created = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug,
             col.title AS collection_title, col.slug AS collection_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN collections col ON p.collection_id = col.id
      WHERE p.id = ?
    `)
    .get(info.lastInsertRowid);

  res.status(201).json({ product: hydrateProduct(created) });
});

app.put('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });

  const b = req.body || {};
  const name = b.name !== undefined ? String(b.name).trim() : existing.name;
  const price = b.price !== undefined ? Math.round(Number(b.price)) : Number(existing.price);
  if (!name || price <= 0) {
    return res.status(400).json({ error: 'Valid name and price are required.' });
  }

  let salePrice = existing.sale_price;
  let discountPercent = existing.discount_percent;

  if (b.clear_discount) {
    salePrice = null;
    discountPercent = 0;
  } else if (b.sale_price !== undefined || b.discount_percent !== undefined) {
    const rawSale =
      b.sale_price !== null && b.sale_price !== undefined && b.sale_price !== ''
        ? Math.round(Number(b.sale_price))
        : null;
    const rawPct = Math.max(0, Math.min(95, Math.round(Number(b.discount_percent || 0))));

    if (rawSale !== null && rawSale > 0 && rawSale < price) {
      salePrice = rawSale;
      discountPercent = Math.round(((price - salePrice) / price) * 100);
    } else if (rawPct > 0) {
      discountPercent = rawPct;
      salePrice = Math.round(price * (1 - discountPercent / 100));
    } else {
      salePrice = null;
      discountPercent = 0;
    }
  } else if (salePrice && salePrice >= price) {
    salePrice = null;
    discountPercent = 0;
  }

  const stock = b.stock !== undefined ? Math.max(0, Math.round(Number(b.stock))) : Number(existing.stock);
  let soldOut = existing.sold_out;
  if (b.sold_out !== undefined) {
    soldOut = b.sold_out ? 1 : 0;
  }
  if (stock <= 0) soldOut = 1;

  const slug = b.name !== undefined ? uniqueSlug('products', b.slug || name, id) : existing.slug;

  db.prepare(`
    UPDATE products SET
      name = ?, slug = ?, category_id = ?, collection_id = ?, description = ?, fabric_details = ?,
      price = ?, sale_price = ?, discount_percent = ?, stock = ?, sold_out = ?,
      featured = ?, new_arrival = ?, published = ?,
      sizes_json = ?, colors_json = ?, images_json = ?, updated_at = ?
    WHERE id = ?
  `).run(
    name,
    slug,
    b.category_id !== undefined ? (b.category_id ? Number(b.category_id) : null) : existing.category_id,
    b.collection_id !== undefined ? (b.collection_id ? Number(b.collection_id) : null) : existing.collection_id,
    b.description !== undefined ? String(b.description) : existing.description,
    b.fabric_details !== undefined ? String(b.fabric_details) : existing.fabric_details,
    price,
    salePrice,
    discountPercent,
    stock,
    soldOut,
    b.featured !== undefined ? (b.featured ? 1 : 0) : existing.featured,
    b.new_arrival !== undefined ? (b.new_arrival ? 1 : 0) : existing.new_arrival,
    b.published !== undefined ? (b.published ? 1 : 0) : existing.published,
    b.sizes !== undefined ? JSON.stringify(b.sizes) : existing.sizes_json,
    b.colors !== undefined ? JSON.stringify(b.colors) : existing.colors_json,
    b.images !== undefined ? JSON.stringify(b.images) : existing.images_json,
    new Date().toISOString(),
    id
  );

  const updated = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug,
             col.title AS collection_title, col.slug AS collection_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN collections col ON p.collection_id = col.id
      WHERE p.id = ?
    `)
    .get(id);

  res.json({ product: hydrateProduct(updated) });
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ==========================================
// ADMIN CATEGORIES MANAGEMENT
// ==========================================

app.get('/api/admin/categories', requireAdmin, (_req, res) => {
  const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, id ASC').all();
  res.json({ categories: categories.map((c) => ({ ...c, active: Boolean(c.active) })) });
});

app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const { name = '', description = '', sort_order = 0, active = true } = req.body || {};
  if (!name.trim()) return res.status(400).json({ error: 'Category name is required.' });
  const slug = uniqueSlug('categories', name);
  const info = db
    .prepare(
      'INSERT INTO categories (name, slug, description, sort_order, active, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(name.trim(), slug, description, Number(sort_order || 0), active ? 1 : 0, new Date().toISOString());
  const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({ category: { ...cat, active: Boolean(cat.active) } });
});

app.put('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Category not found.' });

  const b = req.body || {};
  const name = b.name !== undefined ? String(b.name).trim() : existing.name;
  if (!name) return res.status(400).json({ error: 'Category name cannot be empty.' });
  const slug = b.name !== undefined ? uniqueSlug('categories', name, id) : existing.slug;

  db.prepare(
    'UPDATE categories SET name = ?, slug = ?, description = ?, sort_order = ?, active = ? WHERE id = ?'
  ).run(
    name,
    slug,
    b.description !== undefined ? String(b.description) : existing.description,
    b.sort_order !== undefined ? Number(b.sort_order) : existing.sort_order,
    b.active !== undefined ? (b.active ? 1 : 0) : existing.active,
    id
  );
  const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  res.json({ category: { ...updated, active: Boolean(updated.active) } });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ==========================================
// ADMIN COLLECTIONS MANAGEMENT
// ==========================================

app.get('/api/admin/collections', requireAdmin, (_req, res) => {
  const collections = db.prepare('SELECT * FROM collections ORDER BY sort_order ASC, id ASC').all();
  res.json({
    collections: collections.map((c) => ({
      ...c,
      featured: Boolean(c.featured),
      active: Boolean(c.active),
    })),
  });
});

app.post('/api/admin/collections', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.title?.trim()) return res.status(400).json({ error: 'Collection title is required.' });
  const slug = uniqueSlug('collections', b.title);
  const info = db
    .prepare(`
      INSERT INTO collections (title, slug, subtitle, description, image_url, featured, sort_order, active, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      b.title.trim(),
      slug,
      String(b.subtitle || ''),
      String(b.description || ''),
      String(b.image_url || ''),
      b.featured ? 1 : 0,
      Number(b.sort_order || 0),
      b.active === false ? 0 : 1,
      new Date().toISOString()
    );

  if (Array.isArray(b.productIds) && b.productIds.length > 0) {
    const assign = db.prepare('UPDATE products SET collection_id = ? WHERE id = ?');
    for (const pid of b.productIds) assign.run(info.lastInsertRowid, Number(pid));
  }

  const col = db.prepare('SELECT * FROM collections WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({
    collection: { ...col, featured: Boolean(col.featured), active: Boolean(col.active) },
  });
});

app.put('/api/admin/collections/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM collections WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Collection not found.' });

  const b = req.body || {};
  const title = b.title !== undefined ? String(b.title).trim() : existing.title;
  if (!title) return res.status(400).json({ error: 'Collection title cannot be empty.' });
  const slug = b.title !== undefined ? uniqueSlug('collections', title, id) : existing.slug;

  db.prepare(`
    UPDATE collections SET title = ?, slug = ?, subtitle = ?, description = ?, image_url = ?, featured = ?, sort_order = ?, active = ?
    WHERE id = ?
  `).run(
    title,
    slug,
    b.subtitle !== undefined ? String(b.subtitle) : existing.subtitle,
    b.description !== undefined ? String(b.description) : existing.description,
    b.image_url !== undefined ? String(b.image_url) : existing.image_url,
    b.featured !== undefined ? (b.featured ? 1 : 0) : existing.featured,
    b.sort_order !== undefined ? Number(b.sort_order) : existing.sort_order,
    b.active !== undefined ? (b.active ? 1 : 0) : existing.active,
    id
  );

  if (Array.isArray(b.productIds)) {
    db.prepare('UPDATE products SET collection_id = NULL WHERE collection_id = ?').run(id);
    const assign = db.prepare('UPDATE products SET collection_id = ? WHERE id = ?');
    for (const pid of b.productIds) assign.run(id, Number(pid));
  }

  const updated = db.prepare('SELECT * FROM collections WHERE id = ?').get(id);
  res.json({
    collection: { ...updated, featured: Boolean(updated.featured), active: Boolean(updated.active) },
  });
});

app.delete('/api/admin/collections/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM collections WHERE id = ?').run(id);
  res.json({ ok: true });
});

// ==========================================
// ADMIN COMING SOON CAMPAIGNS
// ==========================================

app.get('/api/admin/coming-soon', requireAdmin, (_req, res) => {
  const items = db.prepare('SELECT * FROM coming_soon ORDER BY sort_order ASC, id DESC').all();
  res.json({
    items: items.map((c) => ({
      ...c,
      countdown_enabled: Boolean(c.countdown_enabled),
      published: Boolean(c.published),
    })),
  });
});

app.post('/api/admin/coming-soon', requireAdmin, (req, res) => {
  const b = req.body || {};
  if (!b.title?.trim() || !b.launch_date) {
    return res.status(400).json({ error: 'Title and launch date are required.' });
  }
  const info = db
    .prepare(`
      INSERT INTO coming_soon (title, tag, description, image_url, launch_date, countdown_enabled, published, sort_order, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      b.title.trim(),
      String(b.tag || 'UPCOMING DROP'),
      String(b.description || ''),
      String(b.image_url || ''),
      b.launch_date,
      b.countdown_enabled === false ? 0 : 1,
      b.published === false ? 0 : 1,
      Number(b.sort_order || 0),
      new Date().toISOString()
    );
  const item = db.prepare('SELECT * FROM coming_soon WHERE id = ?').get(info.lastInsertRowid);
  res.status(201).json({
    item: {
      ...item,
      countdown_enabled: Boolean(item.countdown_enabled),
      published: Boolean(item.published),
    },
  });
});

app.put('/api/admin/coming-soon/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM coming_soon WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Campaign not found.' });

  const b = req.body || {};
  db.prepare(`
    UPDATE coming_soon SET title = ?, tag = ?, description = ?, image_url = ?, launch_date = ?, countdown_enabled = ?, published = ?, sort_order = ?
    WHERE id = ?
  `).run(
    b.title !== undefined ? String(b.title).trim() : existing.title,
    b.tag !== undefined ? String(b.tag) : existing.tag,
    b.description !== undefined ? String(b.description) : existing.description,
    b.image_url !== undefined ? String(b.image_url) : existing.image_url,
    b.launch_date !== undefined ? b.launch_date : existing.launch_date,
    b.countdown_enabled !== undefined ? (b.countdown_enabled ? 1 : 0) : existing.countdown_enabled,
    b.published !== undefined ? (b.published ? 1 : 0) : existing.published,
    b.sort_order !== undefined ? Number(b.sort_order) : existing.sort_order,
    id
  );
  const updated = db.prepare('SELECT * FROM coming_soon WHERE id = ?').get(id);
  res.json({
    item: {
      ...updated,
      countdown_enabled: Boolean(updated.countdown_enabled),
      published: Boolean(updated.published),
    },
  });
});

app.delete('/api/admin/coming-soon/:id', requireAdmin, (req, res) => {
  db.prepare('DELETE FROM coming_soon WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ==========================================
// ADMIN WEBSITE SETTINGS
// ==========================================

app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  res.json({ settings: getSettingsMap() });
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const updates = req.body || {};
  const upsert = db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  );
  for (const [key, val] of Object.entries(updates)) {
    if (typeof key === 'string' && key.length < 80) {
      upsert.run(key, String(val ?? ''));
    }
  }
  res.json({ settings: getSettingsMap() });
});

// ==========================================
// PRODUCTION STATIC HOSTING (SEPARATE OR COMBINED)
// ==========================================

const ADMIN_ROUTE_PREFIX = process.env.ADMIN_ROUTE_PREFIX || '/vault';
const storeDist = path.join(ROOT_DIR, 'web', 'dist-store');
const adminDist = path.join(ROOT_DIR, 'web', 'dist-admin');

if (fs.existsSync(adminDist)) {
  app.use(ADMIN_ROUTE_PREFIX, express.static(adminDist));
  app.get(new RegExp(`^${ADMIN_ROUTE_PREFIX}(/.*)?$`), (_req, res) => {
    res.sendFile(path.join(adminDist, 'admin.html'));
  });
}

if (fs.existsSync(storeDist)) {
  app.use(express.static(storeDist));
  app.get(/^(?!\/api\/|\/uploads\/).*/, (_req, res) => {
    res.sendFile(path.join(storeDist, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`SWAG THEORY API listening on http://localhost:${PORT}`);
  if (fs.existsSync(adminDist)) {
    console.log(`Private Admin Portal mounted at http://localhost:${PORT}${ADMIN_ROUTE_PREFIX}`);
  }
});
