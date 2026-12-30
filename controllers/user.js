import { compare } from "bcryptjs";
import { User } from "../models/user.js";
import { Chat } from "../models/chat.js";
import {
  cookieOptions,
  emitEvent,
  sendToken,
  ulpoadToCloudinary,
} from "../utils/features.js";
import { tryCatch } from "../middlewares/error.js";
import { ErrorHandler } from "../utils/utility.js";
import { Request } from "../models/request.js";
import { NEW_REQUEST, REFETCH_CHAT } from "../constants/events.js";
import { getOtherMember } from "../lib/helper.js";

const login = tryCatch(async (req, res, next) => {
  const { username, password } = req.body;

  const user = await User.findOne({ username }).select("+password");

  if (!user) return next(new ErrorHandler("Invalid username or password", 401));

  const isMatch = await compare(password, user.password);

  if (!isMatch)
    return next(new ErrorHandler("Invalid username or password", 401));

  sendToken(res, user, `Welcome back, ${user.name}`, 200);
});

// Create a new user and save it to the database and save in cookies
const newUser = tryCatch(async (req, res) => {
  const { name, username, password, bio } = req.body;

  const result = await ulpoadToCloudinary([req.file]);

  const avt = {
    public_id: result[0].public_id,
    url: result[0].url,
  };

  const user = await User.create({
    name,
    username,
    password,
    bio,
    avatar: avt,
  });

  sendToken(res, user, "User created successfully", 201);
});

const getMyProfile = tryCatch(async (req, res, next) => {
  const user = await User.findById(req.userID);
  if (!user) return next(new ErrorHandler("User not found", 404));
  res.status(200).json({
    success: true,
    data: req.userID,
    user,
  });
});

const logout = tryCatch(async (req, res) => {
  res
    .status(200)
    .cookie("user-token", "", {
      ...cookieOptions,
      maxAge: 0,
    })
    .json({
      success: true,
      message: "Logged out successfully",
    });
});

const searchUsers = tryCatch(async (req, res) => {
  const { name = "" } = req.query;
  // Find all chats where the user is a member and the chat is not a group chat
  const myChat = await Chat.find({ groupChat: false, members: req.userID });

  // All users from my chats means friends and me. So we need to exclude them from the search results.
  const allUsersFromMyChats = myChat.flatMap((chat) => chat.members);

  // All users except me and my friends
  const allUsersExceptMeAndFriends = await User.find({
    _id: { $nin: [...allUsersFromMyChats] },
    name: { $regex: name, $options: "i" },
  });
  console.log("All users except me and friends:", allUsersExceptMeAndFriends);
  // modify the users to only include _id, name, and avatar.url
  const users = allUsersExceptMeAndFriends.map(({ _id, name, avatar }) => ({
    _id,
    name,
    avatar: avatar.url,
  }));

  res.status(200).json({
    success: true,
    data: name,
    users,
  });
});

const sendFriendRequest = tryCatch(async (req, res, next) => {
  const { userId } = req.body;

  const request = await Request.findOne({
    $or: [
      { sender: req.userID, receiver: userId },
      { sender: userId, receiver: req.userID },
    ],
  });

  if (request) return next(new ErrorHandler("Request already sent", 400));

  await Request.create({
    sender: req.userID,
    receiver: userId,
  });

  emitEvent(req, NEW_REQUEST, [userId]);

  res.status(200).json({
    success: true,
    message: "Friend request sent successfully",
  });
});

const acceptFriendRequest = tryCatch(async (req, res, next) => {
  const { requestId, accept } = req.body;

  const request = await Request.findById(requestId)
    .populate("sender", "name")
    .populate("receiver", "name");

  if (!request) return next(new ErrorHandler("Request not found", 404));

  if (request.receiver._id.toString() !== req.userID.toString())
    return next(
      new ErrorHandler("You are not authorized to accept this request", 403),
    );

  if (!accept) {
    await request.deleteOne();
    return res.status(200).json({
      success: true,
      message: "Friend request rejected",
    });
  }

  const members = [request.sender._id, request.receiver._id];

  await Promise.all([
    Chat.create({
      name: `${request.sender.name} & ${request.receiver.name}`,
      members,
    }),
    request.deleteOne(),
  ]);

  emitEvent(req, REFETCH_CHAT, members);

  res.status(200).json({
    success: true,
    message: "Friend request accepted",
    senderId: request.sender._id,
  });
});

const getMyNotifications = tryCatch(async (req, res) => {
  const requests = await Request.find({ receiver: req.userID }).populate(
    "sender",
    "name avatar",
  );

  const allRequests = requests.map(({ _id, sender }) => ({
    _id,
    sender: {
      name: sender.name,
      avatar: sender.avatar.url,
    },
  }));

  res.status(200).json({
    success: true,
    allRequests,
  });
});

const getMyFriends = tryCatch(async (req, res) => {
  const chatID = req.query.chatId;
  const chats = await Chat.find({
    members: req.userID,
    groupChat: false,
  }).populate("members", "name avatar");

  const friends = chats.map(({ members }) => {
    const otherUser = getOtherMember(members, req.userID);

    return {
      _id: otherUser._id,
      name: otherUser.name,
      avatar: otherUser.avatar.url,
    };
  });

  if (chatID) {
    const chat = await Chat.findById(chatID).populate("members", "name avatar");
    const aviableFriends = friends.filter(
      (friend) => !chat.members.includes(friend._id),
    );
    return res.status(200).json({
      success: true,
      friends: aviableFriends,
    });
  } else {
    res.status(200).json({
      success: true,
      friends,
    });
  }
});
export {
  login,
  newUser,
  getMyProfile,
  logout,
  searchUsers,
  sendFriendRequest,
  acceptFriendRequest,
  getMyNotifications,
  getMyFriends,
};
