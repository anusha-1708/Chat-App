export const redisKeys = {
  refreshSession: (userId: string, sessionId: string) =>
    `session:${userId}:${sessionId}`,
};

export const TTL = {
  REFRESH_SESSION: 7 * 24 * 60 * 60, // 7 days in seconds
};
