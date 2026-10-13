import nodemailer from "nodemailer";

export interface SendMailOptions {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.EMAIL_PASSWORD?.replace(/\s+/g, ""),
  },
});

export async function sendMail(
  options: SendMailOptions
): Promise<{ success: boolean; id?: string }> {
  try {
    const fromAddress = process.env.GMAIL_USER
      ? `"AI HR Management" <${process.env.GMAIL_USER}>`
      : '"AI HR Management" <noreply@aihr.com>';

    const info = await transporter.sendMail({
      from: fromAddress,
      to: options.to,
      subject: options.subject,
      text: options.text,
      html: options.html || options.text.replace(/\n/g, "<br/>"),
    });

    console.log(`✅ Email sent to ${options.to} (Message ID: ${info.messageId})`);
    return { success: true, id: info.messageId };
  } catch (error) {
    console.error(`❌ Failed to send email to ${options.to}:`, error);
    // Don't swallow email failure so callers can handle or log accurately
    throw error;
  }
}
