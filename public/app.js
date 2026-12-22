let searchMode = "store";
const $ = (selector) => document.querySelector(selector);
const money = value => typeof value === "number" ? "₹" + value.toLocaleString("en-IN") : value;

function productCard(product, online = false) {
  const image = online ? product.thumbnail : product.image;
  const title = String(online ? product.title : product.name || "Eyewear");
  const price = online ? product.price : (typeof product.price === "number" ? money(product.price) : (product.price || "Price on request"));
  const orderText = `Namaste V+R Optician, mujhe ${title} ke baare mein jankari/order chahiye. Price: ${price || "Please confirm"}.`;
  const orderLink = `https://wa.me/918840729301?text=${encodeURIComponent(orderText)}`;
  return `<article class="product-card">
    <img src="${image || "https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=700"}" alt="${title.replace(/["<>]/g, "")}" loading="lazy">
    <div class="product-info"><small>${online ? (product.source || "Online seller") : (product.category || "V+R collection")}</small>
    <h3>${title}</h3><div class="product-price">${price}</div>
    ${online ? (product.link ? `<a class="online-link" href="${product.link}" target="_blank" rel="noopener">View seller details ↗</a>` : "") : `<p>${product.description || ""}</p><span class="sample-label">SAMPLE ITEM · CONFIRM IN STORE</span>`}<a class="product-order" href="${orderLink}" target="_blank" rel="noopener">WhatsApp par order / poochhein ↗</a></div>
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


// Owner photo gallery: uploaded images are stored in the connected PostgreSQL database.
async function loadGalleryPhotos() {
  const gallery = $("#uploaded-gallery");
  if (!gallery) return;
  try {
    const response = await fetch("/api/gallery");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Gallery load nahi hui.");
    gallery.replaceChildren();
    data.photos.forEach(photo => {
      const link = document.createElement("a");
      link.href = photo.image;
      link.target = "_blank";
      link.rel = "noopener";
      const img = document.createElement("img");
      img.src = photo.image;
      img.alt = photo.name || "V+R Optician uploaded photo";
      img.loading = "lazy";
      const caption = document.createElement("span");
      caption.textContent = photo.name || "Uploaded photo ↗";
      link.append(img, caption);
      gallery.append(link);
    });
    if (!data.photos.length) gallery.innerHTML = "<p>Abhi koi photo upload nahi hui hai.</p>";
  } catch (error) {
    gallery.textContent = error.message || "Photos load nahi hui.";
  }
}

const galleryForm = $("#gallery-upload-form");
if (galleryForm) galleryForm.addEventListener("submit", async event => {
  event.preventDefault();
  const fileInput = $("#gallery-photo-file");
  const key = $("#gallery-admin-key").value.trim();
  const file = fileInput.files && fileInput.files[0];
  const status = $("#gallery-upload-status");
  if (!file || !key) { status.textContent = "Admin key aur photo dono chunein."; return; }
  if (!file.type.startsWith("image/")) { status.textContent = "Kripya image file chunein."; return; }
  if (file.size > 12 * 1024 * 1024) { status.textContent = "Photo 12 MB se chhoti honi chahiye."; return; }
  const submit = galleryForm.querySelector("button[type='submit']");
  submit.disabled = true;
  status.textContent = "Photo taiyar ho rahi hai...";
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error("Photo compress nahi hui.")), "image/jpeg", 0.76));
    const image = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Photo read nahi hui."));
      reader.readAsDataURL(blob);
    });
    status.textContent = "Website par upload ho raha hai...";
    const response = await fetch("/api/gallery", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": key },
      body: JSON.stringify({ name: file.name.replace(/\.[^.]+$/, "").slice(0, 100), image })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Photo upload nahi hui.");
    status.textContent = "Photo website par upload ho gayi!";
    galleryForm.reset();
    await loadGalleryPhotos();
  } catch (error) {
    status.textContent = error.message || "Upload mein dikkat aayi.";
  } finally {
    submit.disabled = false;
  }
});

loadGalleryPhotos();


// Admin panel: product creation and enquiry viewing.
const adminProductForm = $("#admin-product-form");
if (adminProductForm) adminProductForm.addEventListener("submit", async event => {
  event.preventDefault();
  const status = $("#admin-product-status");
  const key = $("#admin-key").value.trim();
  if (!key) { status.textContent = "Pehle Admin key likhein."; return; }
  const values = Object.fromEntries(new FormData(adminProductForm).entries());
  status.textContent = "Product save ho raha hai...";
  const button = adminProductForm.querySelector("button[type='submit']");
  button.disabled = true;
  try {
    const response = await fetch("/api/admin/products", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-key": key },
      body: JSON.stringify(values)
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Product save nahi hua.");
    status.textContent = "Product save ho gaya aur website par dikhne lagega.";
    adminProductForm.reset();
    await loadFeatured();
    const query = $("#search-input").value.trim();
    if (query) runSearch(query);
  } catch (error) { status.textContent = error.message; }
  finally { button.disabled = false; }
});

const loadEnquiriesButton = $("#load-enquiries");
if (loadEnquiriesButton) loadEnquiriesButton.addEventListener("click", async () => {
  const status = $("#admin-enquiry-status");
  const list = $("#admin-enquiry-list");
  const key = $("#admin-key").value.trim();
  if (!key) { status.textContent = "Pehle Admin key likhein."; return; }
  status.textContent = "Enquiries load ho rahi hain...";
  list.replaceChildren();
  loadEnquiriesButton.disabled = true;
  try {
    const response = await fetch("/api/admin/enquiries", { headers: { "x-admin-key": key } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Enquiries load nahi hui.");
    if (!data.length) { status.textContent = "Abhi koi enquiry nahi hai."; return; }
    status.textContent = data.length + " latest enquiries:";
    data.forEach(item => {
      const card = document.createElement("article");
      card.className = "admin-enquiry-item";
      const heading = document.createElement("b");
      heading.textContent = item.customer_name + " · " + item.phone;
      const message = document.createElement("p");
      message.textContent = item.message || "Message nahi diya.";
      const date = document.createElement("small");
      date.textContent = new Date(item.created_at).toLocaleString("en-IN");
      card.append(heading, message, date);
      list.append(card);
    });
  } catch (error) { status.textContent = error.message; }
  finally { loadEnquiriesButton.disabled = false; }
});
