# Firebase setup (Eagles Team)

1. Keep the existing Firestore deny-all rules in `firestore.rules`. The Express server uses Firebase Admin SDK and does not rely on client rules.
2. In Render environment variables, set `FIREBASE_SERVICE_ACCOUNT_JSON` to the **entire** service-account JSON generated in Firebase Console > Project settings > Service accounts. Never commit it or paste it into chat. Restrict Render dashboard access. Alternatively configure Application Default Credentials.
3. Set `ALLOWED_ORIGINS` to your actual HTTPS website origin (for example `https://eagles-team.onrender.com`).
4. Run `npm install` and `npm start` locally with valid server environment variables (`BOT_TOKEN`, `CHAT_IDS`, and Firebase credentials).
5. Students register at `/account.html` with their first name, last name, study group and password. New students get an internal Firebase password identity. Their public profile has no mailbox. A full namesake in the same group adds a middle name to the first-name field. After a name edit or group transfer, use the current details to sign in.
6. Staff keep their individual Firebase UIDs and sign in at `/email-login.html`. The same page remains available to legacy email users. Existing administrators can edit their own names in **My administrator profile**.
7. For an additional administrator, prepare a separate enabled Firebase Authentication account with a verified staff email. In a trusted terminal with Admin SDK credentials, check the intended person's UID and email, then run `node server/add-admin.js UID EMAIL "First name" "Last name"`. This creates that UID's staff profile. The command refuses a UID already assigned to a student. The two current administrators do not need this step.

The existing `/Eagles-register.html` is still the public Telegram admission form. `/account.html` is for registered students.

Sessions use the existing Firebase ID/refresh-token flow. The student sign-in endpoint retrieves the current Auth identity and checks the password with Firebase. If the Firebase web key changes, keep the client key and the server's FIREBASE_WEB_API_KEY setting in sync.

Students who forget their password and have no mailbox need staff-assisted recovery. There is no self-service email reset for these accounts.
