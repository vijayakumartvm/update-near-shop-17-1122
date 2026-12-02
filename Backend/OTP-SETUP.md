# NearShop OTP setup (development)

## What this backend update provides
- Registration starts at `POST /api/auth/register`.
- Gmail sends the email OTP.
- A separate mobile OTP is printed only in the backend terminal while `NODE_ENV=development`.
- Verify both codes at `POST /api/auth/verify-registration`.
- Existing login endpoint remains `POST /api/auth/login` and accepts `{ identity, password, role }` where identity is an email or 10-digit mobile number.
- Existing customer accounts are not deleted or forced through OTP again.

## Install
From the Backend folder:
```bash
npm install
```
This installs Nodemailer and synchronizes package-lock.

## Gmail setup
1. Enable 2-Step Verification on the Gmail account.
2. Create a Google App Password.
3. Copy `.env.example` to `.env`.
4. Fill in `MONGO_URI`, `JWT_SECRET`, `EMAIL_USER`, and `EMAIL_APP_PASSWORD`.
5. Never share `.env` or commit it to Git.

Use the 16-character Google App Password, not your regular Gmail password.

## Test registration
Send:
```json
{
  "name": "Test Customer",
  "email": "your-recipient@gmail.com",
  "phone": "9876543210",
  "password": "TestPass123",
  "role": "customer"
}
```
to `POST http://localhost:5000/api/auth/register`.

Read the email OTP from the inbox. Read the mobile test OTP from the backend terminal (the terminal running `npm run dev`). This mobile code is not sent as an SMS.

Then send:
```json
{
  "email": "your-recipient@gmail.com",
  "emailOtp": "123456",
  "phoneOtp": "654321"
}
```
to `POST http://localhost:5000/api/auth/verify-registration`.

A successful response includes the login token and user object.

## Frontend integration still required
The uploaded archive contains the backend only. The customer registration page must be updated to:
1. Call `/api/auth/register` with name, email, phone, password, role.
2. Show two OTP inputs after the request succeeds.
3. Call `/api/auth/verify-registration` with email, emailOtp, phoneOtp.
4. On success, store the returned token/user using the same localStorage keys currently used by Customer Login and navigate to the intended page.

Login should send `identity` instead of only `email` to support either email or mobile.

## Production warning
Do not deploy with terminal mobile OTP. It is only for free local testing. Real Indian SMS delivery needs an SMS provider (such as MSG91), approved DLT/template setup where applicable, and paid SMS credits. Set `NODE_ENV=production` before deployment; terminal mobile OTP is disabled in production.
