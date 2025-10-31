import { initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDvNpnx5mlii_hAUVeRrw1S0odgKNRLLws',
  authDomain: 'tespro-60d98.firebaseapp.com',
  projectId: 'tespro-60d98',
  storageBucket: 'tespro-60d98.firebasestorage.app',
  messagingSenderId: '601475390895',
  appId: '1:601475390895:web:88531bfe478b431205a35a',
  measurementId: 'G-LLYSZ8LYE4',
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

export default app;
