import { Router } from "express";
import { isAuthorized } from "../middlewares/auth.js";
import {
  newGroupChat,
  getMyChats,
  getMyGroups,
  addMembers,
  removeMember,
  leaveGroup,
  sendAttachments,
  getChatDetails,
  renameGroup,
  deleteChat,
  getMessages,
} from "../controllers/chat.js";
import { attachmentMulter } from "../middlewares/multer.js";
import {
  addMembersValidator,
  chatIdValidator,
  leaveGroupValidator,
  newGroupValidator,
  removeMemberValidator,
  renameGroupValidator,
  sendAttachmentsValidator,
  validationErrorHandler,
} from "../lib/validator.js";

const chatRouter = Router();

// protect routes below with auth middleware
chatRouter.use(isAuthorized);
chatRouter.post(
  "/new",
  newGroupValidator(),
  validationErrorHandler,
  newGroupChat,
);
chatRouter.get("/my", getMyChats);
chatRouter.get("/my/groups", getMyGroups);
chatRouter.put(
  "/addmembers",
  addMembersValidator(),
  validationErrorHandler,
  addMembers,
);
chatRouter.delete(
  "/removemember",
  removeMemberValidator(),
  validationErrorHandler,
  removeMember,
);
chatRouter.delete(
  "/leavegroup/:id",
  leaveGroupValidator(),
  validationErrorHandler,
  leaveGroup,
);

// Route for sending attachments
chatRouter.post(
  "/message",
  attachmentMulter,
  sendAttachmentsValidator(),
  validationErrorHandler,
  sendAttachments,
);

chatRouter.get(
  "/message/:id",
  chatIdValidator(),
  validationErrorHandler,
  getMessages,
);

chatRouter
  .route("/:id")
  .get(chatIdValidator(), validationErrorHandler, getChatDetails)
  .put(renameGroupValidator(), validationErrorHandler, renameGroup)
  .delete(chatIdValidator(), validationErrorHandler, deleteChat);
export { chatRouter };
