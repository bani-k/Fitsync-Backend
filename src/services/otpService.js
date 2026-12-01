
const crypto = require("crypto");
const Otp = require("../models/Otp");
const { sendOtpEmail } = require("./emailService");

const OTP_EXPIRY_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_ATTEMPTS = 5;

function generateOtp() {
  return crypto.randomInt(100000, 1000000).toString();
}

function hashOtp(email, purpose, otp) {
  if (!process.env.OTP_SECRET) {
    throw new Error("OTP_SECRET is not configured.");
  }

  return crypto
    .createHmac("sha256", process.env.OTP_SECRET)
    .update(`${email}:${purpose}:${otp}`)
    .digest("hex");
}

async function createAndSendOtp(email, purpose) {
  email = email.trim().toLowerCase();

  const now = new Date();
  const otp = generateOtp();
  const otpHash = hashOtp(email, purpose, otp);

  const expiresAt = new Date(
    now.getTime() + OTP_EXPIRY_MINUTES * 60 * 1000
  );

  const cooldownBefore = new Date(
    now.getTime() - RESEND_COOLDOWN_SECONDS * 1000
  );

  let record;

  try {
    record = await Otp.findOneAndUpdate(
      {
        email,
        purpose,
        lastSentAt: { $lte: cooldownBefore },
      },
      {
        $set: {
          otpHash,
          expiresAt,
          attempts: 0,
          lastSentAt: now,
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
      }
    );
  } catch (error) {
    if (error.code === 11000) {
      const err = new Error(
        "Please wait 60 seconds before requesting another OTP."
      );
      err.status = 429;
      throw err;
    }

    throw error;
  }

  try {
    await sendOtpEmail(email, otp, purpose);
  } catch (error) {
    await Otp.deleteOne({
      _id: record._id,
      otpHash,
    });

    throw error;
  }

  return {
    message: "Verification code sent.",
    expiresIn: OTP_EXPIRY_MINUTES * 60,
    resendAfter: RESEND_COOLDOWN_SECONDS,
  };
}

async function verifyOtp(email, purpose, otp) {
  email = email.trim().toLowerCase();
  otp = String(otp).trim();

  if (!/^\d{6}$/.test(otp)) {
    return {
      valid: false,
      message: "Enter a valid six-digit OTP.",
    };
  }

  const record = await Otp.findOneAndUpdate(
    {
      email,
      purpose,
      expiresAt: { $gt: new Date() },
      attempts: { $lt: MAX_ATTEMPTS },
    },
    {
      $inc: { attempts: 1 },
    },
    {
      new: true,
    }
  );

  if (!record) {
    return {
      valid: false,
      message:
        "OTP expired or maximum attempts reached. Request a new code.",
    };
  }

  const enteredHash = hashOtp(email, purpose, otp);

  const isValid = crypto.timingSafeEqual(
    Buffer.from(enteredHash, "hex"),
    Buffer.from(record.otpHash, "hex")
  );

  if (!isValid) {
    return {
      valid: false,
      message: "Incorrect verification code.",
      attemptsRemaining: Math.max(
        0,
        MAX_ATTEMPTS - record.attempts
      ),
    };
  }

  const consumed = await Otp.deleteOne({
    _id: record._id,
    otpHash: record.otpHash,
    expiresAt: { $gt: new Date() },
  });

  if (consumed.deletedCount !== 1) {
    return {
      valid: false,
      message: "This OTP is no longer valid.",
    };
  }

  return {
    valid: true,
    message: "OTP verified successfully.",
  };
}

module.exports = {
  createAndSendOtp,
  verifyOtp,
};
