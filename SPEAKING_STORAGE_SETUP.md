# Eagles Team Speaking archive

Speaking practice uses question prompts. The API reports `recordingAvailable: false` and returns HTTP 410 for new recording submissions and uploads.

Keep the existing Cloudinary assets and the server-side `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` settings for playback of historical recordings. Keep credentials out of the public directory and Git.

Approved students can access their own recordings and feedback. Administrators can play and review archived submissions. The server issues a five-minute signed playback URL after checking ownership or administrator access.
