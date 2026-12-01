const products = [
  {
    id: 9,
    name: "Assaf",
    category: "Assaf",
    price: 2300,
    color: "Assaf Eau de Parfum",
    swatch: "#c9bea8",
    badge: "New",
    image: "Assaf.jpg",
  },
  {
    id: 10,
    name: "Ibraq",
    category: "Ibraq",
    price: 2500,
    color: "Ibraq Eau de Parfum",
    swatch: "#b6c0c8",
    badge: "New",
    image: "IBRAQ.jpg",
  },
];

const money = new Intl.NumberFormat("en-EG", { style: "currency", currency: "EGP", maximumFractionDigits: 0 });
const grid = document.querySelector("#product-grid");
const emptyState = document.querySelector("#empty-state");
const searchInput = document.querySelector("#search-input");
const sortSelect = document.querySelector("#sort-select");
const drawer = document.querySelector("#cart-drawer");
const overlay = document.querySelector("#overlay");
const toast = document.querySelector("#toast");
const DISCOUNT_THRESHOLD = 5000;
const DISCOUNT_RATE = 0.1;
const FREE_SHIPPING_THRESHOLD = 1500;

let activeCategory = "All";
let cart = loadCart();
let toastTimer;
let selectedProductId = null;

function loadCart() {
  try {
    const saved = JSON.parse(localStorage.getItem("menna-store-cart") || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((item) => {
      return Number.isInteger(item.id) && products.some((product) => product.id === item.id)
        && Number.isInteger(item.quantity) && item.quantity > 0;
    });
  } catch (error) {
    console.warn("Could not restore the saved shopping bag.", error);
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem("menna-store-cart", JSON.stringify(cart));
  } catch (error) {
    console.warn("Could not save the shopping bag on this device.", error);
    showToast("Your bag could not be saved on this device.");
  }
}

function renderProducts() {
  const search = searchInput.value.trim().toLowerCase();
  let visibleProducts = products.filter((product) => {
    const matchesCategory = activeCategory === "All" || product.category === activeCategory;
    const matchesSearch = `${product.name} ${product.category} ${product.color}`.toLowerCase().includes(search);
    return matchesCategory && matchesSearch;
  });

  if (sortSelect.value === "price-low") visibleProducts = visibleProducts.sort((a, b) => a.price - b.price);
  if (sortSelect.value === "price-high") visibleProducts = visibleProducts.sort((a, b) => b.price - a.price);

  grid.innerHTML = visibleProducts.map((product) => `
    <article class="product-card">
      <div class="product-image-wrap">
        <button class="product-image-button" type="button" data-open="${product.id}" aria-label="View details for ${product.name}">
          <img class="product-image" src="${product.image}" alt="${product.name}, ${product.color}" loading="lazy" />
        </button>
        ${product.badge ? `<span class="product-badge">${product.badge}</span>` : ""}
        <button class="favorite-button" type="button" aria-label="Add ${product.name} to favorites" aria-pressed="false">♡</button>
      </div>
      <div class="product-info">
        <div class="product-name-row"><h3 class="product-name"><button type="button" data-open="${product.id}">${product.name}</button></h3><span class="product-price">${money.format(product.price)}</span></div>
        <div class="product-meta">
          <span class="product-color"><span class="color-dot" style="background:${product.swatch}"></span>${product.color}</span>
          <button class="add-button" type="button" data-add="${product.id}">Add to bag +</button>
        </div>
      </div>
    </article>
  `).join("");
  emptyState.hidden = visibleProducts.length !== 0;
}

function cartQuantity() {
  return cart.reduce((total, item) => total + item.quantity, 0);
}

function cartSubtotal() {
  return cart.reduce((total, item) => {
    const product = products.find((entry) => entry.id === item.id);
    return total + product.price * item.quantity;
  }, 0);
}

function renderCart() {
  const quantity = cartQuantity();
  const subtotal = cartSubtotal();
  const discount = subtotal >= DISCOUNT_THRESHOLD ? subtotal * DISCOUNT_RATE : 0;
  const total = subtotal - discount;
  const itemCountText = `(${quantity})`;

  document.querySelector("#cart-count").textContent = quantity;
  document.querySelector("#drawer-count").textContent = itemCountText;
  document.querySelector("#cart-items").innerHTML = cart.map((item) => {
    const product = products.find((entry) => entry.id === item.id);
    return `
      <div class="cart-item">
        <img src="${product.image}" alt="" />
        <div class="cart-item-info">
          <strong>${product.name}</strong>
          <span>${product.color} · ${money.format(product.price)}</span>
          <div class="quantity-control" aria-label="Quantity for ${product.name}">
            <button type="button" data-quantity="${product.id}" data-change="-1" aria-label="Remove one ${product.name}">−</button>
            <span>${item.quantity}</span>
            <button type="button" data-quantity="${product.id}" data-change="1" aria-label="Add one ${product.name}">+</button>
          </div>
        </div>
        <div class="cart-item-end">
          <strong>${money.format(product.price * item.quantity)}</strong>
          <button class="remove-item" type="button" data-remove="${product.id}">Remove</button>
        </div>
      </div>
    `;
  }).join("");

  document.querySelector("#cart-empty").classList.toggle("is-visible", quantity === 0);
  document.querySelector("#cart-footer").hidden = quantity === 0;
  document.querySelector("#subtotal").textContent = money.format(subtotal);
  document.querySelector("#discount-amount").textContent = `−${money.format(discount)}`;
  document.querySelector("#discount-row").hidden = discount === 0;
  document.querySelector("#shipping-cost").textContent = subtotal >= FREE_SHIPPING_THRESHOLD ? "Free ♡" : "Calculated at checkout";
  document.querySelector("#total").textContent = money.format(total);

  const remainingForShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progress = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100);
  document.querySelector("#shipping-progress-fill").style.width = `${progress}%`;
  document.querySelector("#shipping-message").textContent = quantity === 0
    ? "Add something lovely to your bag ♡"
    : remainingForShipping > 0
      ? `You're ${money.format(remainingForShipping)} away from free shipping!`
      : "Lovely! Your order ships for free ♡";
  document.querySelector("#auto-note").textContent = discount > 0
    ? `Your 10% little treat is applied automatically — you saved ${money.format(discount)}!`
    : `Your bag is saved automatically${subtotal > 0 ? ` · ${money.format(Math.max(0, DISCOUNT_THRESHOLD - subtotal))} to unlock 10% off` : " ✨"}`;
}

