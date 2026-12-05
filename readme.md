# MERN & Razorpay Integration: Q&A and App Flow Guide

Technical architecture, security considerations, and step-by-step implementation guide for handling payments across the MERN stack (**MongoDB, Express, React, Node.js**) using **Razorpay**.

---

## 1. End-to-End Application Flow

```mermaid
sequenceDiagram
    participant React as React Frontend (Vite)
    participant Express as Node/Express Backend
    participant Razorpay as Razorpay API
    participant MongoDB as MongoDB

    React->>Express: 1. POST /api/payments/create-order (amount)
    Express->>Razorpay: 2. orders.create(amount * 100) using .env keys
    Razorpay-->>Express: 3. Return order_id
    Express-->>React: 4. Forward order_id
    React->>Razorpay: 5. Open checkout.js modal & user completes payment
    Razorpay-->>React: 6. Return order_id, payment_id, signature
    React->>Express: 7. POST /api/payments/verify-payment
    Express->>Express: 8. Verify HMAC-SHA256 signature (crypto + KEY_SECRET)
    Express->>MongoDB: 9. Save verified transaction
    Express-->>React: 10. Return { success: true }
```

### Step-by-Step Breakdown
1. **Frontend to Backend (Order Creation Request):** The user clicks **Buy Now** for a product in the React UI. Axios initiates a `POST` request to `/api/payments/create-order` containing the intended purchase amount.
2. **Backend to Razorpay (Order Generation):** The Express backend converts the amount into the smallest currency unit (multiplying INR by `100` to obtain paise) and invokes `razorpayInstance.orders.create()`. This API call utilizes `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` configured via `dotenv`.
3. **Razorpay to Backend to Frontend (Order ID Relay):** Razorpay registers the transaction request, binds it to the specified amount, and returns an initialized order object containing a unique `order_id`. The backend forwards this `order_id` to the React client.
4. **Frontend to Razorpay Modal (Checkout Initialization):** React dynamically injects `https://checkout.razorpay.com/v1/checkout.js` into the DOM. Once loaded, the script configures and mounts the Razorpay checkout modal using the public `VITE_RAZORPAY_KEY_ID` and the received `order_id`.
5. **User to Razorpay (Payment Execution):** The user selects a payment method (domestic test card, Netbanking, UPI, or wallet) and submits payment credentials directly inside the secure iframe/modal running in Test Mode.
6. **Razorpay to Frontend (Cryptographic Handshake Receipt):** Upon authorization, Razorpay passes three parameters back to the frontend checkout `handler` callback: `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`.
7. **Frontend to Backend (Verification Payload):** React collects these three cryptographic values and dispatches them via a `POST` request to `/api/payments/verify-payment`.
8. **Backend to MongoDB to Frontend (Verification & Settlement):** The backend validates authenticity by constructing an expected signature using Node.js's native `crypto` module:
   ```javascript
   const generatedSignature = crypto
     .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
     .update(`${razorpay_order_id}|${razorpay_payment_id}`)
     .digest("hex");
   ```
   If `generatedSignature === razorpay_signature`, the payment record is saved to MongoDB, and `{ success: true }` is returned to trigger the order confirmation screen.

---

## 2. Q&A: Razorpay Integration

### Why we do it?
Direct connections between individual commercial web applications and underlying banking infrastructure are practically unfeasible. Individual businesses cannot reasonably maintain dedicated, compliant integrations with every retail bank, card network (Visa, Mastercard, RuPay), and UPI PSP. Razorpay acts as an authorized, PCI-DSS compliant intermediary that securely ingests and tokenizes credentials, handles bank authentication, and settles captured funds directly into your merchant account.

### How we do it?
The integration follows a strict 4-step architectural handshake:
1. **Create an Order (Backend):** Initialize the transaction server-side using the `razorpay` SDK, pinning the exact amount and currency to a server-controlled entity using private API keys.
2. **Open Checkout (Frontend):** Dynamically inject `checkout.js` and open the payment interface by supplying the generated `order_id` along with the public `key_id`.
3. **Process Payment (Razorpay Modal):** Allow Razorpay's PCI-compliant environment to capture payment credentials and return `razorpay_order_id`, `razorpay_payment_id`, and `razorpay_signature`.
4. **Verify Signature (Backend):** Use Node's built-in `crypto` module to execute an HMAC-SHA256 comparison using the secret key, verifying data integrity before writing the completed transaction to MongoDB.

