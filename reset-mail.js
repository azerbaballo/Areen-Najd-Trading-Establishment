// Sends the password reset email with a button through our mailer
// (Google Apps Script project "Areen Najd Mailer").
// If the mailer is unavailable, Firebase sends its own plain email instead.
import { auth, sendPasswordResetEmail } from "./firebase-init.js";

const MAILER_URL = "https://script.google.com/macros/s/AKfycbzRFqC7cP7OpxUinX3WvfzigHwx1nDLX0P22qERAP2YT9EhgTFv2tSKgXGwbD6uzOdL/exec";

export async function sendPasswordReset(email) {
  let result = null;
  try {
    const r = await fetch(MAILER_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "reset", email })
    });
    result = await r.json();
  } catch (err) { console.warn("Reset mailer unavailable, using Firebase email"); }
  if (result?.ok) return;
  if (result?.error === "limit") throw Object.assign(new Error("Too many requests. Please try again later."), { code: "auth/too-many-requests" });
  await sendPasswordResetEmail(auth, email, { url: location.origin + "/login.html" });
}
