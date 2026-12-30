import { Router } from "express";
import {
  acceptFriendRequest,
  getMyFriends,
  getMyNotifications,
  getMyProfile,
  login,
  logout,
  newUser,
  searchUsers,
  sendFriendRequest,
} from "../controllers/user.js";
import { singleAvatarUpload } from "../middlewares/multer.js";
import { isAuthorized } from "../middlewares/auth.js";
import {
  acceptFriendRequestValidator,
  loginValidator,
  registerValidator,
  sendFriendRequestValidator,
  validationErrorHandler,
} from "../lib/validator.js";

const userRouter = Router();
userRouter.post(
  "/new",
  singleAvatarUpload,
  registerValidator(),
  validationErrorHandler,
  newUser,
);
userRouter.post("/login", loginValidator(), validationErrorHandler, login);

// protect routes below with auth middleware
userRouter.use(isAuthorized);

userRouter.get("/me", getMyProfile);
userRouter.post("/logout", logout);
userRouter.get("/search", searchUsers);
userRouter.put(
  "/send-request",
  sendFriendRequestValidator(),
  validationErrorHandler,
  sendFriendRequest,
);
userRouter.put(
  "/accept-request",
  acceptFriendRequestValidator(),
  validationErrorHandler,
  acceptFriendRequest,
);
userRouter.get("/notifications", getMyNotifications);
userRouter.get("/friends", getMyFriends);

export { userRouter };
