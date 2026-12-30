import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { v4 as uuid } from "uuid";
import { v2 as cloudinary } from "cloudinary";
import { base64, getSockets } from "../lib/helper.js";

const cookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: "none",
  maxAge: 15 * 24 * 60 * 60 * 1000, // 15 days
};

const connectDB = (uri) => {
  mongoose
    .connect(uri, { dbName: "chatapp" })
    .then(() => {
      console.log("Connected to MongoDB");
    })
    .catch((err) => {
      throw err;
    });
};

const sendToken = (res, user, message, code) => {
  const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);

  return res.status(code).cookie("user-token", token, cookieOptions).json({
    success: true,
    message,
    user,
    token,
  });
};

const emitEvent = (req, event, user, data) => {
  const io = req.app.get("io");
  const userSocket = getSockets(user);
  io.to(userSocket).emit(event, data);
};

const ulpoadToCloudinary = async (file = []) => {
  // Implementation for uploading file to Cloudinary

  const uploadPromises = file.map((file) => {
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload(
        base64(file),
        {
          resource_type: "auto",
          public_id: uuid(),
        },
        (error, result) => {
          if (error) return reject(error);
          resolve(result);
        },
      );
    });
  });

  try {
    const results = await Promise.all(uploadPromises);

    const formattedResults = results.map((result) => ({
      public_id: result.public_id,
      url: result.secure_url,
    }));
    return formattedResults;
  } catch (error) {
    throw new Error("Error uploading files to Cloudinary: " + error.message);
  }
};

const deleteFilesFromCloudinary = async (public_ids) => {
  // Implementation for deleting files from Cloudinary
};

export {
  connectDB,
  sendToken,
  cookieOptions,
  emitEvent,
  ulpoadToCloudinary,
  deleteFilesFromCloudinary,
};
