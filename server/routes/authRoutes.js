import express from "express";
import {
  forgotPassword,
  getAuthProviders,
  googleSignIn,
  linkGoogleAccount,
  login,
  me,
  register,
  resetPassword
} from "../controllers/authController.js";
import { protect } from "../middleware/authMiddleware.js";
import { databaseRequired } from "../middleware/databaseMiddleware.js";

const router = express.Router();
router.get("/providers", getAuthProviders);
router.use(databaseRequired);
router.post("/register", register);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.post("/google", googleSignIn);
router.post("/link/google", protect, linkGoogleAccount);
router.get("/me", protect, me);
export default router;
