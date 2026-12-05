import rateLimit from 'express-rate-limit';

const shouldSkipRateLimit = () =>
  process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_TEST !== 'true';

/**
 * Strict limiter for authentication, OTP verification, and password recovery endpoints.
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: shouldSkipRateLimit,
  message: {
    message: 'Too many authentication attempts. Please wait 15 minutes and try again.'
  }
});

/**
 * Baseline API rate limiter across REST routes.
 */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: shouldSkipRateLimit,
  message: {
    message: 'Too many requests from this IP. Please slow down.'
  }
});
