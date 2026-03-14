const cartContainer = document.getElementById('cart-container');
const API_BASE = 'http://localhost:3000/api';

if (!localStorage.sessionID) {
  localStorage.sessionID = crypto.randomUUID();
}

async function post(path, body) {
  const res = await fetch(API_BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`HTTP ${res.status}: ${errorText}`);
  }
  return res.json();
}

async function loadCart() {
  const id = localStorage.sessionID;
  let cartData = null;
  try {
    cartData = await post('/cart', { id });
  } catch (err) {
    console.error('Failed to load cart:', err);
  }

  cartContainer.innerHTML = '';

  if (!cartData || !cartData.items || cartData.items.length === 0) {
    cartContainer.innerHTML = '<p class="empty-cart">Your cart is empty.</p>';
    return;
  }

  const table = document.createElement('table');
  table.classList.add('cart-table');
  table.innerHTML = `
    <thead>
      <tr>
        <th>Item</th>
        <th>Quantity</th>
        <th>Unit Price</th>
        <th>Subtotal</th>
        <th></th>
      </tr>
    </thead>
    <tbody id="cart-tbody"></tbody>
  `;
  cartContainer.appendChild(table);

  const tbody = document.getElementById('cart-tbody');
  cartData.items.forEach(item => renderRow(tbody, item));

  const footer = document.createElement('div');
  footer.classList.add('cart-footer');
  footer.innerHTML = `
    <span class="cart-total" id="cart-total">Total: \u20AC${cartData.totalInEuro.toFixed(2)}</span>
    <button class="checkout-btn" id="checkout-btn">Checkout</button>
  `;
  cartContainer.appendChild(footer);

  document.getElementById('checkout-btn').addEventListener('click', handleCheckout);
}

function renderRow(tbody, item) {
  const tr = document.createElement('tr');
  tr.dataset.itemName = item.item;
  tr.innerHTML = `
    <td>${item.item}</td>
    <td><input class="qty-input" type="number" min="1" value="${item.quantity}" data-original="${item.quantity}"></td>
    <td>\u20AC${item.price.toFixed(2)}</td>
    <td class="subtotal">\u20AC${(item.price * item.quantity).toFixed(2)}</td>
    <td><button class="delete-btn" title="Remove item">&#10005;</button></td>
  `;
  tr.querySelector('.qty-input').addEventListener('change', e => handleQuantityChange(tr, item, e.target));
  tr.querySelector('.delete-btn').addEventListener('click', () => handleDelete(tr, item));
  tbody.appendChild(tr);
}

async function handleDelete(tr, item) {
  const id = localStorage.sessionID;
  const itemToDelete = { ...item, quantity: item.quantity };
  try {
    const updated = await post('/order', { id, data: itemToDelete, operation: 'delete' });
    tr.remove();
    updateTotal(updated.totalInEuro);
    checkEmptyCart();
  } catch (err) {
    console.error('Failed to delete item:', err);
  }
}

async function handleQuantityChange(tr, item, input) {
  const newQty = parseInt(input.value, 10);
  if (!newQty || newQty < 1) {
    input.value = input.dataset.original;
    return;
  }
  const id = localStorage.sessionID;
  const operation = input.dataset.original > newQty ? 'delete' : 'add';
  const updatedItem = { ...item, quantity: Math.abs(newQty - input.dataset.original) };
  try {
    const updated = await post('/order', { id, data: updatedItem, operation: operation });
    input.dataset.original = newQty;
    tr.querySelector('.subtotal').textContent = `\u20AC${(item.price * newQty).toFixed(2)}`;
    updateTotal(updated.totalInEuro);
  } catch (err) {
    console.error('Failed to update quantity:', err);
    input.value = input.dataset.original;
  }
}

function updateTotal(totalInEuro) {
  const el = document.getElementById('cart-total');
  if (el) el.textContent = `Total: \u20AC${totalInEuro.toFixed(2)}`;
}

function checkEmptyCart() {
  const tbody = document.getElementById('cart-tbody');
  if (tbody && tbody.children.length === 0) {
    cartContainer.innerHTML = '<p class="empty-cart">Your cart is empty.</p>';
  }
}

async function handleCheckout() {
  const id = localStorage.sessionID;
  const btn = document.getElementById('checkout-btn');
  btn.disabled = true;
  btn.textContent = 'Processing\u2026';
  try {
    await post('/confirm', { id });
  } catch (err) {
    console.error('confirmOrder failed:', err);
  }
  localStorage.removeItem('sessionID');

  const modal = document.getElementById('thankyou-modal');
  modal.classList.add('active');
  document.getElementById('modal-close-btn').addEventListener('click', () => {
    window.location.href = 'index.html';
  });
  modal.addEventListener('click', e => {
    if (e.target === modal) window.location.href = 'index.html';
  });
}

loadCart();