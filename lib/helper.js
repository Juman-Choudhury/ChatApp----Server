import { userSocketIDs } from "../app.js";

const getOtherMember = (members, userId) =>
  members.find((member) => member._id.toString() !== userId.toString());

const getSockets = (users = []) =>
  users.map((user) => userSocketIDs.get(user.toString()));

const base64 = (file) =>
  `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
export { getOtherMember, getSockets, base64 };
