import { NODE_ENV } from "../app.js";

const errorMiddleware = (err, req, res, next) => {
  err.message ||= "Internal Server Error";
  err.statusCode ||= 500;
  if (err.code === 11000) {
    const message = `Duplicate ${Object.keys(err.keyPattern)} entered`;
    err.message = message;
    err.statusCode = 400;
  }

  if (err.name === "CastError") {
    const message = `Resource not found. Invalid: ${err.path}`;
    err.message = message;
    err.statusCode = 400;
  }

    const response = {
        success: false,
        message: err.message,
    }

    NODE_ENV === "DEVELOPMENT".trim() && (response.error = err);

  res.status(err.statusCode).json(response);
};

const tryCatch = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (error) {
    next(error);
  }
};

export { errorMiddleware, tryCatch };
