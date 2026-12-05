import { useState } from "react";
import axios from "axios";

// 1. Mock Product Data
const products = [
  { id: 1, name: "Wireless Noise-Cancelling Headphones", price: 2500 },
  { id: 2, name: "Minimalist Smart Watch", price: 3999 },
  { id: 3, name: "RGB Mechanical Keyboard", price: 4500 },
  { id: 4, name: "Ergonomic Gaming Mouse", price: 1200 },
  { id: 5, name: "Portable Bluetooth Speaker", price: 1800 },
  { id: 6, name: "Adjustable Aluminum Laptop Stand", price: 850 },
  { id: 7, name: "1080p HD Webcam with Mic", price: 2200 },
  { id: 8, name: "7-in-1 USB-C Hub Adapter", price: 1500 },
  { id: 9, name: "Extended Leather Desk Mat", price: 600 },
  { id: 10, name: "Dual Monitor Spring Arm", price: 3200 },
];

const loadScript = (src) => {
  return new Promise((resolve) => {
    const script = document.createElement("script");
    script.src = src;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

function App() {
  const [loadingId, setLoadingId] = useState(null);

  const displayRazorpay = async (amount, productName, productId) => {
    setLoadingId(productId);

    const res = await loadScript(
      "https://checkout.razorpay.com/v1/checkout.js",
    );
    if (!res) {
      alert("Razorpay SDK failed to load. Are you online?");
      setLoadingId(null);
      return;
    }

    try {
      // Create order with the dynamic product amount
      const { data } = await axios.post(
        "http://localhost:5000/api/payments/create-order",
        {
          amount: amount,
        },
      );

      if (!data.success) {
        alert("Server error. Please try again.");
        setLoadingId(null);
        return;
      }

      const options = {
        key: import.meta.env.VITE_RAZORPAY_KEY_ID,
        amount: data.order.amount,
        currency: data.order.currency,
        name: "MERN Tech Store",
        description: `Purchase of ${productName}`,
        order_id: data.order.id,
        handler: async function (response) {
          const verifyData = {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          };

          try {
            const verifyRes = await axios.post(
              "http://localhost:5000/api/payments/verify-payment",
              verifyData,
            );
            if (verifyRes.data.success) {
              alert(`Payment of ₹${amount} Successful for ${productName}!`);
            }
          } catch (error) {
            alert("Payment Verification Failed!");
            console.error(error);
          }
        },
        prefill: {
          name: "Test User",
          email: "test@example.com",
          contact: "9999999999",
        },
        theme: {
          color: "#2563eb", // Modern blue theme
        },
      };

      const paymentObject = new window.Razorpay(options);
      paymentObject.open();
    } catch (error) {
      console.error("Payment initiation failed:", error);
    }

    setLoadingId(null);
  };

  return (
    <div
      style={{
        fontFamily: "system-ui, sans-serif",
        padding: "40px",
        maxWidth: "1200px",
        margin: "0 auto",
      }}
    >
      <header style={{ textAlign: "center", marginBottom: "40px" }}>
        <h1
          style={{ color: "#1e293b", fontSize: "2.5rem", marginBottom: "10px" }}
        >
          MERN Tech Store
        </h1>
        <p style={{ color: "#64748b", fontSize: "1.1rem" }}>
          Secure Checkout Powered by Razorpay
        </p>
      </header>

      {/* Modern CSS Grid for Products */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: "24px",
        }}
      >
        {products.map((product) => (
          <div
            key={product.id}
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: "12px",
              padding: "24px",
              backgroundColor: "#ffffff",
              boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
            }}
          >
            <div>
              <div
                style={{
                  height: "150px",
                  backgroundColor: "#f1f5f9",
                  borderRadius: "8px",
                  marginBottom: "16px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#94a3b8",
                  fontSize: "2rem",
                }}
              >
                🛍️
              </div>
              <h2
                style={{
                  fontSize: "1.25rem",
                  color: "#0f172a",
                  marginBottom: "8px",
                }}
              >
                {product.name}
              </h2>
              <p
                style={{
                  fontSize: "1.5rem",
                  fontWeight: "bold",
                  color: "#2563eb",
                  margin: "16px 0",
                }}
              >
                ₹{product.price}
              </p>
            </div>

            <button
              onClick={() =>
                displayRazorpay(product.price, product.name, product.id)
              }
              disabled={loadingId === product.id}
              style={{
                width: "100%",
                padding: "12px",
                fontSize: "1rem",
                fontWeight: "600",
                backgroundColor:
                  loadingId === product.id ? "#93c5fd" : "#2563eb",
                color: "white",
                border: "none",
                borderRadius: "6px",
                cursor: loadingId === product.id ? "not-allowed" : "pointer",
                transition: "background-color 0.2s",
              }}
            >
              {loadingId === product.id
                ? "Processing..."
                : `Buy Now - ₹${product.price}`}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
