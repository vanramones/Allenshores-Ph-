const nodemailer = require('nodemailer');

// Logo served from Cloudinary as PNG — email clients (Gmail) block data: URIs and SVGs.
const getLogoUrl = () => {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME || 'eqqlpllu';
  return `https://res.cloudinary.com/${cloud}/image/upload/w_160/allenshores-logo.png`;
};

const sendEmail = async ({ to, subject, text, html, attachments }) => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    throw new Error('Email credentials not configured');
  }

  // Remove spaces from app password (Google displays with spaces)
  const pass = process.env.EMAIL_PASS.replace(/\s+/g, '');

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass
    }
  });

  const info = await transporter.sendMail({
    from: `AllenShores PH <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html,
    attachments
  });

  return info;
};

module.exports = { sendEmail, getLogoUrl };
