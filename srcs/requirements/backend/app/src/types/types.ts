import { Prisma, User, FriendshipRequest, Friend, Blocked } from "@prisma/client";
import { getPrismaWithExtension } from "../plugins/prisma.js";
import { JwtPayload } from "jsonwebtoken";

export type Id = {
  id: number;
};

export type Cursor = {
  cursor?: number;
};

export type Username = {
  username: string;
};

export type Code = {
  code: string;
};

export type ForgotPassword = {
  email: string;
};

export type SignIn = {
  identifier: string;
  password: string;
};

export type SignUp = {
  username: string;
  email: string;
  password: string;
  passwordConfirm: string;
  acceptToS: boolean;
};

export type AnonymizeAccount = {
  anonymize: boolean;
};


export type UpdateProfile = {
  username?: string;
  email?: string;
  password?: string;
  passwordConfirm?: string;
  createdAt?: Date;
  avatarUrl?: string;
  twoFA?: boolean;
};

export type ResetPassword = {
  token: string;
  password: string;
  passwordConfirm: string;
};

export type ValidateAccount = {
  token: string;
};

export type FriendRequestUpdate = {
  id: number;
  status: boolean;
};

export type ExportedMessageRaw = {
  createdAt: Date;
  content: string;
  roomId: number;
  sender: {
    id: number;
    username: string;
  };
  room: {
    topic: string;
    isPrivate: boolean;
    participants: Array<{
      user: {
        id: number;
        username: string;
      };
      joinedAt: Date;
      leftAt: Date | null;
    }>;
  };
};

export type ExportedParticipantWithUser = {
  user: {
    id: number;
    username: string;
  };
  joinedAt: Date;
  leftAt: Date | null;
};

export type FormattedMessage = {
  "isPrivate": boolean;
  "senderId": number;
  "senderUsername": string;
  "receiverId/roomId": number | null; // for private rooms, the other participant's userId; for group rooms, null
  "receiverUsername/topic": string | null; // for private rooms, the other participant's username; for group rooms, the room topic
  "content": string;
  "createdAt": Date;
};

export type FullExportData = {
  profile: User | null;
  messages: FormattedMessage[] | null;
  friends: Friend[] | null;
  friendshipRequests: FriendshipRequest[] | null;
  blocked: Blocked[] | null;
};

export type ExportData = {
  type: string;
};

export type ExtendedPrismaClient = ReturnType<typeof getPrismaWithExtension> extends Promise<infer T> ? T : never;


export type CreateRoom = {
  topic: string;
};

export type GetImage = {
  filename?: string;
};

export type ApiKeyAction = {
  reset?: boolean;
};

// export type Attachment = {
//   filename: string;
//   contentType: string;
//   content: Buffer | string;
// };

export type ControllerResponse = {
  statusCode: number; // HTTP Code, ex: 200, 400, 500
  message?: string; // State message
  data?: unknown; // The return data
};

export type PaginateMessages = {
  id: number;
  cursor?: string;
};;

export type SearchRooms = {
  keyword: string;
  filter: string;
  cursor?: number;
};

export type SearchUsers = {
  keyword: string;
  filter: string;
  cursor?: number;
};

export type SearchMessages = {
  id: number;
  keyword: string;
  cursor?: string;
};

export type UserProfileWithStatus = {
  id: number;
  email: string;
  username: string;
  avatarUrl: string;
  twoFA: boolean;
  apiKey: string | undefined;
  status: string;
};

export type CachedUserProfile = {
  id: string;
  email: string;
  username: string;
  avatarUrl: string;
  twoFA: string;
  apiKey: string
};

export type SocketOptions = {
  cors: {
    origin: string[];
    methods: string[];
    credentials: boolean;
  };
  path: string;
  pingInterval: number;
  pingTimeout: number;
};

export type AnonymiseResults = {
  anonymous: User | null;
  userRooms: number[];
  friendshipRequests: FriendshipRequest[];
};

// export type JWTPayload = {
//   userId: number;
//   iat: number;
//   exp: number;
// } | string;
export type JWTPayload = JwtPayload | string;

export type OAuthTokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token: string;
  scope: string;
  created_at: number;
  secret_valid_until: number;
};

export type UserWithBlocked = Prisma.UserGetPayload<{
  include: { blocked: true }
}>;

export type SimpleRoom = Prisma.RoomGetPayload<{
  select: {
    id: true,
    topic: true,
    createdAt: true
  }
}>;

export type FilteredRoom = {
  id: number,
  topic: string | null,
  createdAt: Date,
  unreadCount: number,
  connectedCount: number
};

export type RequestWithSender = Prisma.FriendshipRequestGetPayload<{
  include: {
    sender: {
      select: {
        id: true,
        username: true,
        avatarUrl: true
      }
    }
  }
}>;

