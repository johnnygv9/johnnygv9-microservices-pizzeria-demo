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
  console.log('POST', path, body, '->', res);
  return res.json();
}

async function get(path) {
  const res = await fetch(API_BASE + path, { headers: { Origin: window.location.origin } });
  return res.json();
}


async function loadCart() {
    const id = localStorage.sessionID;

  let cartData = null;
  try {
    cartData = await post('/cart', {id});
    console.log('Loaded cart data:', cartData);
  } catch (err) {
    console.error('Failed to load cart:', err);
  }
    cartContainer.innerHTML = '';
    if (cartData && cartData.items && cartData.items.length > 0) {
        cartData.items.forEach(item => {
            const itemDiv = document.createElement('div');
            itemDiv.classList.add('cart-item');
            itemDiv.innerHTML = `
                <span class="item-name">${item.item}</span>
                <span class="item-quantity">Quantity: ${item.quantity}</span>
                <span class="item-price">Price: €${item.price.toFixed(2)}</span>
            `;
            cartContainer.appendChild(itemDiv);
        });
    } else {
        cartContainer.innerHTML = '<p>Your cart is empty.</p>';
    }
}

loadCart();