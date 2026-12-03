import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, setDoc, collection, addDoc, getDocs, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);
let mode = "login";

$("loginTab").onclick = () => setMode("login");
$("signupTab").onclick = () => setMode("signup");
function setMode(next) {
  mode = next;
  $("loginTab").classList.toggle("active", mode === "login");
  $("signupTab").classList.toggle("active", mode === "signup");
  $("authSubmit").textContent = mode === "login" ? "Login" : "Create account";
  $("authMsg").textContent = "";
}
$("authForm").addEventListener("submit", async e => {
  e.preventDefault();
  $("authSubmit").disabled = true;
  $("authMsg").textContent = "Please wait...";
  try {
    const email = $("email").value.trim();
    const password = $("password").value;
    if (mode === "signup") {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await setDoc(doc(db, "users", cred.user.uid), {
        email, role: "customer", createdAt: serverTimestamp()
      });
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
    $("authMsg").textContent = "";
  } catch (err) {
    $("authMsg").textContent = friendlyError(err.code);
  } finally {
    $("authSubmit").disabled = false;
  }
});
$("logoutBtn").onclick = () => signOut(auth);

onAuthStateChanged(auth, async user => {
  $("authPanel").classList.toggle("hidden", !!user);
  $("appPanel").classList.toggle("hidden", !user);
  $("logoutBtn").classList.toggle("hidden", !user);
  if (user) {
    $("userEmail").textContent = user.email || "BMU GROCERY customer";
    $("accountInfo").textContent = `Login successful: ${user.email}. Account Firebase Authentication se connected hai.`;
    await loadProducts();
  }
});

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
    $("sellerMsg").textContent = "Request submit ho gayi. Admin approval ke baad seller account activate hoga.";
    $("sellerForm").reset();
  } catch (err) {
    $("sellerMsg").textContent = friendlyError(err.code);
  }
});

async function loadProducts() {
  const target = $("products");
  try {
    const q = query(collection(db, "products"), where("active", "==", true));
    const snap = await getDocs(q);
    if (snap.empty) {
      target.innerHTML = '<p class="muted">Abhi products add nahi hue hain. Seller approval ke baad products yahan dikh sakte hain.</p>';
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
    target.textContent = "Products load nahi hue. Firestore setup aur rules check karein.";
  }
}
function friendlyError(code) {
  const messages = {
    "auth/email-already-in-use": "Is email se account pehle se bana hai. Login karein.",
    "auth/invalid-email": "Email address sahi nahi hai.",
    "auth/weak-password": "Password kam se kam 6 characters ka rakhein.",
    "auth/invalid-credential": "Email ya password galat hai.",
    "auth/network-request-failed": "Internet connection check karein."
  };
  return messages[code] || `Error: ${code || "unknown"}. Firebase setup check karein.`;
}