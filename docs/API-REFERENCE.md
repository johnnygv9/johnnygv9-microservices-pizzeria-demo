# API Reference

Base URL: `http://localhost:3000/api`

## Chatbot
### `POST /chatbot`
Route: `chatbot-service.getResponse`

Request body:
```json
{
  "sessionID": "<uuid>",
  "message": "I'd like a pizza and a cola"
}
```

Response body:
```json
"Natural language response string"
```

## Menu
### `GET /menu`
Route: `menu-service.getMenu`

Response body:
```json
{
  "drinks": [...],
  "dishes": [...],
  "allergenes": {...}
}
```

### `POST /menu`
Route: `menu-service.setStock`

Purpose: admin-style absolute stock update.

Request body:
```json
{
  "type": "drink",
  "name": "Cola",
  "amount": 42
}
```

Response body:
```json
{
  "id": 1,
  "name": "Cola",
  "available_amount": 42
}
```

## Order
### `POST /order`
Route: `order-service.updateOrder`

Request body:
```json
{
  "id": "<session-or-order-id>",
  "operation": "add",
  "data": {
    "item": "Margherita",
    "type": "pizza",
    "quantity": 1,
    "price": 8.5
  }
}
```

`operation` values:
- `add`
- `delete`

Response body:
```json
{
  "id": "...",
  "items": [...],
  "totalInEuro": 17,
  "status": "pending"
}
```

### `POST /cart`
Route: `order-service.getOrder`

Request body:
```json
{
  "id": "<session-or-order-id>"
}
```

Response body:
```json
{
  "id": "...",
  "items": [...],
  "totalInEuro": 17,
  "status": "pending"
}
```

### `POST /confirm`
Route: `order-service.confirmOrder`

Request body:
```json
{
  "id": "<session-or-order-id>"
}
```

Response body:
```json
{
  "id": "...",
  "items": [...],
  "totalInEuro": 17,
  "status": "confirmed"
}
```
