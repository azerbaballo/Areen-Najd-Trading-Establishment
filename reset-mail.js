// Sends the password reset email with a button through our mailer
// (Google Apps Script project "Areen Najd Mailer").
// It never uses Firebase's own email: that one shows a long link and cancels
// the button in any email the client already has.
const MAILER_URL = "https://script.google.com/macros/s/AKfycbzRFqC7cP7OpxUinX3WvfzigHwx1nDLX0P22qERAP2YT9EhgTFv2tSKgXGwbD6uzOdL/exec";

const fail = (code, text) => Object.assign(new Error(text), { code });

export async function sendPasswordReset(email) {
  let result = null;
  try {
    const r = await fetch(MAILER_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "reset", email })
    });
    result = await r.json();
  } catch (err) { console.warn("Reset mailer unavailable", err); }
  if (result?.ok) return;
  if (result?.error === "limit") throw fail("auth/too-many-requests", "Too many requests. Please try again later.");
  if (result?.error === "email") throw fail("auth/invalid-email", "Please enter a valid email address.");
  throw fail("mailer/unavailable", "The reset email could not be sent. Please try again in a few minutes, or contact Areen Najd.");
}
