const chatBody = document.querySelector(".chat-body");
const messageInput = document.querySelector(".message-input");
const sendMessage = document.querySelector("#send-message");
const chatbotToggler = document.querySelector("#chatbot-toggler");
const closeChatbot = document.querySelector("#close-chatbot");
const chatForm = document.querySelector(".chat-form");
const menuDisplay = document.getElementById("menu");
const cartButton = document.getElementById("cart-btn");

const API_BASE = 'http://localhost:3000/api';

if (!localStorage.sessionID) {
  localStorage.sessionID = crypto.randomUUID();
}

const baseMessageInputHeight = messageInput.clientHeight;

function syncMessageInputHeight() {
  messageInput.style.height = "auto";

  const nextHeight = messageInput.value.trim()
    ? Math.min(messageInput.scrollHeight, 180)
    : baseMessageInputHeight;

  messageInput.style.height = `${nextHeight}px`;
  chatForm.style.borderRadius = nextHeight > baseMessageInputHeight ? "15px" : "32px";
}

async function post(path, body){
  const res = await fetch(API_BASE + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  console.log(res);
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`HTTP ${res.status}: ${errorText}`);
  }
  return res.json();
}

async function get(path){
  const res = await fetch(API_BASE + path, {
    cache: 'no-store'
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`HTTP ${res.status}: ${errorText}`);
  }
  return res.json();
}

async function put(path, body){
  const res = await fetch(API_BASE + path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`HTTP ${res.status}: ${errorText}`);
  }
  return res.json();
}

// Helper: Capitalize category names
function capitalizeFirstLetter(string) {
  return string.charAt(0).toUpperCase() + string.substring(1);
}

// Helper: Render allergenes footer/legend
function createAllergenesFooter(container, allergenes) {
  const allergenesDiv = document.createElement('div');
  allergenesDiv.id = 'allergenes-footer';
  const header = document.createElement('h3');
  header.textContent = 'Allergene';


  const list = document.createElement('ul');
  list.classList.add('allergenes-footer');
  for (const allergene in allergenes) {
    const li = document.createElement('li');
    li.innerHTML = `<strong>${allergene}:</strong> ${allergenes[allergene]}`;
    list.appendChild(li);
  }
  allergenesDiv.appendChild(header);
  allergenesDiv.appendChild(list);
  container.appendChild(allergenesDiv);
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
        console.log('Adding to cart:', data);
        res = await post('/order', { id, data, operation: "add" });
        addButton.textContent = '✓ Added!';
      } catch (err) {
        console.error('Error adding to cart:', err);
        addButton.textContent = 'Error';
      }

      console.log('Add to cart response:', res);

  
      addButton.disabled = true;

 
      await new Promise(resolve => setTimeout(resolve, 500));
      quantityInput.value = 1;

      try {
        await loadMenu(); // Refresh menu to update available amounts
      } catch (err) {
        console.error('Error reloading menu:', err);
      }

      
    });


  controls.appendChild(quantityInput);
  controls.appendChild(addButton);
  container.appendChild(controls);
}

function toggleCartControls(addButton, available) {
  if (available) {
    addButton.textContent = 'Add';
    addButton.disabled = false;
    return;
  }
  addButton.textContent = 'Unavailable';
  addButton.disabled = true;
}

function toggleAvailableClass(element, isAvailable) {
  const addButton = element.querySelector('.add-to-cart');
  toggleCartControls(addButton, isAvailable);
  if (isAvailable) {
    element.classList.remove('unavailable');
  } else {
    element.classList.add('unavailable');
  }
}