function addToCart(productId) {
  const item = cart.find((entry) => entry.id === productId);
  if (item) item.quantity += 1;
  else cart.push({ id: productId, quantity: 1 });
  saveCart();
  renderCart();
  showToast("A lovely find has been added to your bag ♡");
}

function changeQuantity(productId, amount) {
  const item = cart.find((entry) => entry.id === productId);
  if (!item) return;
  item.quantity += amount;
  cart = cart.filter((entry) => entry.quantity > 0);
  saveCart();
  renderCart();
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

function openProductModal(productId) {
  const product = products.find((entry) => entry.id === productId);
  if (!product) return;

  selectedProductId = product.id;
  document.querySelector("#product-modal-image").src = product.image;
  document.querySelector("#product-modal-image").alt = `${product.name}, ${product.color}`;
  document.querySelector("#product-modal-category").textContent = product.category;
  document.querySelector("#product-modal-name").textContent = product.name;
  document.querySelector("#product-modal-price").textContent = money.format(product.price);
  document.querySelector("#product-modal-description").textContent =
    `Discover ${product.name}, a refined ${product.category.toLowerCase()} fragrance selected for a memorable and elegant impression.`;
  document.querySelector("#product-modal-swatch").style.background = product.swatch;
  document.querySelector("#product-modal-color").textContent = product.color;

  const modal = document.querySelector("#product-modal");
  const modalOverlay = document.querySelector("#product-modal-overlay");
  modalOverlay.hidden = false;
  requestAnimationFrame(() => {
    modalOverlay.classList.add("is-visible");
    modal.classList.add("is-open");
  });
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("product-modal-open");
  document.querySelector("#close-product-modal").focus();
}

function closeProductModal() {
  const modal = document.querySelector("#product-modal");
  const modalOverlay = document.querySelector("#product-modal-overlay");
  modal.classList.remove("is-open");
  modalOverlay.classList.remove("is-visible");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("product-modal-open");
  setTimeout(() => { modalOverlay.hidden = true; }, 250);
  selectedProductId = null;
}

function openCart() {
  overlay.hidden = false;
  requestAnimationFrame(() => overlay.classList.add("is-visible"));
  drawer.classList.add("is-open");
  drawer.setAttribute("aria-hidden", "false");
  document.body.classList.add("cart-open");
  document.querySelector("#close-cart").focus();
}

function closeCart() {
  overlay.classList.remove("is-visible");
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  document.body.classList.remove("cart-open");
  setTimeout(() => { overlay.hidden = true; }, 250);
  document.querySelector("#open-cart").focus();
}

document.querySelector("#product-grid").addEventListener("click", (event) => {
  const addButton = event.target.closest("[data-add]");
  if (addButton) addToCart(Number(addButton.dataset.add));

  const openButton = event.target.closest("[data-open]");
  if (openButton) openProductModal(Number(openButton.dataset.open));

  const favoriteButton = event.target.closest(".favorite-button");
  if (favoriteButton) {
    const favorite = favoriteButton.getAttribute("aria-pressed") !== "true";
    favoriteButton.setAttribute("aria-pressed", String(favorite));
    favoriteButton.classList.toggle("is-favorite", favorite);
    favoriteButton.textContent = favorite ? "♥" : "♡";
    showToast(favorite ? "Saved to your favorites ♡" : "Removed from your favorites");
  }
});

document.querySelector("#cart-items").addEventListener("click", (event) => {
  const quantityButton = event.target.closest("[data-quantity]");
  if (quantityButton) {
    changeQuantity(Number(quantityButton.dataset.quantity), Number(quantityButton.dataset.change));
    return;
  }
  const removeButton = event.target.closest("[data-remove]");
  if (removeButton) {
    cart = cart.filter((item) => item.id !== Number(removeButton.dataset.remove));
    saveCart();
    renderCart();
  }
});

document.querySelectorAll(".filter-chip").forEach((button) => {
  button.addEventListener("click", () => {
    activeCategory = button.dataset.category;
    document.querySelectorAll(".filter-chip").forEach((chip) => chip.classList.toggle("active", chip === button));
    renderProducts();
  });
});

document.querySelectorAll("[data-nav-category]").forEach((link) => {
  link.addEventListener("click", () => {
    activeCategory = link.dataset.navCategory;
    document.querySelectorAll(".filter-chip").forEach((chip) => chip.classList.toggle("active", chip.dataset.category === activeCategory));
    renderProducts();
  });
});

searchInput.addEventListener("input", renderProducts);
sortSelect.addEventListener("change", renderProducts);
document.querySelector("#open-cart").addEventListener("click", openCart);
document.querySelector("#close-cart").addEventListener("click", closeCart);
document.querySelector("#continue-shopping").addEventListener("click", closeCart);
overlay.addEventListener("click", closeCart);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && drawer.classList.contains("is-open")) closeCart();
  if (event.key === "Escape" && document.querySelector("#product-modal").classList.contains("is-open")) closeProductModal();
});
document.querySelector("#close-product-modal").addEventListener("click", closeProductModal);
document.querySelector("#product-modal-overlay").addEventListener("click", closeProductModal);
document.querySelector("#product-modal-add").addEventListener("click", () => {
  if (selectedProductId !== null) {
    addToCart(selectedProductId);
    closeProductModal();
  }
});
document.querySelector("#checkout-button").addEventListener("click", () => {
  showToast("Your lovely picks are ready! Online checkout is coming soon ♡");
});

renderProducts();
renderCart();
