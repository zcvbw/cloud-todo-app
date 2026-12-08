# 雲端同步待辦清單（Cloud Todo App）

這是一個免建置工具、可直接部署到雲端空間的響應式待辦清單網頁 App，支援 **Google 帳號 / Email 登入** 與 **電腦、手機即時雲端同步**。

## 功能特色

- ✅ **即時勾選與更新**：使用 Firebase Firestore `onSnapshot`，在手機勾選後，電腦畫面會立刻同步更新。
- 🔐 **帳號安全隔離**：支援 Google 登入與 Email/密碼註冊登入，搭配 `firestore.rules` 確保只有您本人能讀寫自己的資料。
- 📱 **手機 / 電腦自適應 + PWA**：手機瀏覽器開啟後可「加入主畫面」，操作體驗接近原生 App。
- 🏷️ **分類、截止日、搜尋與深色模式**：支援工作/生活/購物/重要分類、逾期提醒、關鍵字搜尋與深淺色主題切換。
- ⚡ **離線暫存**：支援 Firestore 本機快取，短暫斷線時仍可操作，恢復連線後自動同步。

---

## 步驟一：建立免費 Firebase 雲端資料庫（約 3 分鐘）

1. 前往 [Firebase Console](https://console.firebase.google.com/) 並登入 Google 帳號，點選「**新增專案**」。
2. 在專案首頁點選網頁圖示 `</>` 新增一個「**網頁應用程式（Web）**」，註冊後會看到一組 `firebaseConfig`。
3. 打開本資料夾的 [`firebase-config.js`](firebase-config.js)，把裡面的 `YOUR_API_KEY` 等範例值替換成您的 `firebaseConfig`。
4. 在 Firebase 左側選單開啟 **Authentication（驗證）** → **Sign-in method**：
   - 啟用 **Google**
   - 啟用 **電子郵件/密碼（Email/Password）**
5. 在 Firebase 左側選單開啟 **Firestore Database** → **建立資料庫**（選擇離您最近的區域，例如 `asia-east1` 台灣）。
6. 切換到 Firestore 的 **規則（Rules）** 分頁，將本專案的 [`firestore.rules`](firestore.rules) 內容貼上並發布。

---

## 步驟二：放到雲端空間（電腦與手機都能開）

本專案為純靜態檔案（HTML + CSS + JS），可免費部署到以下任一雲端空間：

- **Firebase Hosting**：
  ```bash
  npm install -g firebase-tools
  firebase login
  firebase init hosting   # Public directory 填 . ，不要覆蓋 index.html
  firebase deploy
  ```
- **Netlify / Cloudflare Pages / Vercel**：直接將整個 `cloud-todo-app` 資料夾拖曳上傳或連結 GitHub Repo 即可。
- **GitHub Pages**：推送到 GitHub Repository 後，在 Settings → Pages 啟用即可。

> **提醒**：若部署到自訂網域（例如 `xxx.netlify.app` 或 `xxx.github.io`），記得再到 Firebase Console → **Authentication** → **Settings** → **已授權網域（Authorized domains）** 把該網域加進去，Google 登入才能正常運作。

---

## 本機測試方式

在專案目錄執行任一靜態伺服器即可預覽：

```bash
python -m http.server 8080
```

然後用瀏覽器開啟 `http://localhost:8080`。
