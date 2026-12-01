import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { hashPassword } from './auth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_ENV_PATH = path.resolve(__dirname, '..', '.env');

// Load local .env file if present without overriding existing host env vars
if (fs.existsSync(ROOT_ENV_PATH)) {
  const lines = fs.readFileSync(ROOT_ENV_PATH, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

const DATA_DIR = path.join(__dirname, 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

export const DB_PATH = process.env.SWAG_DB_PATH || path.join(DATA_DIR, 'swagtheory.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_auth (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT DEFAULT '',
      sort_order INTEGER DEFAULT 0,
      active INTEGER DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      subtitle TEXT DEFAULT '',
      description TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      featured INTEGER DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      active INTEGER DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      collection_id INTEGER REFERENCES collections(id) ON DELETE SET NULL,
      description TEXT DEFAULT '',
      fabric_details TEXT DEFAULT '',
      price INTEGER NOT NULL,
      sale_price INTEGER DEFAULT NULL,
      discount_percent INTEGER DEFAULT 0,
      stock INTEGER DEFAULT 0,
      sold_out INTEGER DEFAULT 0,
      featured INTEGER DEFAULT 0,
      new_arrival INTEGER DEFAULT 0,
      published INTEGER DEFAULT 1,
      sizes_json TEXT DEFAULT '[]',
      colors_json TEXT DEFAULT '[]',
      images_json TEXT DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS coming_soon (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      tag TEXT DEFAULT 'UPCOMING DROP',
      description TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      launch_date TEXT NOT NULL,
      countdown_enabled INTEGER DEFAULT 1,
      published INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT DEFAULT '',
      address TEXT NOT NULL,
      state TEXT NOT NULL,
      city TEXT NOT NULL,
      delivery_notes TEXT DEFAULT '',
      items_json TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      delivery_fee INTEGER NOT NULL,
      total INTEGER NOT NULL,
      payment_method TEXT DEFAULT 'PalmPay Transfer',
      payment_proof_url TEXT DEFAULT '',
      payment_status TEXT DEFAULT 'Pending Verification',
      order_status TEXT DEFAULT 'Pending',
      admin_notes TEXT DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  seedAdminIfEmpty();
  seedDefaultSettings();
  seedCatalogIfEmpty();
}

function seedAdminIfEmpty() {
  const existing = db.prepare('SELECT id FROM admin_auth WHERE id = 1').get();
  if (!existing) {
    let initialPassword = (process.env.INITIAL_ADMIN_PASSWORD || '').trim();
    let generated = false;
    if (!initialPassword) {
      initialPassword = crypto.randomBytes(12).toString('base64url');
      generated = true;
    }
    const { hash, salt } = hashPassword(initialPassword);
    db.prepare(
      'INSERT INTO admin_auth (id, password_hash, password_salt, updated_at) VALUES (1, ?, ?, ?)'
    ).run(hash, salt, new Date().toISOString());
    if (generated) {
      console.log(`[ADMIN BOOTSTRAP] Generated initial admin password (save & change immediately): ${initialPassword}`);
    }
  }
}

export const DEFAULT_SETTINGS = {
  announcement_enabled: 'true',
  announcement_text: 'DROP 01 // ARCHITECTURAL STREETWEAR — NATIONWIDE DISPATCH ACROSS NIGERIA',
  hero_welcome_prefix: 'WELCOME TO SWAG THEORY',
  hero_slogan: 'WHERE STYLE MEETS ATTITUDE.',
  hero_subcopy:
    'Heavyweight silhouettes, razor-sharp tailoring, and unapologetic urban discipline engineered for the streets.',
  hero_image_url: '/uploads/seed/hero-campaign.jpg',
  brand_statement_eyebrow: 'MANIFESTO // 001',
  brand_statement_title: 'ENGINEERED FOR PRESENCE. BUILT TO OUTLAST HYPE.',
  brand_statement_body:
    'SWAG THEORY was born from the intersection of brutalist form and street culture. Every gram of cotton, every reinforced seam, and every cut is deliberate—designed for those who command a room before speaking.',
  delivery_fee: '5000',
  free_delivery_threshold: '150000',
  delivery_info:
    'Lagos deliveries arrive within 24–48 hours. Interstate deliveries across Nigeria take 2–5 working days via tracked courier.',
  payment_bank: 'PalmPay',
  payment_account_number: '9113122603',
  payment_account_name: 'ANTHONIA NGOZI MORDI',
  payment_instructions:
    'Transfer the exact total to the PalmPay account above and upload your payment screenshot. All orders remain Pending until our team manually verifies the transfer.',
  contact_email: 'concierge@swagtheory.com',
  contact_phone: '+234 911 312 2603',
  contact_address: 'Victoria Island Studio, Lagos, Nigeria',
  social_instagram: 'https://instagram.com/swagtheory',
  social_tiktok: 'https://tiktok.com/@swagtheory',
  social_x: 'https://x.com/swagtheory',
  policy_shipping:
    'Orders are dispatched after manual payment verification. Lagos express takes 1–2 business days; other Nigerian states take 2–5 business days.',
  policy_returns:
    'Unworn garments with original tags may be exchanged for another size within 7 days of delivery. Custom or discounted archive drops are final sale.',
  policy_privacy:
    'Customer details and payment receipts are used strictly to verify transfers and fulfill deliveries.',
};

function seedDefaultSettings() {
  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
    insert.run(k, String(v));
  }
}

function seedCatalogIfEmpty() {
  const catCount = db.prepare('SELECT COUNT(*) as cnt FROM categories').get().cnt;
  if (catCount > 0) return;

  const now = new Date().toISOString();

  const categories = [
    ['T-Shirts', 't-shirts', 'Heavyweight boxy tees and washed jerseys', 1],
    ['Hoodies', 'hoodies', 'Double-lined 500gsm fleece and drop-shoulder pullovers', 2],
    ['Trousers', 'trousers', 'Articulated cargos and tailored wide-leg silhouettes', 3],
    ['Jackets', 'jackets', 'Cropped bombers, varsity shells, and technical outerwear', 4],
    ['Shorts', 'shorts', 'Raw-hem sweatshorts and utility knee-length cuts', 5],
    ['Caps', 'caps', 'Structured 6-panel headwear and embroidered crowns', 6],
    ['Accessories', 'accessories', 'Tactical hardware, crossbody bags, and essentials', 7],
  ];

  const insertCat = db.prepare(
    'INSERT INTO categories (name, slug, description, sort_order, active, created_at) VALUES (?, ?, ?, ?, 1, ?)'
  );
  const catIds = {};
  for (const [name, slug, desc, order] of categories) {
    const info = insertCat.run(name, slug, desc, order, now);
    catIds[slug] = info.lastInsertRowid;
  }

  const collections = [
    [
      'MONOLITH 01',
      'monolith-01',
      'ESSENTIAL CONCRETE SILHOUETTES',
      'Stark black, washed charcoal, and bone-white staples built on architectural proportions.',
      '/uploads/seed/collection-monolith.jpg',
      1,
      1,
    ],
    [
      'CRIMSON PROTOCOL',
      'crimson-protocol',
      'TECHNICAL OUTERWEAR & UTILITY',
      'High-contrast obsidian shells punctuated with signature SWAG THEORY crimson stitching.',
      '/uploads/seed/look-hoodie.jpg',
      1,
      2,
    ],
    [
      'NOCTURNE ARCHIVE',
      'nocturne-archive',
      'AFTER-HOURS STREET TAILORING',
      'Heavyweight fleece and structured cargos engineered for night movement.',
      '/uploads/seed/hero-campaign.jpg',
      1,
      3,
    ],
  ];

  const insertCol = db.prepare(
    'INSERT INTO collections (title, slug, subtitle, description, image_url, featured, sort_order, active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)'
  );
  const colIds = {};
  for (const [title, slug, subtitle, desc, img, feat, order] of collections) {
    const info = insertCol.run(title, slug, subtitle, desc, img, feat, order, now);
    colIds[slug] = info.lastInsertRowid;
  }

  const products = [
    {
      name: 'MONOLITH 500GSM BOXY HOODIE',
      slug: 'monolith-500gsm-boxy-hoodie',
      category_id: catIds['hoodies'],
      collection_id: colIds['nocturne-archive'],
      description:
        'Cut from custom-milled 500gsm brushed loopwheel cotton with a double-layered architectural hood, dropped shoulders, and tonal crimson bar-tack reinforcement.',
      fabric_details: '100% Heavyweight Combed Cotton • 500 GSM • Pre-shrunk Matte Wash',
      price: 78000,
      sale_price: 62400,
      discount_percent: 20,
      stock: 18,
      sold_out: 0,
      featured: 1,
      new_arrival: 1,
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      colors: ['Obsidian Black', 'Washed Charcoal'],
      images: ['/uploads/seed/look-hoodie.jpg', '/uploads/seed/hero-campaign.jpg'],
    },
    {
      name: 'THEORY ARTICULATED RIPSTOP CARGO',
      slug: 'theory-articulated-ripstop-cargo',
      category_id: catIds['trousers'],
      collection_id: colIds['crimson-protocol'],
      description:
        'Wide-leg tactical cargo trousers engineered in matte cotton-nylon ripstop with 3D bellows pockets, pleated knee darts, and brushed gunmetal adjusters.',
      fabric_details: '70% Cotton / 30% Technical Nylon Ripstop • Water-Repellent Finish',
      price: 85000,
      sale_price: null,
      discount_percent: 0,
      stock: 14,
      sold_out: 0,
      featured: 1,
      new_arrival: 1,
      sizes: ['30', '32', '34', '36'],
      colors: ['Matte Black', 'Charcoal Slate'],
      images: ['/uploads/seed/product-cargo-black.jpg', '/uploads/seed/hero-campaign.jpg'],
    },
    {
      name: 'PROTOCOL HEAVYWEIGHT BOXY TEE',
      slug: 'protocol-heavyweight-boxy-tee',
      category_id: catIds['t-shirts'],
      collection_id: colIds['monolith-01'],
      description:
        'Cropped boxy silhouette crafted from 320gsm dry-hand jersey with a thick ribbed mock-neck collar and signature crimson shoulder topstitch.',
      fabric_details: '100% Organic Cotton • 320 GSM Heavy Jersey • Enzyme Washed',
      price: 42000,
      sale_price: 33600,
      discount_percent: 20,
      stock: 25,
      sold_out: 0,
      featured: 1,
      new_arrival: 1,
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Washed Black', 'Bone White', 'Crimson'],
      images: ['/uploads/seed/look-tee.jpg', '/uploads/seed/collection-monolith.jpg'],
    },
    {
      name: 'BONE UTILITY PLEATED TROUSER',
      slug: 'bone-utility-pleated-trouser',
      category_id: catIds['trousers'],
      collection_id: colIds['monolith-01'],
      description:
        'Relaxed architectural trousers in crisp bone-white heavy twill featuring double front pleats, concealed D-ring hardware, and clean straight-drape hem.',
      fabric_details: '100% Heavyweight Cotton Twill • 380 GSM',
      price: 72000,
      sale_price: null,
      discount_percent: 0,
      stock: 9,
      sold_out: 0,
      featured: 1,
      new_arrival: 0,
      sizes: ['30', '32', '34', '36'],
      colors: ['Bone White', 'Obsidian Black'],
      images: ['/uploads/seed/collection-monolith.jpg', '/uploads/seed/look-tee.jpg'],
    },
    {
      name: 'ECLIPSE CROPPED TECHNICAL SHELL',
      slug: 'eclipse-cropped-technical-shell',
      category_id: catIds['jackets'],
      collection_id: colIds['crimson-protocol'],
      description:
        'Structured cropped jacket featuring storm-flap front closure, hidden internal utility pockets, and matte crimson seam sealing.',
      fabric_details: '3-Layer Technical Matte Shell • Breathable Mesh Lining',
      price: 125000,
      sale_price: 99000,
      discount_percent: 21,
      stock: 5,
      sold_out: 0,
      featured: 1,
      new_arrival: 1,
      sizes: ['M', 'L', 'XL'],
      colors: ['Obsidian / Crimson', 'All Black'],
      images: ['/uploads/seed/coming-soon-drop.jpg', '/uploads/seed/look-hoodie.jpg'],
    },
    {
      name: 'ARCHIVE RAW-HEM SWEATSHORT',
      slug: 'archive-raw-hem-sweatshort',
      category_id: catIds['shorts'],
      collection_id: colIds['monolith-01'],
      description:
        'Knee-skimming 420gsm French terry shorts with elongated braided cotton drawcords, raw-edge hem, and zippered rear welt pocket.',
      fabric_details: '100% French Terry Cotton • 420 GSM',
      price: 45000,
      sale_price: null,
      discount_percent: 0,
      stock: 0,
      sold_out: 1,
      featured: 0,
      new_arrival: 0,
      sizes: ['S', 'M', 'L', 'XL'],
      colors: ['Charcoal', 'Bone White'],
      images: ['/uploads/seed/look-tee.jpg', '/uploads/seed/product-cargo-black.jpg'],
    },
    {
      name: 'ST-01 STRUCTURED 6-PANEL CAP',
      slug: 'st-01-structured-6-panel-cap',
      category_id: catIds['caps'],
      collection_id: colIds['monolith-01'],
      description:
        'Low-profile structured cotton twill crown with high-density tonal embroidery, curved brim, and brushed gunmetal strap buckle.',
      fabric_details: '100% Brushed Heavy Twill • Custom Metal Hardware',
      price: 28000,
      sale_price: 22400,
      discount_percent: 20,
      stock: 22,
      sold_out: 0,
      featured: 0,
      new_arrival: 1,
      sizes: ['ONE SIZE'],
      colors: ['Obsidian Black', 'Crimson', 'Bone White'],
      images: ['/uploads/seed/hero-campaign.jpg', '/uploads/seed/look-hoodie.jpg'],
    },
    {
      name: 'TAC-02 CROSSBODY UTILITY SLING',
      slug: 'tac-02-crossbody-utility-sling',
      category_id: catIds['accessories'],
      collection_id: colIds['crimson-protocol'],
      description:
        'Ballistic nylon daily sling equipped with quick-release magnetic Fidlock-style clasp, dual weatherproof zip bays, and crimson woven pull tabs.',
      fabric_details: '1000D Ballistic Nylon • Matte Anodized Hardware',
      price: 54000,
      sale_price: null,
      discount_percent: 0,
      stock: 4,
      sold_out: 0,
      featured: 0,
      new_arrival: 1,
      sizes: ['ONE SIZE'],
      colors: ['Obsidian Black'],
      images: ['/uploads/seed/product-cargo-black.jpg', '/uploads/seed/coming-soon-drop.jpg'],
    },
  ];

  const insertProd = db.prepare(`
    INSERT INTO products (
      name, slug, category_id, collection_id, description, fabric_details,
      price, sale_price, discount_percent, stock, sold_out, featured, new_arrival,
      published, sizes_json, colors_json, images_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
  `);

  for (const p of products) {
    insertProd.run(
      p.name,
      p.slug,
      p.category_id,
      p.collection_id,
      p.description,
      p.fabric_details,
      p.price,
      p.sale_price,
      p.discount_percent,
      p.stock,
      p.sold_out,
      p.featured,
      p.new_arrival,
      JSON.stringify(p.sizes),
      JSON.stringify(p.colors),
      JSON.stringify(p.images),
      now,
      now
    );
  }

  // Seed upcoming Coming Soon drop (launch date 18 days from now)
  const launch = new Date(Date.now() + 18 * 24 * 60 * 60 * 1000).toISOString();
  const launch2 = new Date(Date.now() + 34 * 24 * 60 * 60 * 1000).toISOString();

  db.prepare(`
    INSERT INTO coming_soon (title, tag, description, image_url, launch_date, countdown_enabled, published, sort_order, created_at)
    VALUES (?, ?, ?, ?, ?, 1, 1, 1, ?)
  `).run(
    'ZERO-DEGREE MONOLITH PARKA CAPSULE',
    'DROP 02 // LIMITED ARCHIVE',
    'Architectural storm-proof outerwear, heavyweight brushed knits, and crimson hardware dropping in strictly numbered quantities.',
    '/uploads/seed/coming-soon-drop.jpg',
    launch,
    now
  );

  db.prepare(`
    INSERT INTO coming_soon (title, tag, description, image_url, launch_date, countdown_enabled, published, sort_order, created_at)
    VALUES (?, ?, ?, ?, ?, 1, 1, 2, ?)
  `).run(
    'LAGOS NIGHTS LEATHER & DENIM',
    'CAPSULE 03 // WINTER EDITION',
    'Full-grain distressed leather bombers paired with raw selvedge wide-cut denim tailored for after-dark presence.',
    '/uploads/seed/collection-monolith.jpg',
    launch2,
    now
  );
}
