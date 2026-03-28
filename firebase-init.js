// Configuración de Firebase (A reemplazar por el usuario)
const firebaseConfig = {
  apiKey: "TU_API_KEY",
  authDomain: "tu-proyecto.firebaseapp.com",
  projectId: "tu-proyecto",
  storageBucket: "tu-proyecto.appspot.com",
  messagingSenderId: "TUS_NUMEROS",
  appId: "TU_APP_ID"
};

// Flag para saltar llamadas si las credenciales son de prueba
window.useFirebase = firebaseConfig.apiKey !== "TU_API_KEY";

// Inicializar Firebase
if (window.useFirebase && !firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
  window.db = firebase.firestore();
} else {
  window.db = null;
  console.warn("⚠️ Firebase deshabilitado: Usando credenciales de prueba. El sistema opera en modo LocalStorage Fallback.");
}