// Recursive renderer (unchanged except where we inject the button)
function renderSection(data, container, title) {

  // Array → list of items
  if (Array.isArray(data)) {
    let list = container.querySelector('#' + `${title}-list`);
    if (!list) {
      list = document.createElement('ul');
      list.classList.add('menu-list');
      list.id = `${title}-list`;

      // Create Header for this section
      const header = document.createElement('h2');
      header.textContent = capitalizeFirstLetter(title);
      container.appendChild(header);
    }

    for (const item of data) {
      const isAvailable = item.available_amount >= 1;
      let li_item = document.getElementById(item.item.replace(/\s+/g, '-').toLowerCase());
      
      if (li_item) {
        toggleAvailableClass(li_item, isAvailable);
        continue;
      }
      
      const li = document.createElement('li');
      li.classList.add('menu-item');
      li.id = item.item.replace(/\s+/g, '-').toLowerCase();


      // Item info
      li.innerHTML = `
        <strong>${capitalizeFirstLetter(item.item)} - ${item.price.toFixed(2)} €</strong>
        ${item.ingredients ? `<br><small>${item.ingredients.join(', ')}</small>` : ''}
        ${item.allergens ? `<br><small><em>Allergene: ${item.allergens.join(', ')}</em></small>` : ''}
      `;


      createCartControls(item, li);
      toggleAvailableClass(li, isAvailable);
      list.appendChild(li);
    }

    container.appendChild(list);
  }

  // Object → deeper structure
  else if (typeof data === 'object' && data !== null) {
    for (const key in data) {
      if (key === 'allergenes') break;
      let subContainer = document.getElementById(key);
      if (!subContainer) {
        subContainer = document.createElement('div');
        subContainer.classList.add('menu-section');
        subContainer.id = key;
        container.appendChild(subContainer);
      }
      renderSection(data[key], subContainer, key);
    }
  }
}

// Main loader
async function loadMenu() {
  const menuData = await get('/menu');
  renderSection(menuData, menuDisplay);
  if (!document.getElementById('allergenes-footer')) {
    createAllergenesFooter(menuDisplay, menuData.allergenes);
  }
}

loadMenu();

// chatbot

function addChatbotMessage(message, fromUser) {
    const element = createMessageElement(message, fromUser);
    chatBody.appendChild(element);
    chatBody.scrollTop = chatBody.scrollHeight;
}

function createMessageElement(message, fromUser) {
    const div = document.createElement("div");
    if (fromUser) {
        div.classList.add("chat-message", "user-message");
    } else {
        div.classList.add("chat-message", "bot-message");
    }
    div.innerHTML = `<p>${message}</p>`;
    return div;
}

function normalizeChatbotMessage(response) {
  if (typeof response === "string" && response.trim().length > 0) {
    return response;
  }

  if (response && typeof response === "object") {
    if (typeof response.message === "string" && response.message.trim().length > 0) {
      return response.message;
    }

    if (typeof response.answer === "string" && response.answer.trim().length > 0) {
      return response.answer;
    }
  }

  return "Sorry, something went wrong. Please try again later.";
}


// Handle outgoing message
async function handleOutgoingMessage(e) {
  e.preventDefault();
    const sessionID = localStorage.sessionID;
    const message = messageInput.value.trim();
    if (!message) return;
    addChatbotMessage(message, true);
    messageInput.value = "";
    syncMessageInputHeight();

    let response;

    try {
      response = await post("/chatbot", { message, sessionID });
    } catch (error) {
      console.error("Error fetching chatbot response:", error);
      response = "Sorry, something went wrong. Please try again later.";
    }

    addChatbotMessage(normalizeChatbotMessage(response), false);
}


// Adjust input field height dynamically
messageInput.addEventListener("input", () => {
  syncMessageInputHeight();
});
// Handle Enter key press for sending messages
messageInput.addEventListener("keydown", (e) => {
  const userMessage = e.target.value.trim();
  if (e.key === "Enter" && !e.shiftKey && userMessage && window.innerWidth > 768) {
    handleOutgoingMessage(e);
  }
});

syncMessageInputHeight();

cartButton.addEventListener("click", function() {
  window.location.href = "cart.html";  // navigates to cart.html
});
sendMessage.addEventListener("click", (e) => handleOutgoingMessage(e));
closeChatbot.addEventListener("click", () => document.body.classList.remove("show-chatbot"));
chatbotToggler.addEventListener("click", () => document.body.classList.toggle("show-chatbot"));