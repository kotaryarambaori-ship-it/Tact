const express = require("express");
const path = require("path");
const { Pool } = require("pg");

const app = express();
const PORT = process.env.PORT || 3000;
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes("localhost") ? false : { rejectUnauthorized: false }
    })
  : null;
let dbReady = false;

app.use(express.json({ limit: "8mb" }));
app.use(express.static(path.join(__dirname, "public")));

const sampleProducts = [
  { id: "sample-1", name: "Classic Black Frame", category: "Men", price: 899, image: "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=700", description: "Classic everyday frame. Sample listing; confirm availability in store.", sample: true },
  { id: "sample-2", name: "Elegant Transparent Frame", category: "Women", price: 1099, image: "https://images.unsplash.com/photo-1574258495973-f010dfbb5371?w=700", description: "Lightweight modern look. Sample listing; confirm availability in store.", sample: true },
  { id: "sample-3", name: "Kids Colourful Frame", category: "Kids", price: 699, image: "https://images.unsplash.com/photo-1577803645773-f96470509666?w=700", description: "Comfortable style for children. Sample listing; confirm availability in store.", sample: true },
  { id: "sample-4", name: "UV Sunglasses", category: "Sunglasses", price: 1299, image: "https://images.unsplash.com/photo-1510218830377-2e994ea9087d?w=700", description: "Sunglasses sample. Confirm lens protection and availability before purchase.", sample: true },
  { id: "sample-5", name: "Reading Glasses", category: "Reading", price: 499, image: "https://images.unsplash.com/photo-1508296695146-257a814070b4?w=700", description: "Reading frame sample. Lens power must be confirmed by an eye-care professional.", sample: true },
  { id: "sample-6", name: "Computer Glasses", category: "Computer", price: 999, image: "https://images.unsplash.com/photo-1591076482161-42ce6da69f67?w=700", description: "Computer glasses sample. Confirm lens options in store.", sample: true }
];

async function initDb() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'Other',
      price NUMERIC(10,2) NOT NULL DEFAULT 0,
      image TEXT,
      description TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS enquiries (
      id SERIAL PRIMARY KEY,
      customer_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      message TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS gallery_photos (
      id SERIAL PRIMARY KEY,
      filename TEXT NOT NULL,
      image_data TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  dbReady = true;
}

async function getProducts() {
  if (!pool) return sampleProducts;
  const { rows } = await pool.query("SELECT id, name, category, price_label AS price, image, description FROM products WHERE active IS TRUE ORDER BY created_at DESC");
  return rows.length ? rows : sampleProducts;
}

app.get("/api/health", async (_req, res) => {
  let database = pool ? (dbReady ? "connected" : "error") : "not_configured";
  if (pool && dbReady) {
    try { await pool.query("SELECT 1"); }
    catch (_e) { database = "error"; dbReady = false; }
  }
  res.json({ ok: true, service: "V+R Optician", database, shoppingSearchConfigured: Boolean(process.env.SERPAPI_API_KEY), adminConfigured: Boolean(process.env.ADMIN_KEY) });
});

app.get("/api/products", async (req, res) => {
  try {
    const products = await getProducts();
    const q = String(req.query.q || "").trim().toLowerCase();
    const category = String(req.query.category || "").trim().toLowerCase();
    res.json(products.filter(p =>
      (!q || [p.name, p.category, p.description].join(" ").toLowerCase().includes(q)) &&
      (!category || String(p.category).toLowerCase() === category)
    ));
  } catch (e) { res.status(500).json({ error: "Products load nahi ho paaye." }); }
});

app.get("/api/shopping-search", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) return res.status(400).json({ error: "Search mein chashme ka naam likhiye." });
  if (!process.env.SERPAPI_API_KEY) {
    return res.status(503).json({ error: "Online shopping search abhi configure nahi hai. Admin ko Render mein SERPAPI_API_KEY set karni hogi.", configured: false });
  }
  try {
    const url = new URL("https://serpapi.com/search.json");
    url.searchParams.set("engine", "google_shopping");
    url.searchParams.set("q", q + " eyeglasses");
    url.searchParams.set("gl", "in");
    url.searchParams.set("hl", "en");
    url.searchParams.set("api_key", process.env.SERPAPI_API_KEY);
    const response = await fetch(url);
    if (!response.ok) throw new Error("Shopping search provider error");
    const data = await response.json();
    const results = (data.shopping_results || []).slice(0, 20).map((item, i) => ({
      id: "online-" + i,
      title: item.title || "Eyewear",
      price: item.price || "Price not listed",
      source: item.source || "Online seller",
      thumbnail: item.thumbnail || "",
      link: item.product_link || item.link || ""
    }));
    res.json({ results, total: results.length });
  } catch (_e) { res.status(502).json({ error: "Online shopping results abhi nahi mil paaye. Thodi der baad try karein." }); }
});