export type SimpleFriendshipRequest = {
  friendshipRequestId: number;
  senderUsername: string;
  senderAvatarUrl: string;
};

export type ParticipantWithUserParticipantsRoomFriends = Prisma.ParticipantGetPayload<{
  include: {
    user: {
      select: {
        id: true,
        username: true,
        email: true,
        avatarUrl: true,
        blockedBy: true,
        friends: {
          select: {
            room: {
              select: {
                id: true,
                participants: {
                  select: { unreadCount: true }
                }
              }
            }
          }
        },
        friendOf: {
          select: {
            room: {
              select: {
                id: true,
                participants: {
                  select: { unreadCount: true }
                }
              }
            }
          }
        }
      }
    }
  }
}>;


export type FriendsWithRoomAndUnread = {
  room: {
    id: number;
    participants: {
      unreadCount: number;
    }[];
  } | null;
};

export type UserWithBlockedAndFriends = {
  id: number;
  username: string;
  email: string;
  avatarUrl: string;
  blockedBy: Blocked[];
  friends: FriendsWithRoomAndUnread[];
  friendOf: FriendsWithRoomAndUnread[];
};

export type FriendEntry =
  | {
      room?: {
        id: number;
        participants?: { unreadCount?: number }[];
      } | null;
    }
  | {
      userId: number;
      friendId: number;
      id: number;
      createdAt: Date;
      roomId: number;
    }
  | null
  | undefined;

export type FilteredUserOrFriend = {
  id: number;
  username: string;
  email?: string;
  avatarUrl: string;
  isBlocked: boolean;
  status: string;
  roomId?: number | null;
  unreadCount?: number;
};

export type ParticipantWithUserBlockedBy = Prisma.ParticipantGetPayload<{
  include: {
    user: {
      select: {
        id: true,
        username: true,
        email: true,
        avatarUrl: true,
        blockedBy: true
      }
    }
  }
}>;

export type UserWithBlockedBy = {
  id: number;
  username: string;
  email: string;
  avatarUrl: string;
  blockedBy: Blocked[];
};

export type FilteredOtherUser = {
  id: number;
  username: string;
  email: string;
  avatarUrl: string;
  isBlocked: boolean;
  status: string;
};

export type MessageWithSenderAndRoom = {
  id: string;
  roomId: number;
  senderId: number;
  content: string;
  createdAt: Date;
  sender?: {
    username: string;
    avatarUrl: string
  };
  room?: { isPrivate: boolean };
  username?: string;
  avatarUrl?: string;
  isPrivate?: boolean
};

export type FilteredMessageIsPrivate = {
  id: string;
  roomId: number;
  senderId: number;
  content: string;
  createdAt: Date;
  username?: string;
  avatarUrl?: string;
  isPrivate?: boolean;
};

export type ParticipantWithRoom = Prisma.ParticipantGetPayload<{
  select: {
    unreadCount: true;
    room: {
      select: {
        id: true;
        topic: true;
        createdAt: true;
      }
    }
  }
}>;

// export type RoomSimple = Prisma.RoomGetPayload<{
//   select: {
//     id: true;
//     topic: true;
//     createdAt: true;
//   }
// }>;

export type RoomWithParticipantUnreadCount = Prisma.RoomGetPayload<{
  include: {
    participants: {
      select: {
        unreadCount: true;
      };
    };
  };
}>;

export type ParticipantWithUserFriendOfBlockedBy = Prisma.ParticipantGetPayload<{
  include: {
    user: {
      select: {
        id: true,
        username: true,
        email: true,
        avatarUrl: true,
        friends: true,
        friendOf: true,
        blockedBy: true
      }
    }
  }
}>;

export type MessageWithSender = Prisma.MessageGetPayload<{
  include: {
    sender: {
      select: {
        username: true,
        avatarUrl: true
      }
    }
  }
}>;

export type FilteredMessage = {
  id: string;
  roomId: number;
  senderId: number;
  content: string;
  createdAt: Date;
  username?: string;
  avatarUrl?: string;
};

// for api response
export type RoomWithParticipantUserId = Prisma.RoomGetPayload<{
  include: {
    participants: {
      select: { userId: true }
    }
  }
}>;
// for api response
export type UpdateTwoFA = {
  twoFA: boolean;
};
// for api response
export type FriendWithUsers = Prisma.FriendGetPayload<{
  include: {
    user: { select: { id: true, username: true } },
    friend: { select: { id: true, username: true } }
  }
}>;
// for api response
export type UpdateRoomBody = {
  topic?: string;
};

export type RedisPluginOpts = {
  url: string;
};

export type UserProfile = {
  id: number;
  email: string;
  username: string;
  avatarUrl: string;
  twoFA: boolean;
  apiKey: string | undefined;
};

