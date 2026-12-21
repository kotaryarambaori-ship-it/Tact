let searchMode = "store";
const $ = (selector) => document.querySelector(selector);
const money = value => typeof value === "number" ? "₹" + value.toLocaleString("en-IN") : value;

function productCard(product, online = false) {
  const image = online ? product.thumbnail : product.image;
  const title = online ? product.title : product.name;
  const price = online ? product.price : money(Number(product.price));
  return `<article class="product-card">
    <img src="${image || "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=700"}" alt="${title.replace(/["<>]/g, "")}" loading="lazy">
    <div class="product-info"><small>${online ? (product.source || "Online seller") : product.category}</small>
    <h3>${title}</h3><div class="product-price">${price}</div>
    ${online ? (product.link ? `<a class="online-link" href="${product.link}" target="_blank" rel="noopener">View seller details ↗</a>` : "") : `<p>${product.description || ""}</p><span class="sample-label">SAMPLE ITEM · CONFIRM IN STORE</span>`}</div>
  </article>`;
}

async function loadFeatured() {
  const box = $("#featured-products");
  try {
    const response = await fetch("/api/products");
    const products = await response.json();
    box.innerHTML = products.slice(0, 6).map(p => productCard(p)).join("");
  } catch (_e) { box.innerHTML = "<p>Products abhi load nahi ho paaye.</p>"; }
}

async function runSearch(query) {
  const status = $("#search-status");
  const results = $("#search-results");
  status.textContent = "Searching...";
  results.innerHTML = "";
  try {
    const endpoint = searchMode === "online" ? "/api/shopping-search?q=" : "/api/products?q=";
    const response = await fetch(endpoint + encodeURIComponent(query));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Search failed");
    const items = searchMode === "online" ? data.results : data;
    results.innerHTML = items.length ? items.map(p => productCard(p, searchMode === "online")).join("") : "<p>Koi result nahi mila. Dusra naam try karein.</p>";
    status.textContent = items.length ? items.length + " result(s) mile." : "No results.";
  } catch (error) {
    status.textContent = error.message;
  }
}

$("#search-form").addEventListener("submit", event => {
  event.preventDefault();
  const query = $("#search-input").value.trim();
  if (query) runSearch(query);
});
document.querySelectorAll(".tab").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(tab => tab.classList.remove("active"));
  button.classList.add("active");
  searchMode = button.dataset.mode;
  const query = $("#search-input").value.trim();
  if (query) runSearch(query);
  else $("#search-status").textContent = searchMode === "online" ? "Online shopping search: naam likhkar Search dabayein." : "V+R collection mein search karein.";
}));
document.querySelectorAll(".category-card").forEach(button => button.addEventListener("click", async () => {
  searchMode = "store";
  document.querySelectorAll(".tab").forEach(tab => tab.classList.toggle("active", tab.dataset.mode === "store"));
  $("#search-input").value = button.dataset.category;
  $("#search").scrollIntoView({ behavior: "smooth" });
  const response = await fetch("/api/products?category=" + encodeURIComponent(button.dataset.category));
  const products = await response.json();
  $("#search-results").innerHTML = products.length ? products.map(p => productCard(p)).join("") : "<p>Is category mein abhi sample listing nahi hai. Store par poochhein.</p>";
  $("#search-status").textContent = products.length + " sample item(s).";
}));

$("#enquiry-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = Object.fromEntries(new FormData(form).entries());
  const status = $("#enquiry-status");
  status.textContent = "Sending...";
  try {
    const response = await fetch("/api/enquiries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(values) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Send failed");
    status.textContent = data.message;
    form.reset();
  } catch (error) { status.textContent = error.message; }
});

loadFeatured();