app.get("/api/gallery", async (_req, res) => {
  if (!pool || !dbReady) return res.status(503).json({ error: "Gallery upload ke liye database connected nahi hai." });
  try {
    const { rows } = await pool.query("SELECT id, filename, image_data FROM gallery_photos ORDER BY created_at DESC LIMIT 40");
    res.json({ photos: rows.map(row => ({ id: row.id, name: row.filename, image: "data:image/jpeg;base64," + row.image_data })) });
  } catch (_e) { res.status(500).json({ error: "Gallery photos load nahi hui." }); }
});

app.post("/api/gallery", async (req, res) => {
  if (!process.env.ADMIN_KEY || req.get("x-admin-key") !== process.env.ADMIN_KEY) {
    return res.status(401).json({ error: "Admin key galat hai." });
  }
  if (!pool || !dbReady) return res.status(503).json({ error: "Photo save karne ke liye database connected nahi hai." });
  const { name, image } = req.body || {};
  if (typeof image !== "string" || !image.startsWith("data:image/jpeg;base64,")) {
    return res.status(400).json({ error: "Valid photo select karein." });
  }
  const encoded = image.slice("data:image/jpeg;base64,".length);
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length > 6 * 1024 * 1024) {
    return res.status(413).json({ error: "Photo size zyada hai. Chhoti photo chunein." });
  }
  try {
    const safeName = String(name || "V+R photo").replace(/[<>]/g, "").slice(0, 100) || "V+R photo";
    await pool.query("INSERT INTO gallery_photos(filename, image_data) VALUES($1,$2)", [safeName, encoded]);
    await pool.query("DELETE FROM gallery_photos WHERE id NOT IN (SELECT id FROM gallery_photos ORDER BY created_at DESC LIMIT 40)");
    res.status(201).json({ ok: true, message: "Photo website par upload ho gayi." });
  } catch (_e) { res.status(500).json({ error: "Photo database mein save nahi hui." }); }
});

app.post("/api/enquiries", async (req, res) => {
  const { name, phone, message } = req.body || {};
  if (!name || !phone) return res.status(400).json({ error: "Naam aur mobile number zaroori hain." });
  if (!pool || !dbReady) return res.status(503).json({ error: "Enquiry save karne ke liye database connected nahi hai. Render mein DATABASE_URL check karein." });
  try {
    await pool.query("INSERT INTO enquiries(customer_name, phone, message) VALUES($1,$2,$3)", [String(name).slice(0,100), String(phone).slice(0,30), String(message || "").slice(0,1000)]);
    res.json({ ok: true, message: "Dhanyavaad! Aapki enquiry receive ho gayi." });
  } catch (_e) { res.status(500).json({ error: "Enquiry save nahi ho paayi." }); }
});

app.get("/api/admin/enquiries", async (req, res) => {
  if (!process.env.ADMIN_KEY || req.get("x-admin-key") !== process.env.ADMIN_KEY) return res.status(401).json({ error: "Unauthorized" });
  if (!pool) return res.status(503).json({ error: "Enquiry dashboard ke liye DATABASE_URL set karein." });
  try {
    const { rows } = await pool.query("SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 100");
    res.json(rows);
  } catch (_e) { res.status(500).json({ error: "Enquiries load nahi hui." }); }
});

app.post("/api/admin/products", async (req, res) => {
  if (!process.env.ADMIN_KEY || req.get("x-admin-key") !== process.env.ADMIN_KEY) return res.status(401).json({ error: "Unauthorized" });
  if (!pool) return res.status(503).json({ error: "Product management ke liye DATABASE_URL set karein." });
  const { name, category, price, image, description } = req.body || {};
  if (!name || !category || !Number.isFinite(Number(price))) return res.status(400).json({ error: "Name, category aur valid price zaroori hain." });
  try {
    const priceLabel = "₹" + Number(price).toLocaleString("en-IN");
    const { rows } = await pool.query("INSERT INTO products(name,category,price_label,image,description,active) VALUES($1,$2,$3,$4,$5,true) RETURNING id,name,category,price_label AS price,image,description", [String(name).slice(0,150), String(category).slice(0,60), priceLabel, String(image || ""), String(description || "")]);
    res.status(201).json(rows[0]);
  } catch (_e) { res.status(500).json({ error: "Product save nahi hua." }); }
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));

initDb().then(() => {
  app.listen(PORT, () => console.log("V+R Optician server running on " + PORT));
}).catch(err => {
  console.error("Database initialization failed:", err.message);
  app.listen(PORT, () => console.log("V+R Optician server running without database on " + PORT));
});