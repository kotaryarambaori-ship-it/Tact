let searchMode = "store";
const $ = (selector) => document.querySelector(selector);
const money = value => typeof value === "number" ? "₹" + value.toLocaleString("en-IN") : value;

function productCard(product, online = false) {
  const image = online ? product.thumbnail : product.image;
  const title = String(online ? product.title : product.name || "Eyewear");
  const price = online ? product.price : money(Number(product.price));
  return `<article class="product-card">
    <img src="${image || "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=700"}" alt="${title.replace(/["<>]/g, "")}" loading="lazy">
    <div class="product-info"><small>${online ? (product.source || "Online seller") : (product.category || "V+R collection")}</small>
    <h3>${title}</h3><div class="product-price">${price}</div>
    ${online ? (product.link ? `<a class="online-link" href="${product.link}" target="_blank" rel="noopener">View seller details ↗</a>` : "") : `<p>${product.description || ""}</p><span class="sample-label">SAMPLE ITEM · CONFIRM IN STORE</span>`}</div>
  </article>`;
}

async function loadFeatured() {
  const box = $("#featured-products");
  try {
    const response = await fetch("/api/products");
    if (!response.ok) throw new Error("Products unavailable");
    const products = await response.json();
    box.innerHTML = products.slice(0, 6).map(p => productCard(p)).join("");
  } catch (_e) { box.innerHTML = "<p>Products abhi load nahi ho paaye.</p>"; }
}

async function runSearch(query) {
  const status = $("#search-status");
  const results = $("#search-results");
  const cleanQuery = String(query || "").trim();
  if (!cleanQuery) {
    status.textContent = "Pehle chashme ya frame ka naam likhiye.";
    $("#search-input").focus();
    return;
  }

  const searchButton = $("#search-form button[type='submit']");
  if (searchButton) searchButton.disabled = true;
  status.textContent = searchMode === "online" ? "Online shopping mein search ho raha hai..." : "V+R collection mein search ho raha hai...";
  results.innerHTML = "";

  try {
    if (searchMode === "online") {
      const response = await fetch("/api/shopping-search?q=" + encodeURIComponent(cleanQuery));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Online search abhi nahi ho paaya.");
      const items = Array.isArray(data.results) ? data.results : [];
      results.innerHTML = items.length ? items.map(p => productCard(p, true)).join("") : "<p>Online shopping mein result nahi mila. Dusra naam try karein.</p>";
      status.textContent = items.length ? items.length + " online result(s) mile." : "Online result nahi mila.";
      return;
    }

    const response = await fetch("/api/products?q=" + encodeURIComponent(cleanQuery));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "V+R search failed.");
    const items = Array.isArray(data) ? data : [];
    if (items.length) {
      results.innerHTML = items.map(p => productCard(p)).join("");
      status.textContent = items.length + " V+R collection result(s) mile.";
      return;
    }

    // If the local catalogue has no match, show online shopping results here too.
    status.textContent = "V+R collection mein nahi mila. Online shopping mein dekh rahe hain...";
    const onlineResponse = await fetch("/api/shopping-search?q=" + encodeURIComponent(cleanQuery));
    const onlineData = await onlineResponse.json();
    if (!onlineResponse.ok) throw new Error(onlineData.error || "Online results abhi nahi mil paaye.");
    const onlineItems = Array.isArray(onlineData.results) ? onlineData.results : [];
    results.innerHTML = onlineItems.length ? onlineItems.map(p => productCard(p, true)).join("") : "<p>Koi result nahi mila. Dusra naam try karein.</p>";
    status.textContent = onlineItems.length ? "V+R collection mein nahi mila; " + onlineItems.length + " online shopping result(s) mile." : "V+R aur online shopping dono mein result nahi mila.";
  } catch (error) {
    status.textContent = error.message || "Search mein dikkat aayi. Thodi der baad try karein.";
  } finally {
    if (searchButton) searchButton.disabled = false;
  }
}

$("#search-form").addEventListener("submit", event => {
  event.preventDefault();
  runSearch($("#search-input").value);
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
  runSearch(button.dataset.category);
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

// Load the previously supplied owner photo from a text asset, so it works on Render.
fetch("/owner-banner.b64")
  .then(response => {
    if (!response.ok) throw new Error("Owner photo asset not found");
    return response.text();
  })
  .then(encoded => {
    const image = document.querySelector(".owner-banner img");
    if (image && encoded.trim()) image.src = "data:image/jpeg;base64," + encoded.trim();
  })
  .catch(error => console.error("Owner photo could not be loaded:", error));
