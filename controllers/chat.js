import { tryCatch } from "../middlewares/error.js";
import {
  deleteFilesFromCloudinary,
  emitEvent,
  ulpoadToCloudinary,
} from "../utils/features.js";
import { ErrorHandler } from "../utils/utility.js";
import {
  ALERT,
  NEW_ATTACHMENT,
  NEW_MESSAGE,
  NEW_MESSAGE_ALERT,
  REFETCH_CHAT,
} from "../constants/events.js";
import { Chat } from "../models/chat.js";
import { User } from "../models/user.js";
import { Message } from "../models/message.js";
import { getOtherMember } from "../lib/helper.js";

const newGroupChat = tryCatch(async (req, res, next) => {
  const { name, members } = req.body;

  if (members.length < 2) {
    return next(
      new ErrorHandler(
        "At least 3 members are required to create a group chat",
        400,
      ),
    );
  }

  const allMembers = [...members, req.userID];
  // create group chat
  await Chat.create({
    name,
    groupChat: true,
    creator: req.userID,
    members: allMembers,
  });

  emitEvent(req, ALERT, allMembers, `Welcome to the ${name} group`);
  emitEvent(req, REFETCH_CHAT, members);

  res.status(201).json({
    success: true,
    message: "Group created",
  });
});

const getMyChats = tryCatch(async (req, res, next) => {
  const chats = await Chat.find({ members: req.userID }).populate(
    "members",
    "name avatar",
  );

  const transformedChats = chats.map(({ _id, name, groupChat, members }) => {
    const otherMember = getOtherMember(members, req.userID);
    return {
      _id,
      groupChat,
      avatar: groupChat
        ? members.slice(0, 3).map(({ avatar }) => avatar.url)
        : [otherMember.avatar.url],
      name: groupChat ? name : otherMember.name,
      members: members.reduce((prev, curr) => {
        if (curr._id.toString() !== req.userID.toString()) {
          prev.push(curr._id);
        }
        return prev;
      }, []),
    };
  });

  res.status(200).json({
    success: true,
    chats: transformedChats,
  });
});

const getMyGroups = tryCatch(async (req, res, next) => {
  const chats = await Chat.find({
    members: req.userID,
    groupChat: true,
    creator: req.userID,
  }).populate("members", "name avatar");

  const groups = chats.map(({ members, _id, groupChat, name }) => ({
    _id,
    groupChat,
    name,
    avatar: members.slice(0, 3).map(({ avatar }) => avatar.url),
  }));

  res.status(200).json({
    success: true,
    groups,
  });
});

const addMembers = tryCatch(async (req, res, next) => {
  const { chatId, members } = req.body;
  console.log(chatId, members, "chatId, members");

  if (!members || !members.length) {
    return next(
      new ErrorHandler("Please provide at least one member to add", 400),
    );
  }

  const chat = await Chat.findById(chatId);

  if (!chat) {
    return next(new ErrorHandler("Chat not found", 404));
  }
  if (!chat.groupChat) {
    return next(new ErrorHandler("This is not a group chat", 400));
  }
  if (!chat.creator.equals(req.userID)) {
    return next(
      new ErrorHandler("You are not allowed to add members to this chat", 403),
    );
  }

  const allNewMembersPromises = members.map((i) => User.findById(i, "name"));

  const allNewMembers = await Promise.all(allNewMembersPromises);

  const uniqueMembers = allNewMembers
    .filter((i) => !chat.members.includes(i._id))
    .map((i) => i._id);

  chat.members.push(...uniqueMembers);

  if (chat.members.length > 100) {
    return next(new ErrorHandler("Group chat members limit exceeded", 400));
  }

  await chat.save();

  const allUserNames = allNewMembers.map((i) => i.name).join(",");

  emitEvent(req, ALERT, chat.members, `${allUserNames} added to the group`);
  emitEvent(req, REFETCH_CHAT, chat.members);

  res.status(200).json({
    success: true,
    message: `Members added successfully: ${allUserNames}`,
  });
});

const removeMember = tryCatch(async (req, res, next) => {
  const { userId, chatId } = req.body;
  const [chat, userThatWillBeRemoved] = await Promise.all([
    Chat.findById(chatId),
    User.findById(userId, "name"),
  ]);

  if (!chat) {
    return next(new ErrorHandler("Chat not found", 404));
  }
  if (!chat.groupChat) {
    return next(new ErrorHandler("This is not a group chat", 400));
  }
  if (!chat.creator.equals(req.userID)) {
    return next(
      new ErrorHandler(
        "You are not allowed to remove members from this chat",
        403,
      ),
    );
  }
  if (chat.members.length <= 3) {
    return next(
      new ErrorHandler("Group chat must have at least 3 members", 400),
    );
  }

  const allMembers = chat.members.map((i) => i.toString());
  chat.members = chat.members.filter((i) => !i.equals(userId));

  await chat.save();
  emitEvent(req, ALERT, chat.members, {
    message: `${userThatWillBeRemoved.name} removed from the group`,
    chatId,
  });
  emitEvent(req, REFETCH_CHAT, allMembers);
  res.status(200).json({
    success: true,
    message: "Member removed successfully",
  });
});

