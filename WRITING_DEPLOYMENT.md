# IELTS Writing — deployment and data handling

- This feature uses the existing Firebase Authentication, Cloud Firestore, and Firebase Admin SDK. It does **not** require Firebase Storage, audio hosting, or a Blaze upgrade merely to save text submissions.
- Each approved student has one document in `writingActive/{uid}` during the 60-minute session. Only the server writes it. Submitted essays are archived in `writingSubmissions/{attemptId}`. Do not expose either collection to clients through Firestore rules.
- An exam starts only when the server confirms `/api/writing/start`, and the 60-minute deadline is stored as `endsAtMs` on the server. Leaving the page never pauses the timer.
- Drafts are sent to the server while the student types. At submission, the latest server-saved draft is available even if the student's browser was closed. Last-second edits that **never reached the server** cannot be recovered after a network interruption.
- The server scans expired sessions approximately every 60 seconds **while the Render service is awake**; an admin inbox visit and a student's next visit also catch up. A sleeping or unavailable Render service cannot run the periodic scanner at the deadline. If the client requires delivery at the exact 60-minute mark with zero active users, deploy an always-on worker/scheduler. Do not describe the in-process scanner as a guaranteed scheduling service.
- Admin Page → IELTS Writing submissions opens `/writing-inbox.html` and reads only admin-guarded `/api/writing/admin/submissions`. Reviewing an essay stores the admin comment. This is an **internal admin inbox**, not email/Telegram delivery.
- The Task 1 image paths were copied from the existing `project.js` catalog. Ensure the 15 `public/part-1/*.png` images are deployed. If a selected illustration is missing, students will see an explicit error.
- Historical Speaking recordings/reviews are not deleted or migrated. The active microphone submission interface has been detached from the Speaking practice page.
- This update assumes v1.5.7 security hardening is already in the working tree before applying the Writing patch.
- Complete an end-to-end test with a disposable student and admin account on a staging site before opening the feature to actual exams.
