
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  getFirestore,
  doc,
  setDoc,
  collection,
  addDoc,
  getDocs,
  getDoc,
  updateDoc,
  query,
  where,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const $ = id => document.getElementById(id);

let mode = "login";

// Login and Signup
$("loginTab").onclick = () => setMode("login");
$("signupTab").onclick = () => setMode("signup");

function setMode(next) {
  mode = next;
  $("loginTab").classList.toggle("active", mode === "login");
  $("signupTab").classList.toggle("active", mode === "signup");
  $("authSubmit").textContent =
    mode === "login" ? "Login" : "Create account";
  $("authMsg").textContent = "";
}

// Authentication
$("authForm").addEventListener("submit", async e => {
  e.preventDefault();

  $("authSubmit").disabled = true;
  $("authMsg").textContent = "Please wait...";

  try {
    const email = $("email").value.trim();
    const password = $("password").value;

    if (mode === "signup") {
      const cred = await createUserWithEmailAndPassword(
        auth, email, password
      );

      await setDoc(doc(db, "users", cred.user.uid), {
        email,
        role: "customer",
        createdAt: serverTimestamp()
      });
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }

    $("authMsg").textContent = "";

  } catch (err) {
    $("authMsg").textContent = friendlyError(err.code);
    console.error("Authentication error:", err);

  } finally {
    $("authSubmit").disabled = false;
  }
});

// Logout
$("logoutBtn").onclick = () => signOut(auth);

// Login state and Admin check
onAuthStateChanged(auth, async user => {
  $("authPanel").classList.toggle("hidden", !!user);
  $("appPanel").classList.toggle("hidden", !user);
  $("logoutBtn").classList.toggle("hidden", !user);

  if (!user) {
    $("adminPanel").classList.add("hidden");
    return;
  }

  $("userEmail").textContent = user.email || "BMU GROCERY customer";
  $("accountInfo").textContent = "Login successful: " + user.email;

  try {
    const userSnap = await getDoc(doc(db, "users", user.uid));

    const role = userSnap.exists()
      ? userSnap.data().role
      : "missing";

    console.log("BMU USER ROLE:", role, user.uid);

    $("accountInfo").textContent =
      "Login successful: " + user.email + " | Role: " + (role || "missing");

    const isAdmin = String(role || "").trim().toLowerCase() === "admin";

    $("adminPanel").classList.toggle("hidden", !isAdmin);

    if (isAdmin) {
      await loadSellerApplications();
    }

  } catch (err) {
    $("adminPanel").classList.add("hidden");

    $("accountInfo").textContent =
      "Admin Error: " + (err.code || err.message);

    console.error("Admin role check failed:", err);
  }

  await loadProducts();
});

// Admin: Seller applications
async function loadSellerApplications() {
  const target = $("sellerApplications");
  target.replaceChildren();

  try {
    const snap = await getDocs(collection(db, "sellerApplications"));

    let pending = 0;
    let approved = 0;

    if (snap.empty) {
      target.textContent = "Abhi koi seller request nahi aayi hai.";
    }

    snap.forEach(item => {
      const data = item.data();

      if (data.status === "approved") approved++;
      if (data.status === "pending") pending++;

      const card = document.createElement("div");
      card.className = "product sellerRequest";

      const info = document.createElement("div");

      const name = document.createElement("b");
      name.textContent = data.shopName || "Seller shop";

      const detail = document.createElement("small");
      detail.textContent =
        `${data.email || ""} • ${data.phone || ""} • ${data.area || ""} • ${data.status || "pending"}`;

      info.append(name, detail);
      card.append(info);

      if (data.status === "pending") {
        const btn = document.createElement("button");
        btn.className = "primary approveBtn";
        btn.textContent = "Approve";

        btn.onclick = async () => {
          btn.disabled = true;

          try {
            await updateDoc(
              doc(db, "sellerApplications", item.id),
              { status: "approved" }
            );

            await setDoc(
              doc(db, "users", data.uid),
              { role: "seller" },
              { merge: true }
            );

            $("adminMsg").textContent =
              `${data.shopName || "Seller"} approve ho gaya.`;

            await loadSellerApplications();

          } catch (err) {
            btn.disabled = false;
            $("adminMsg").textContent =
              "Approve error: " + (err.code || err.message);
          }
        };

        card.append(btn);
      }

      target.append(card);
    });

    $("pendingCount").textContent = pending;
    $("approvedCount").textContent = approved;

  } catch (err) {
    target.textContent =
      "Seller requests error: " + (err.code || err.message);

    console.error("Seller applications error:", err);
  }
}

// Seller registration
$("sellerForm").addEventListener("submit", async e => {
  e.preventDefault();

  const user = auth.currentUser;
  if (!user) return;

  try {
    await addDoc(collection(db, "sellerApplications"), {
      uid: user.uid,
      email: user.email || "",
      shopName: $("shopName").value.trim(),
      phone: $("shopPhone").value.trim(),
      area: $("shopArea").value.trim(),
      status: "pending",
      createdAt: serverTimestamp()
    });

    $("sellerMsg").textContent =
      "Request submit ho gayi. Admin approval ke baad seller account activate hoga.";

    $("sellerForm").reset();

  } catch (err) {
    $("sellerMsg").textContent = friendlyError(err.code);
    console.error("Seller registration error:", err);
  }
});

// Products
async function loadProducts() {
  const target = $("products");

  try {
    const q = query(
      collection(db, "products"),
      where("active", "==", true)
    );

    const snap = await getDocs(q);

    if (snap.empty) {
      target.innerHTML =
        '<p class="muted">Abhi products add nahi hue hain.</p>';
      return;
    }

    target.replaceChildren();

    snap.forEach(item => {
      const p = item.data();

      const row = document.createElement("div");
      row.className = "product";

      const info = document.createElement("div");

      const name = document.createElement("b");
      name.textContent = p.name || "Grocery item";

      const small = document.createElement("small");
      small.textContent = p.category || "Grocery";

      info.append(name, small);

      const price = document.createElement("span");
      price.className = "price";
      price.textContent = p.price == null ? "" : `₹${p.price}`;

      row.append(info, price);
      target.append(row);
    });

  } catch (err) {
    target.textContent =
      "Products error: " + (err.code || err.message);

    console.error("Products error:", err);
  }
}

// Error messages
function friendlyError(code) {
  const messages = {
    "auth/email-already-in-use":
      "Is email se account pehle se bana hai. Login karein.",

    "auth/invalid-email":
      "Email address sahi nahi hai.",

    "auth/weak-password":
      "Password kam se kam 6 characters ka rakhein.",

    "auth/invalid-credential":
      "Email ya password galat hai.",

    "auth/network-request-failed":
      "Internet connection check karein.",

    "permission-denied":
      "Firebase Rules permission nahi de rahe."
  };

  return messages[code] ||
    `Error: ${code || "unknown"}. Firebase setup check karein.`;
}
