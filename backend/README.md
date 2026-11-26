# Global Friend API

## Run locally

1. Use Node.js 22 or newer.
2. Create a MongoDB Atlas cluster and database user. Add the backend host IP to Atlas **Network Access**.
3. Copy `.env.example` to `.env`, set `MONGODB_URI`, `JWT_SECRET`, `MONGODB_DB_NAME`, and your SMTP connection settings. Keep credentials only in this server-side file.
4. Configure `OWNER_EMAIL` and a strong `OWNER_PASSWORD` to enable the admin payment-review account.
5. Configure `PAYMENT_BANK_BIN`, `PAYMENT_ACCOUNT_NUMBER`, and `PAYMENT_ACCOUNT_NAME` for the owner-controlled receiving account. VietQR payloads are generated offline; the account details are not sent to an external QR service.
6. Set `GEMINI_API_KEY` to enable the floating AI chat.
7. Run `npm install` and `npm run dev` in this directory.
8. In another terminal, run the React app from the project root with `npm start`.

The API listens on port `5003`; the frontend's default API base is `http://localhost:5003/api`.
The health check is `GET /api/health` and reports MongoDB connectivity. The API creates its collections and indexes on startup. It seeds demo guides and accounts in MongoDB outside production.

## Seed accounts

Local development seeds three travelers and twelve guide profiles. Every seeded account uses the password `Practice123!`. Seed profiles and photos are demonstration data, contain no invented reviews, and are marked as demo.

Travelers:

- `lan.traveler@example.test`
- `minh.traveler@example.test`
- `anna.traveler@example.test`

Guides:

- `anh.guide@example.test`
- `bao.guide@example.test`
- `mai.guide@example.test`
- `huy.guide@example.test`
- `linh.guide@example.test`
- `phuc.guide@example.test`
- `thao.guide@example.test`
- `nam.guide@example.test`
- `yen.guide@example.test`
- `khoa.guide@example.test`
- `my.guide@example.test`
- `tuan.guide@example.test`

The seed runs only outside production and inserts missing rows without overwriting existing account passwords or booking data. These accounts are for local practice only.

## Payments and accounting

Bookings, users, guide profiles, payments, reviews, availability, direct chat, and AI chat history are stored in MongoDB. Bookings use integer VND guide rates and must be confirmed by the guide before the traveler can pay. The API calculates a 50% deposit using `ceil(total / 2)` and creates a VietQR code with the transfer amount and booking reference. After the trip is marked complete by both participants, the traveler can pay the remaining balance using another QR code.

Transfer claims remain pending until an administrator checks the receiving bank account and confirms or rejects them. A customer's button click is never treated as proof of payment. Confirmed payments create guide-earnings ledger entries. `PLATFORM_FEE_PERCENT` defaults to `0`; guide net earnings are gross confirmed payments minus the configured fee. A booking is reviewable only after both traveler and guide confirm completion. Each participant may submit one 1-5 star review.

Registration OTP delivery requires a working SMTP server. The API returns a configuration error instead of creating a pretend account or marking an unverified transfer paid. Never commit `.env` or paste MongoDB, SMTP, or bank credentials into chat.
