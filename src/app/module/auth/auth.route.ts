import { Router } from "express";
import { Role } from "../../../generated/prisma/enums";
import { auth } from "../../middleware/checkAuth";
import { AuthController } from "./auth.controller";
import { validateRequest } from "../../middleware/validateRequest";
import { userValidation } from "./auth.validation";

const router = Router();

router.post(
  "/register",
  validateRequest(userValidation.RegistrationZodSchema),
  AuthController.registerUser,
);
router.post(
  "/login",
  validateRequest(userValidation.LoginZodSchema),
  AuthController.loginUser,
);
router.get(
  "/me",
  auth(Role.OWNER, Role.ADMIN, Role.MANAGER, Role.MEMBER),
  AuthController.getMe,
);
router.post("/refresh-token", AuthController.refreshToken);
router.post(
  "/google",
  validateRequest(userValidation.GoogleLoginZodSchema),
  AuthController.googleLogin,
);
router.post(
  "/forgot-password",
  validateRequest(userValidation.ForgotPasswordZodSchema),
  AuthController.forgotPassword,
);
router.post(
  "/reset-password",
  validateRequest(userValidation.ResetPasswordZodSchema),
  AuthController.resetPassword,
);

router.post("/logout", AuthController.logout);

export const AuthRoutes = router;
