
async function sendOtpEmail(email, otp, purpose) {
  const templateId =
    purpose === "verification"
      ? process.env.EMAILJS_VERIFY_TEMPLATE_ID
      : process.env.EMAILJS_RESET_TEMPLATE_ID;

  const response = await fetch(
    "https://api.emailjs.com/api/v1.0/email/send",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        service_id: process.env.EMAILJS_SERVICE_ID,
        template_id: templateId,
        user_id: process.env.EMAILJS_PUBLIC_KEY,
        accessToken: process.env.EMAILJS_PRIVATE_KEY,
        template_params: {
          email: email,
          otp: String(otp),
        },
      }),
    }
  );

  if (!response.ok) {
    const errorText = await response.text();

    console.error("EmailJS status:", response.status);
    console.error("EmailJS details:", errorText);

    throw new Error("Unable to send verification email.");
  }
  return true;
}

module.exports = { sendOtpEmail };
