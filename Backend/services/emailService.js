import nodemailer from "nodemailer";

let transporter;

const getTransporter = () => {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_APP_PASSWORD) {
        throw new Error("EMAIL_USER and EMAIL_APP_PASSWORD must be configured in backend/.env");
    }
    if (!transporter) {
        transporter = nodemailer.createTransport({
            service: "gmail",
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_APP_PASSWORD.replace(/\s/g, ""),
            },
        });
    }
    return transporter;
};

export const sendEmailOtp = async(email, otp) => {
    await getTransporter().sendMail({
        from: `"NearShop" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "Your NearShop verification code",
        text: `Your NearShop email verification code is ${otp}. It expires in 10 minutes. Do not share this code with anyone.`,
        html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;color:#153e35"><h2>Verify your NearShop email</h2><p>Use this one-time password to complete your registration:</p><div style="font-size:30px;font-weight:700;letter-spacing:8px;padding:16px;background:#edf4e8;border-radius:10px;text-align:center">${otp}</div><p>This code expires in 10 minutes. Never share it with anyone.</p></div>`,
    });
};