import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore"; 

const firebaseConfig = {
  apiKey: "AIzaSyCKODlsF7xeI18XS0QoBVBtQU1m1QnLCTg",
  authDomain: "imtihon-5570b.firebaseapp.com",
  projectId: "imtihon-5570b",
  storageBucket: "imtihon-5570b.firebasestorage.app",
  messagingSenderId: "689545093715",
  appId: "1:689545093715:web:56b9851fe043f3434c1ca6",
  measurementId: "G-8Z2C3WKRN5"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);