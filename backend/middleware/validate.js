/**
 * Validates req.body against a Zod schema and returns structured 400 errors.
 */
export const validateBody = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const firstIssue = result.error.issues[0];
    return res.status(400).json({
      message: firstIssue?.message || 'Invalid request payload',
      errors: result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message
      }))
    });
  }
  req.body = result.data;
  return next();
};
