import { body, check, param, validationResult } from "express-validator";
import { ErrorHandler } from "../utils/utility.js";

const validationErrorHandler = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();

  const errorMessages = errors
    .array()
    .map((error) => error.msg)
    .join(", ");
  return next(new ErrorHandler(errorMessages, 400));
};

const registerValidator = () => [
  body("name", "Please provide your name").notEmpty(),
  body("username", "Please provide a username").notEmpty(),
  body("password", "Please provide a password").notEmpty(),
  body("bio", "Please provide a bio").notEmpty(),
  check().custom((value, { req }) => {
    if (!req.file) {
      throw new Error("Please provide an avatar");
    }

    return true;
  }),
];

const loginValidator = () => [
  body("username", "Please provide a username").notEmpty(),
  body("password", "Please provide a password").notEmpty(),
];

const newGroupValidator = () => [
  body("name", "Please provide a group name").notEmpty(),
  body("members")
    .notEmpty()
    .withMessage("Please provide members")
    .isArray()
    .withMessage("Members must be an array")
    .isLength({ min: 2, max: 100 })
    .withMessage("Members must contain between 2 and 100 items"),
];

const addMembersValidator = () => [
  body("chatId", "Please provide a chat ID").notEmpty(),
  body("members")
    .notEmpty()
    .withMessage("Please provide members")
    .isArray()
    .withMessage("Members must be an array")
    .isLength({ min: 1 })
    .withMessage("Members must contain at least 1 item"),
];

const removeMemberValidator = () => [
  body("userId", "Please provide a user ID").notEmpty(),
  body("chatId", "Please provide a chat ID").notEmpty(),
];

const leaveGroupValidator = () => [
  param("id", "Please provide a group chat ID").notEmpty(),
];

// const sendAttachmentsValidator = () => [
//     body("chatId", "Please provide a chat ID").notEmpty(),
//     check("files").notEmpty().withMessage("Please upload attachments")
//         .isArray().withMessage("Files must be an array")
//         .isLength({ min: 1, max: 5 }).withMessage("Files must contain between 1 and 5 items"),
// ];
const sendAttachmentsValidator = () => [
  body("chatId").notEmpty().withMessage("Please provide a chat ID"),

  check().custom((value, { req }) => {
    if (!req.files || req.files.length === 0) {
      throw new ErrorHandler("Please upload attachments", 400);
    }


    if( req.files.length > 5){
      throw new ErrorHandler("Files must be less than or equal to 5", 400);
    }

    return true;
  }),
];

const chatIdValidator = () => [
  param("id", "Please provide a chat ID").notEmpty(),
];
const renameGroupValidator = () => [
  param("id", "Please provide a chat ID").notEmpty(),
  body("name", "Please provide a new group name").notEmpty(),
];

const sendFriendRequestValidator = () => [
  body("userId", "Please provide a user ID").notEmpty(),
];
const acceptFriendRequestValidator = () => [
  body("requestId", "Please provide a request ID").notEmpty(),
  body("accept", "Please provide accept value")
    .notEmpty()
    .isBoolean()
    .withMessage("Accept must be a boolean value"),
];

const adminLoginValidator = () => [
  body("secretKey", "Please provide a secret key").notEmpty(),
];
export {
  addMembersValidator,
  chatIdValidator,
  leaveGroupValidator,
  loginValidator,
  newGroupValidator,
  registerValidator,
  removeMemberValidator,
  sendAttachmentsValidator,
  validationErrorHandler,
  renameGroupValidator,
  sendFriendRequestValidator,
  acceptFriendRequestValidator,
  adminLoginValidator,
};
