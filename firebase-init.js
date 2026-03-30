// firebase-init.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, collection, addDoc, getDocs, query, where, onSnapshot, doc, updateDoc, deleteDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyAIZRL_ntpTg6TdU3fR8LLomeHlPMYVjso",
  authDomain: "gestion-de-turnos-padel.firebaseapp.com",
  projectId: "gestion-de-turnos-padel",
  storageBucket: "gestion-de-turnos-padel.firebasestorage.app",
  messagingSenderId: "1013505935877",
  appId: "1:1013505935877:web:c15c5efee7a74372136a6c"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Exportar funciones útiles
export { 
  db, 
  collection, 
  addDoc, 
  getDocs, 
  query, 
  where, 
  onSnapshot, 
  doc, 
  updateDoc, 
  deleteDoc 
};
