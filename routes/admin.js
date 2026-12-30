import { Router } from "express";
import {
  adminLogin,
  adminLogout,
  allChats,
  allMessages,
  allUsers,
  getAdminData,
  getDashboardStats,
} from "../controllers/admin.js";
import {
  adminLoginValidator,
  validationErrorHandler,
} from "../lib/validator.js";
import { isAdmin } from "../middlewares/auth.js";

const adminRouter = Router();

adminRouter.post(
  "/verify",
  adminLoginValidator(),
  validationErrorHandler,
  adminLogin,
);

adminRouter.put("/logout", adminLogout);

adminRouter.use(isAdmin);

//only admin can access this routes
adminRouter.get("/", getAdminData);
adminRouter.get("/users", allUsers);

adminRouter.get("/chats", allChats);

adminRouter.get("/messages", allMessages);

adminRouter.get("/stats", getDashboardStats);

export { adminRouter };
