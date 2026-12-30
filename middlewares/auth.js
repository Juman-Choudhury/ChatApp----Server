import { ErrorHandler } from "../utils/utility.js";
import jwt from "jsonwebtoken";
import { tryCatch } from "./error.js";
import { userToken } from "../constants/config.js";
import { User } from "../models/user.js";
const isAuthorized = tryCatch((req, res, next) => {
  const token = req.cookies[userToken];

  if (!token)
    return next(new ErrorHandler("Please login to access this resource", 401));

  const decodedData = jwt.verify(token, process.env.JWT_SECRET);

  req.userID = decodedData.id;

  next();
});

const isAdmin = tryCatch((req, res, next) => {
  const token = req.cookies["adminToken"];

  if (!token)
    return next(new ErrorHandler("Only admin can access this resource", 401));

  const adminID = jwt.verify(token, process.env.JWT_SECRET);

  const isMatch = adminID === (process.env.ADMIN_SECRET_KEY || "admin123");

  if (!isMatch) {
    return next(new ErrorHandler("Only admin can access this resource", 401));
  }
  next();
});

const socketAuthanticator = async (err, socket, next) => {
  try {
    if (err) return next(err);

    const authToken = socket.request.cookies[userToken];
    if (!authToken)
      return next(
        new ErrorHandler("Please login to access this resource", 401),
      );

    const decodedData = jwt.verify(authToken, process.env.JWT_SECRET);
    const user = await User.findById(decodedData.id);
    if (!user) return next(new ErrorHandler("Please login to access this resource", 401));
    socket.user = user;
    return next();
  } catch (error) {
    return next(new ErrorHandler("Please login to access this resource", 401));
  }
};
export { isAuthorized, isAdmin, socketAuthanticator };
