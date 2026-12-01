const router = require("express").Router();
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { rateLimit } = require("express-rate-limit");

const User = require("../models/User");
const auth = require("../middleware/auth");
const publicUser = require("../services/publicUser");

const { createAndSendOtp, verifyOtp } = require("../services/otpService");

// Rate limiting
const otpLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many requests. Please try again later.",
  },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many attempts. Please try again later.",
  },
});

function normalizeEmail(email) {
  return String(email || "")
    .trim()
    .toLowerCase();
}

function isValidEmail(email) {
  return /^\S+@\S+\.\S+$/.test(email);
}

function isValidPassword(password) {
  return password.length >= 8 && Buffer.byteLength(password, "utf8") <= 72;
}

function createToken(user) {
  return jwt.sign(
    {
      id: user._id,
      tokenVersion: user.tokenVersion || 0,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
}

function sendError(res, error) {
  console.error("Authentication error:", error.message);

  return res.status(error.status || 500).json({
    message:
      error.status === 429
        ? error.message
        : "Something went wrong. Please try again.",
  });
}

// 1. Start registration
router.post("/register", otpLimiter, async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || "");

    if (!name || !isValidEmail(email)) {
      return res.status(400).json({
        message: "Enter your name and a valid email address.",
      });
    }

    if (!isValidPassword(password)) {
      return res.status(400).json({
        message: "Password must be at least 8 characters and at most 72 bytes.",
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        message: "An account with this email already exists. Please log in.",
      });
    }

    const result = await createAndSendOtp(email, "verification");

    return res.json({
      ...result,
      verificationRequired: true,
      email,
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// 2. Verify email and complete registration
router.post("/verify-email", authLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || "");
    const name = String(req.body.name || "").trim();
    const password = String(req.body.password || "");

    if (!isValidEmail(email)) {
      return res.status(400).json({
        message: "Enter a valid email address.",
      });
    }

    let user = await User.findOne({ email });

    // Existing accounts must also prove password ownership.
    if (user) {
      if (user.emailVerified) {
        return res.status(409).json({
          message: "Email already verified. Please log in.",
        });
      }

      if (!(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({
          message: "Incorrect email or password.",
        });
      }
    } else {
      if (!name || !isValidPassword(password)) {
        return res.status(400).json({
          message: "Valid registration details are required.",
        });
      }
    }

    const result = await verifyOtp(email, "verification", otp);

    if (!result.valid) {
      return res.status(400).json(result);
    }

    if (user) {
      // Preserve existing account and fitness data.
      user.emailVerified = true;
      user.emailVerifiedAt = new Date();
      await user.save();
    } else {
      const hash = await bcrypt.hash(password, 12);

      user = await User.create({
        name,
        email,
        password: hash,
        emailVerified: true,
        emailVerifiedAt: new Date(),
        tokenVersion: 0,
      });
    }

    return res.json({
      token: createToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Account already exists. Please log in.",
      });
    }

    return sendError(res, error);
  }
});

// 3. Login
router.post("/login", authLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || "");

    const user = await User.findOne({ email });

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({
        message: "Incorrect email or password.",
      });
    }

    if (!user.emailVerified) {
      // Existing users verify their email before logging in.
      return res.json({
        verificationRequired: true,
        email,
        message: "Please verify your email to continue.",
      });
    }

    return res.json({
      token: createToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// 4. Resend OTP
router.post("/resend-otp", otpLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const purpose = String(req.body.purpose || "");

    if (!isValidEmail(email) || !["verification", "reset"].includes(purpose)) {
      return res.status(400).json({
        message: "Invalid OTP request.",
      });
    }

    const user = await User.findOne({ email });

    if (purpose === "verification" && user) {
      if (user.emailVerified) {
        return res.status(409).json({
          message: "Email is already verified.",
        });
      }

      const password = String(req.body.password || "");

      if (!(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({
          message: "Incorrect email or password.",
        });
      }
    }

    if (purpose === "reset" && !user) {
      return res.json({
        message: "If the account exists, a code will be sent.",
        expiresIn: 600,
        resendAfter: 60,
      });
    }

    const result = await createAndSendOtp(email, purpose);

    return res.json({
      ...result,
      ...(purpose === "reset"
        ? {
            message: "If the account exists, a code will be sent.",
          }
        : {}),
    });
  } catch (error) {
    if (req.body.purpose === "reset" && error.status === 429) {
      return res.json({
        message: "If the account exists, a code will be sent.",
        expiresIn: 600,
        resendAfter: 60,
      });
    }

    return sendError(res, error);
  }
});

// 5. Forgot password
router.post("/forgot-password", otpLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);

    if (!isValidEmail(email)) {
      return res.status(400).json({
        message: "Enter a valid email address.",
      });
    }

    const user = await User.findOne({ email });

    if (user) {
      try {
        await createAndSendOtp(email, "reset");
      } catch (error) {
        if (error.status !== 429) {
          console.error("Reset email delivery failed:", error.message);
        }
      }
    }

    // Same response whether or not the account exists.
    return res.json({
      message: "If the account exists, a code will be sent.",
      expiresIn: 600,
      resendAfter: 60,
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// 6. Reset password
router.post("/reset-password", authLimiter, async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const otp = String(req.body.otp || "");
    const newPassword = String(req.body.newPassword || "");

    if (!isValidEmail(email)) {
      return res.status(400).json({
        message: "Enter a valid email address.",
      });
    }

    if (!isValidPassword(newPassword)) {
      return res.status(400).json({
        message: "Password must be at least 8 characters and at most 72 bytes.",
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(400).json({
        message: "Invalid or expired verification code.",
      });
    }

    const result = await verifyOtp(email, "reset", otp);

    if (!result.valid) {
      return res.status(400).json(result);
    }

    const hash = await bcrypt.hash(newPassword, 12);

    await User.updateOne(
      { _id: user._id },
      {
        $set: {
          password: hash,
          emailVerified: true,
          emailVerifiedAt: user.emailVerifiedAt || new Date(),
        },
        $inc: {
          tokenVersion: 1,
        },
      },
    );

    return res.json({
      message: "Password reset successfully. Please log in.",
    });
  } catch (error) {
    return sendError(res, error);
  }
});

// 7. Get authenticated user
router.get("/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "Account not found.",
      });
    }

    return res.json({
      user: publicUser(user),
    });
  } catch (error) {
    return sendError(res, error);
  }
});

module.exports = router;