export type ApiUserProfile = {
  id: number;
  createdAt: Date;
  username: string;
  email: string;
  avatarUrl: string;
  twoFA: boolean;
  validated: boolean;
  apiKey: string | null;
};

export type RedisMessage = {
  id: string;
  roomId: number;
  senderId: number;
  content: string;
  createdAt: Date;
  username: string;
  avatarUrl: string;
  isPrivate: boolean;
};

export type ValidationResult = {
  type: string;
  valid: boolean;
  errors: string[];
};

export type Packet =
  | {
      type: "message";
      options: {
        preEncoded?: boolean;
        compress?: boolean;
        wsPreEncodedFrame?: Array<{ type: "Buffer"; data: number[] }>;
      };
      data: string;
    }
  | {
      type: "ping";
      options: {
        compress?: boolean;
      };
    }
  | {
      type: "pong";
    };

export type RoomWithParticipant = Prisma.RoomGetPayload<{
  include: {
    participants: {
      include: {
        user: {
          select: { id: true, username: true, avatarUrl: true }
        }
      }
    }
  }
}>;

export type ParticipantWithPublicRoom = Prisma.ParticipantGetPayload<{
  include: {
    room: {
      select: {
        isPrivate: boolean;
      }
    }
  }
}>;

export type SimpleUser = {
  id: number;
  username: string;
  avatarUrl: string;
};

export type ParticipantWithUser = {
  userId: number;
  roomId: number;
  joinedAt: Date;
  leftAt: Date | null;
  lastActivityId: string | null;
  unreadCount: number;
  user: SimpleUser;
};

export type ParticipantWithRoomAndUser = Prisma.ParticipantGetPayload<{
  include: {
    room: {
      select: {
        id: true,
        isPrivate: true,
        participants: { select: { userId: true } }
      }
    },
    user: {
      select: {
        id: true,
        username: true,
        avatarUrl: true
      }
    }
  }
}>;

export type MessagePayload = {
  roomId: number;
  senderId: number;
  content: string;
  createdAt: number;
  username: string;
  avatarUrl: string;
  isPrivate: boolean;
};

export type ActivityPayload = {
  roomId: number;
  userId: number;
  lastActivityId: string;
};

export type StreamXReadGroup =
  Array<{
    name: string;
    messages: Array<{
      id: string;
      message: Record<string, string>;
    }>;
  }>;

export type MessagesToInsert = {
  id: string;
  content: string;
  roomId: number;
  senderId: number;
  createdAt: Date
};

export type LastActivityToUpdate = {
  userId: number;
  roomId: number;
  lastActivityId: string
};

export type XpendingRangeInfo = {
  id: string;
  consumer: string;
  millisecondsSinceLastDelivery: number;
  deliveriesCounter: number;
};

// export type PendingMessageInfo = {
//   id: string;
//   consumer: string;
//   idle: number;
//   deliveryCount: number;
// };

export type LastActivity =
  (
    { roomId: number } &
    (
      { senderId: number; id: string }
      | { userId: number; lastActivityId: string }
    )
  );

export type RedisStreamEntry = {
  id: string;
  message: Record<string, string>;
};

export type PaginateOthersRoomsResponse = {
  rooms: FilteredRoom[];
  nextCursor: number | null;
  hasMore: boolean
};

export type PaginateFriendshipRequestsResponse = {
  friendshipRequests: SimpleFriendshipRequest[];
  nextCursor: number | null;
  hasMore: boolean
};

export type PaginateFriendsResponse = {
  friends: FilteredUserOrFriend[];
  nextCursor: number | null;
  hasMore: boolean
};

export type PaginateOthersResponse = {
  others: FilteredOtherUser[];
  nextCursor: number | null;
  hasMore: boolean
};

export type PaginateSearchUsersResponse = {
  users: FilteredUserOrFriend[];
  nextCursor: number | null;
  hasMore: boolean
};

export type PaginateMessagesResponse = {
  messages: FilteredMessageIsPrivate[];
  nextCursor: string | null;
  hasMore: boolean
};



export type PaginateJoinedRoomsResponse = PaginateOthersRoomsResponse;

export type PaginateSearchRoomsResponse = PaginateOthersRoomsResponse;

export type PaginateSearchMessagesResponse = PaginateMessagesResponse;

export type VerifyOauth = Code;

export type TwoFAValidate = Code;

export type FriendRequest = Id;

export type BlockUser = Id;

export type Unfriend = Id;

export type UnblockUser = Id;

export type GetProfile = Id;

export type JoinRoom = Id;

export type LeaveRoom = Id;

export type PaginateFriendships = Cursor;

export type PaginateJoined = Cursor;

export type PaginateDM = Cursor;

export type PaginateFriends = Cursor;

// for api response
export type UpdateRoomParams = Id;

// for api response
export type UnblockUserParams = Username;

// for api response
export type BlockUserParams = Username;