### Its use?
- **Unified Payment Methods:** Exposes UPI, credit/debit cards, net banking, and digital wallets within a single checkout UI.
- **Deterministic Transaction Lifecycle:** Tracks operational states directly linked to unique server-side `order_id` entities (`created`, `attempted`, `paid`, `failed`, `refunded`).
- **Asynchronous Webhook Ingestion:** Allows automated backend handling via Webhooks, ensuring transactions update accurately even if network dropouts interrupt the frontend redirect.

### Problems it solves?
- **Security & Regulatory Compliance:** Isolates raw customer financial data from your servers, satisfying strict PCI-DSS scope requirements.
- **Price Tampering Mitigation:** Binds payment authorizations directly to server-generated orders, preventing clients from modifying prices in browser memory.
- **Fraudulent Payment Submission:** Ensures malicious users cannot fake a "Payment Successful" payload; the backend strictly verifies the cryptographic HMAC-SHA256 signature.
- **Banking Fragmentation:** Eliminates the need to manage separate APIs across dozens of card issuers and banking networks.

---

## 3. Q&A: `dotenv` (Environment Variables)

### Why we do it?
Hardcoding sensitive credentials directly in source files introduces major security risks. Source code is tracked in version control (Git) and shared across teams. Using `dotenv` separates dynamic run-time configurations and secrets (`RAZORPAY_KEY_SECRET`, `MONGO_URI`, `PORT`) from static application logic.

### How we do it?
1. **Install the package** in your backend directory:
   ```bash
   npm install dotenv
   ```
2. **Create a `.env` file** in the root of your `backend/` folder:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/razorpay_mern
   RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxx
   RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxx
   ```
3. **Load it at the top of your entry file** before importing dependent modules:
   ```javascript
   import dotenv from "dotenv";
   dotenv.config();
   ```
4. **Read values via `process.env`:**
   ```javascript
   const keySecret = process.env.RAZORPAY_KEY_SECRET;
   ```
5. **Add `.env` to `.gitignore`** so secrets are never pushed to GitHub.

### Its use?
`dotenv` parses your local `.env` file on application startup and loads each `KEY=VALUE` pair into Node's global `process.env` object. Without it, environment reads evaluate to `undefined`, causing initialization errors such as Razorpay's `key_id is mandatory`.

### Problems it solves?
- **Prevents Credential Exposure:** Eliminates accidental publication of database URIs and private API keys to Git repositories.
- **Environment Agility:** Lets the exact same codebase run across local development, staging, and production simply by swapping `.env` values.
- **Configuration Isolation:** Prevents merge conflicts when developers use different local ports or database instances.

---

## 4. Quick Reference: Setup & Test Mode Checklist

| Component / Category | Parameter / Detail | Description & Usage Notes |
| :--- | :--- | :--- |
| **Backend `.env`** | `PORT`, `MONGO_URI` | Express server port and MongoDB connection string. |
| **Backend `.env`** | `RAZORPAY_KEY_ID` | Public integration key used in backend SDK initialization. |
| **Backend `.env`** | `RAZORPAY_KEY_SECRET` | Private cryptographic key for signature verification; keep secret. |
| **Frontend `.env`** | `VITE_RAZORPAY_KEY_ID` | Public identifier passed to `checkout.js`; Vite requires the `VITE_` prefix. |
| **Backend Endpoints** | `POST /api/payments/create-order` | Converts INR to paise (`amount * 100`) and returns Razorpay `order_id`. |
| **Backend Endpoints** | `POST /api/payments/verify-payment` | Validates HMAC-SHA256 signature and commits records to MongoDB. |
| **Domestic Test Cards** | **Visa Debit:** `4100 2800 0000 1007` | Expiry: Any future date. CVV: Any 3 digits. |
| **Domestic Test Cards** | **Mastercard Credit:** `5555 5100 0008 1006` | Expiry: Any future date. CVV: Any 3 digits. |
| **Domestic Test Cards** | **Mastercard Prepaid:** `5180 2872 0009 1001` | Expiry: Any future date. CVV: Any 3 digits. |
| **Domestic Test Cards** | **RuPay Credit:** `6527 6589 0000 1005` | Expiry: Any future date. CVV: Any 3 digits. |
| **Test Mode OTP Tip** | Bypass Saved Card OTP | Uncheck *"Save this card securely"* or click **Skip OTP**. Use any 6 digits or click **Success** on mock bank pages. |
| **Production Checklist** | Server-side Price Lookup | Fetch true product prices from MongoDB on the backend; never trust client-sent totals. |
| **Production Checklist** | Asynchronous Webhooks | Listen for `payment.captured` and `payment.failed` events to handle network dropouts. |
| **Production Checklist** | Key Rotation | Swap `rzp_test_` keys for `rzp_live_` keys after Razorpay KYC approval. |
