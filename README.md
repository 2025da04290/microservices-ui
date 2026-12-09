# Orderly (microservices-ui)

Angular UI for the microservices demo: register, sign in, and manage orders.
It calls the API gateway on the same origin:

| UI action | Gateway call |
|---|---|
| Register | `POST /auth/users/register` |
| Sign in | `POST /auth/token` (JWT kept in `sessionStorage`) |
| My orders / all orders | `GET /order/getOrder`, `GET /order` |
| Create / delete | `POST /order`, `DELETE /order/{orderId}` |
| Change status | `PATCH /order/{orderId}/status?status=...` |
| Health pill | `GET /actuator/health` |

## Run locally

```bash
npm ci
npm start      # http://localhost:4200, proxies /auth /order /actuator to the deployed gateway
```

Edit `proxy.conf.json` to point at a local gateway (`http://localhost:9080`) instead.

## Build

```bash
npm run build  # output: dist/microservices-ui/browser
```

## Deploy

Deployed as a static site in the DigitalOcean App Platform app that runs the gateway. Routing:
`/auth`, `/order` and `/actuator/health` go to `api-gateway`; everything else goes to this site.
