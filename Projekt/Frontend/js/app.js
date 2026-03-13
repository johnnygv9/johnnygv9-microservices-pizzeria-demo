const chatBody = document.querySelector(".chat-body");
const messageInput = document.querySelector(".message-input");
const sendMessage = document.querySelector("#send-message");
const chatbotToggler = document.querySelector("#chatbot-toggler");
const closeChatbot = document.querySelector("#close-chatbot");
const menuDisplay = document.getElementById("menu");
const cartButton = document.getElementById("cart-btn");

const API_BASE = 'http://localhost:3000/api';

if (!localStorage.sessionID) {
  localStorage.sessionID = crypto.randomUUID();
}

async function post(path, body){
  const res = await fetch(API_BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  console.log(res);
  return res.json();
}

async function get(path){
  const res = await fetch(API_BASE + path);
  return res.json();
}

async function put(path, body){
  const res = await fetch(API_BASE + path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return res.json();
}

// Helper: Capitalize category names
function capitalizeFirstLetter(string) {
  return string.charAt(0).toUpperCase() + string.substring(1);
}

// Helper: Render allergenes footer/legend
function createAllergenesFooter(container, allergenes) {
  const header = document.createElement('h3');
  header.textContent = 'Allergene';
  container.appendChild(header);

  const list = document.createElement('ul');
  list.classList.add('allergenes-footer');
  for (const allergene in allergenes) {
    const li = document.createElement('li');
    li.innerHTML = `<strong>${allergene}:</strong> ${allergenes[allergene]}`;
    list.appendChild(li);
  }
  container.appendChild(list);
}

//  create the "Add to Cart" controls
function createCartControls(item, container) {
  const controls = document.createElement('div');
  controls.classList.add('menu-controls');

  const quantityInput = document.createElement('input');
  quantityInput.type = 'number';
  quantityInput.min = 1;
  quantityInput.value = 1;
  quantityInput.classList.add('quantity-input');

  const addButton = document.createElement('button');
  addButton.textContent = 'Add';
  addButton.classList.add('add-to-cart');

  addButton.addEventListener('click', async () => {
    const qty = parseInt(quantityInput.value, 10) || 1;
    const data = {
        ... item, 
        quantity: qty
    };
    const id = localStorage.sessionID;
    let res;
    try {
       res = await post('/order', { id, data, operation: "add" });
    } catch (err) {
      console.error('Error adding to cart:', err);
      addButton.textContent = 'Error';
      setTimeout(() => (addButton.textContent = 'Add'), 1500);
    }

    console.log('Add to cart response:', res);
    addButton.textContent = '✓ Added!';
    addButton.disabled = true;

    try {
      res = await post('/menu', {type: item.type, name: item.item, amount: item.available_amount - qty});
      console.log('Menu update response:', res); 
    } catch (err) {
      console.error('Error updating menu:', err);
    }

    item.available_amount = res.available_amount;
    setTimeout(() => {
    addButton.textContent = 'Add';
    addButton.disabled = false;
    }, 1200)
  });

  controls.appendChild(quantityInput);
  controls.appendChild(addButton);
  container.appendChild(controls);
}

// Recursive renderer (unchanged except where we inject the button)
function renderSection(data, container, title) {
  if (title) {
    const header = document.createElement('h2');
    header.textContent = capitalizeFirstLetter(title);
    container.appendChild(header);
  }

  // Array → list of items
  if (Array.isArray(data)) {
    const list = document.createElement('ul');
    list.classList.add('menu-list');

    for (const item of data) {
      const li = document.createElement('li');
      li.classList.add('menu-item');

      // Item info
      li.innerHTML = `
        <strong>${capitalizeFirstLetter(item.item)}</strong> - ${item.price.toFixed(2)} €
        ${item.ingredients ? `<br><small>${item.ingredients.join(', ')}</small>` : ''}
        ${item.allergens ? `<br><small><em>Allergene: ${item.allergens.join(', ')}</em></small>` : ''}
      `;

      // Inject cart controls
      createCartControls(item, li);

      list.appendChild(li);
    }

    container.appendChild(list);
  }

  // Object → deeper structure
  else if (typeof data === 'object' && data !== null) {
    for (const key in data) {
      if (key === 'allergenes') break;
      const subContainer = document.createElement('div');
      subContainer.classList.add('menu-section');
      renderSection(data[key], subContainer, key);
      container.appendChild(subContainer);
    }
  }
}

// Main loader
async function loadMenu() {
  const menuData = await get('/menu');
  renderSection(menuData, menuDisplay);
  createAllergenesFooter(menuDisplay, menuData.allergenes);
}

loadMenu();

// chatbot

function addChatbotMessage(message, fromUser) {
    const element = createMessaageElement(message, fromUser);
    chatBody.appendChild(element);
    chatBody.scrollTop = chatBody.scrollHeight;
}

function createMessaageElement(message, fromUser) {
    const div = document.createElement("div");
    if (fromUser) {
        div.classList.add("chat-message", "user-message");
    } else {
        div.classList.add("chat-message", "bot-message");
    }
    div.innerHTML = `<p>${message}</p>`;
    return div;
}

// Handle outgoing message
async function handleOutgoingMessage(e) {
  e.preventDefault();
    const sessionID = localStorage.sessionID;
    const message = messageInput.value.trim();
    if (!message) return;
    addChatbotMessage(message, true);
    messageInput.value = "";

    let response;
    
    response = await post("/chatbot", { message, sessionID })
    .catch((error) => {
      console.error("Error fetching chatbot response:", error);
      response = "Entschuldigung, es gab ein Problem bei der Verarbeitung Ihrer Anfrage."
     });
    
    addChatbotMessage(response, false);
    console.log("Chatbot response:", response);
}


// Adjust input field height dynamically
messageInput.addEventListener("input", () => {
  messageInput.style.height = `${messageInput.scrollHeight}px`;
  document.querySelector(".chat-form").style.borderRadius = messageInput.scrollHeight > initialInputHeight ? "15px" : "32px";
});
// Handle Enter key press for sending messages
messageInput.addEventListener("keydown", (e) => {
  const userMessage = e.target.value.trim();
  if (e.key === "Enter" && !e.shiftKey && userMessage && window.innerWidth > 768) {
    handleOutgoingMessage(e);
  }
});

cartButton.addEventListener("click", function() {
  window.location.href = "cart.html";  // navigates to cart.html
});
sendMessage.addEventListener("click", (e) => handleOutgoingMessage(e));
closeChatbot.addEventListener("click", () => document.body.classList.remove("show-chatbot"));
chatbotToggler.addEventListener("click", () => document.body.classList.toggle("show-chatbot"));