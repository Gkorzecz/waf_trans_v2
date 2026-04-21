export const getAvatarUrl = (avatarUrl) =>
  `${window.location.origin}/img/${avatarUrl || 'default.png'}`;
