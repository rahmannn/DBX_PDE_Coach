import { initializeApp, getApps } from "firebase/app";
import { getAuth, signInAnonymously } from "firebase/auth";
import { getFirestore, doc, setDoc, getDoc } from "firebase/firestore";
const cfg = { apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY, authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN, projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID, appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID };
const on = !!cfg.apiKey;
async function ctx() {
  const app = getApps()[0] || initializeApp(cfg);
  const auth = getAuth(app);
  if (!auth.currentUser) await signInAnonymously(auth);
  return { db: getFirestore(app), uid: auth.currentUser.uid };
}
export async function load() { if (!on) return null; const { db, uid } = await ctx(); const s = await getDoc(doc(db, "progress", uid)); return s.exists() ? s.data() : null; }
export async function save(d) { if (!on) return; const { db, uid } = await ctx(); await setDoc(doc(db, "progress", uid), d); }
