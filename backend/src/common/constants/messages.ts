export const Messages = {
  GENERAL: {
    INTERNAL_SERVER_ERROR:
      'An unexpected error occurred. Please try again later.',
    NOT_FOUND: 'The requested resource was not found.',
    BAD_REQUEST: 'Invalid request data.',
    UNAUTHORIZED: 'You are not authorized to perform this action.',
    FORBIDDEN: 'Access denied.',
  },
  AUTH: {
    INVALID_CREDENTIALS: 'Invalid email or password.',
    EMAIL_IN_USE: 'Email already in use.',
    USERNAME_TAKEN: 'Username already taken.',
    SESSION_EXPIRED: 'Session expired. Please log in again.',
    TOKEN_EXPIRED: 'Token has expired. Please log in again.',
    INVALID_TOKEN: 'Invalid token.',
    TOKEN_REUSE: 'Refresh token reuse detected. Session revoked.',
  },
  USER: {
    NOT_FOUND: 'User not found.',
  },
  MESSAGE: {
    NOT_FOUND: 'Message not found.',
  },
};
