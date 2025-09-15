// Import the necessary functions from Firebase SDK
import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBpqtu0BHs5MKlDX0B34Fj5L6DSZb_2X8g",
  authDomain: "blind-stick-9876c.firebaseapp.com",
  databaseURL: "https://blind-stick-9876c-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "blind-stick-9876c",
  storageBucket: "blind-stick-9876c.firebasestorage.app",
  messagingSenderId: "1002927668010",
  appId: "1:1002927668010:web:607772f585552f1ece7c53"
};

// Initialize Firebase app
const app = initializeApp(firebaseConfig);

// Export Firestore instance
export const db = getFirestore(app);
