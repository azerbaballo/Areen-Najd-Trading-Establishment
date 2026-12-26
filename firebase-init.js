// Shared Firebase setup (Firebase JS SDK v10, loaded from Google's CDN — no build step needed)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut,
  sendPasswordResetEmail, createUserWithEmailAndPassword,
  verifyPasswordResetCode, confirmPasswordReset, applyActionCode, checkActionCode
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection,
  query, where, getDocs, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// A second app instance lets the admin create client accounts
// WITHOUT being logged out of their own session.
const secondaryApp = initializeApp(firebaseConfig, "secondary");
const secondaryAuth = getAuth(secondaryApp);

export async function createClientAccount(email, password) {
  const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
  const uid = cred.user.uid;
  await signOut(secondaryAuth);
  return uid;
}

export async function getRole(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  return snap.exists() ? snap.data() : null;
}

// Redirects away if the visitor is not signed in or lacks the required role.
export function requireRole(role, onReady) {
  onAuthStateChanged(auth, async (user) => {
    if (!user) { location.replace("login.html?next=" + encodeURIComponent(location.pathname.split("/").pop())); return; }
    const profile = await getRole(user.uid).catch(() => null);
    if (!profile || (role && !(Array.isArray(role) ? role.includes(profile.role) : profile.role === role))) {
      if (profile?.role === "admin") location.replace("admin.html");
      else if (profile?.role === "operator") location.replace("logbook.html");
      else if (["client","staff"].includes(profile?.role)) location.replace("portal.html");
      else { await signOut(auth); location.replace("login.html?e=noprofile"); }
      return;
    }
    onReady(user, profile);
  });
}

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export {
  onAuthStateChanged, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  verifyPasswordResetCode, confirmPasswordReset, applyActionCode, checkActionCode,
  doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where, getDocs, serverTimestamp
};
