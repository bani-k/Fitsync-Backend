const jwt = require("jsonwebtoken");
const User = require("../models/User");

module.exports = async function auth(req, res, next) {
  const header = req.headers.authorization || "";

  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({
      message: "Authentication required",
    });
  }

  let decoded;

  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({
      message: "Invalid or expired token",
    });
  }

  try {
    const user = await User.findById(decoded.id).select(
      "emailVerified tokenVersion",
    );

    if (!user) {
      return res.status(401).json({
        message: "Account not found",
      });
    }

    if (
      !user.emailVerified ||
      (decoded.tokenVersion || 0) !== (user.tokenVersion || 0)
    ) {
      return res.status(401).json({
        message: "Invalid or expired token",
      });
    }

    req.user = decoded;

    next();
  } catch (error) {
    console.error("Authentication middleware:", error.message);

    return res.status(500).json({
      message: "Authentication temporarily unavailable.",
    });
  }
};
