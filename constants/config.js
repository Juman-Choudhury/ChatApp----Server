const corsOptions = {
  origin: [
    "http://localhost:5173",
    "http://localhost:1743",
    process.env.CLIENT_URL,
  ],
  credentials: true,
};

const userToken = "user-token";
export { corsOptions, userToken };