const leaveGroup = tryCatch(async (req, res, next) => {
  const chatId = req.params.id;
  const chat = await Chat.findById(chatId);
  if (!chat) {
    return next(new ErrorHandler("Chat not found", 404));
  }
  const remainingMembers = chat.members.filter((i) => !i.equals(req.userID));
  if (remainingMembers.length < 3) {
    return next(
      new ErrorHandler("Group chat must have at least 3 members", 400),
    );
  }
  if (!chat.groupChat) {
    return next(new ErrorHandler("This is not a group chat", 400));
  }

  if (chat.creator.equals(req.userID)) {
    const randomElement = Math.floor(Math.random() * remainingMembers.length);
    const newCreator = remainingMembers[randomElement];
    chat.creator = newCreator;
  }
  chat.members = remainingMembers;

  const [user] = await Promise.all([
    User.findById(req.userID, "name"),
    chat.save(),
  ]);

  emitEvent(req, ALERT, chat.members, {
    message: `${user.name} left the group`,
    chatId,
  });
  res.status(200).json({
    success: true,
    message: "Left group successfully",
  });
});

const sendAttachments = tryCatch(async (req, res, next) => {
  const { chatId } = req.body;

  console.log(chatId);
  const [chat, me] = await Promise.all([
    Chat.findById(chatId),
    User.findById(req.userID, "name"),
  ]);

  if (!chat) {
    return next(new ErrorHandler("Chat not found", 404));
  }

  const files = req.files || [];

  if (!files.length) {
    return next(new ErrorHandler("No files uploaded", 400));
  }

  console.log(files);
  const attachments = await ulpoadToCloudinary(files);

  const messageForDB = {
    content: "",
    attachments,
    sender: me._id,
    chat: chat._id,
  };

  const messageForRealTime = {
    ...messageForDB,
    sender: {
      _id: me._id,
      name: me.name,
    },
  };

  const message = await Message.create(messageForDB);

  emitEvent(req, NEW_MESSAGE, chat.members, {
    message: messageForRealTime,
    chatId,
  });

  emitEvent(req, NEW_MESSAGE_ALERT, chat.members, { chatId });

  res.status(200).json({
    success: true,
    message,
  });
});

const getChatDetails = tryCatch(async (req, res, next) => {
  if (req.query.populate === "true") {
    const chat = await Chat.findById(req.params.id)
      .populate("members", "name avatar")
      .lean();
    if (!chat) return next(new ErrorHandler("Chat not found", 404));

    chat.members = chat.members.map(({ _id, name, avatar }) => ({
      _id,
      name,
      avatar: avatar.url,
    }));

    res.status(200).json({
      success: true,
      chat,
    });
  } else {
    const chat = await Chat.findById(req.params.id);
    if (!chat) return next(new ErrorHandler("Chat not found", 404));
    res.status(200).json({
      success: true,
      chat,
    });
  }
});

const renameGroup = tryCatch(async (req, res, next) => {
  const chatId = req.params.id;
  const { name } = req.body;
  const chat = await Chat.findById(chatId);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));
  if (!chat.groupChat)
    return next(new ErrorHandler("This is not a group chat", 400));
  console.log(chat.creator, req.userID);
  if (!chat.creator.equals(req.userID))
    return next(
      new ErrorHandler("You are not allowed to rename this group", 403),
    );

  chat.name = name;
  await chat.save();

  emitEvent(req, REFETCH_CHAT, chat.members);

  res.status(200).json({
    success: true,
    message: "Group renamed successfully",
  });
});

const deleteChat = tryCatch(async (req, res, next) => {
  const chatId = req.params.id;
  const chat = await Chat.findById(chatId);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));

  const members = chat.members;
  if (chat.groupChat && !chat.creator.equals(req.userID)) {
    return next(
      new ErrorHandler("You are not allowed to delete this chat", 403),
    );
  }
  if (!chat.groupChat && !members.includes(req.userID)) {
    return next(
      new ErrorHandler("You are not allowed to delete this chat", 403),
    );
  }
  //Here we have to delete all the messages  and attachments from cloudinary
  const messagesWithAttachments = await Message.find({
    chat: chatId,
    attachments: { $exists: true, $ne: [] },
  });
  const public_ids = [];
  messagesWithAttachments.forEach(({ attachments }) => {
    attachments.forEach(({ public_id }) => {
      public_ids.push(public_id);
    });
  });

  await Promise.all([
    deleteFilesFromCloudinary(public_ids),
    chat.deleteOne(),
    Message.deleteMany({ chat: chatId }),
  ]);

  emitEvent(req, REFETCH_CHAT, members);

  return res.status(200).json({
    success: true,
    message: "Chat deleted successfully",
  });
});

const getMessages = tryCatch(async (req, res, next) => {
  const chatId = req.params.id;
  const { page = 1 } = req.query;
  const resultPerPage = 20;
  const chat = await Chat.findById(chatId);

  if (!chat) return next(new ErrorHandler("Chat not found", 404));

  if (!chat.members.includes(req.userID))
    return next(new ErrorHandler("You are not allowed to view this chat", 403));
  const skip = (parseInt(page) - 1) * resultPerPage;
  const [messages, totalMessages] = await Promise.all([
    Message.find({ chat: chatId })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(resultPerPage)
      .populate("sender", "name")
      .lean(),
    Message.countDocuments({ chat: chatId }),
  ]);
  const totalPages = Math.ceil(totalMessages / resultPerPage);

  res.status(200).json({
    success: true,
    messages,
    totalPages,
  });
});

export {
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
};
