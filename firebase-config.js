export const firebaseConfig = {
  apiKey: "AIzaSyAGFOb94P4qY_1f6NTN4C9G_gc22iQF_KQ",
  authDomain: "cloud-todo-app-1b9be.firebaseapp.com",
  projectId: "cloud-todo-app-1b9be",
  storageBucket: "cloud-todo-app-1b9be.firebasestorage.app",
  messagingSenderId: "697799450382",
  appId: "1:697799450382:web:e3212fb67cee3affd0415f"
};

export function isFirebaseConfigured() {
  return (
    Boolean(firebaseConfig.apiKey) &&
    firebaseConfig.apiKey !== "YOUR_API_KEY" &&
    Boolean(firebaseConfig.projectId) &&
    firebaseConfig.projectId !== "YOUR_PROJECT_ID"
  );
}
