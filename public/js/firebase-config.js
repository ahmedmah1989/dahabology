// Public client identifiers (not secrets). Access is controlled by Firestore rules (users/{uid}/gold/items and gold/inv_* only).
// The key must NOT get a website (referrer) restriction: deploy/contact/Code.gs calls accounts:lookup from Apps Script
// with no referrer. Limit it by API instead (Identity Toolkit, Token Service, Cloud Firestore) in Google Cloud > Credentials.
export const FIREBASE = {
  apiKey: "AIzaSyANdpYtAjbVRnlXSnwGOUrJi_sXG_uSltI",
  projectId: "dahabology-59961",
  authDomain: "dahabology-59961.firebaseapp.com"
};
