export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
}

export function errorHandler(error, _req, res, _next) {
  const isProd = process.env.NODE_ENV === "production";
  console.error("[error]", {
    name: error?.name,
    code: error?.code,
    status: error?.statusCode || error?.status,
    message: error?.message,
    ...(isProd ? {} : { stack: error?.stack })
  });

  if (error?.type === "entity.parse.failed" || (error instanceof SyntaxError && error.status === 400)) {
    return res.status(400).json({ message: "Malformed JSON request body" });
  }

  if (error?.code === 11000) {
    return res.status(409).json({ message: "A resource with that unique value already exists" });
  }

  const status =
    error.statusCode ||
    error.status ||
    (error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);

  const message =
    status === 500
      ? "Internal server error"
      : error.name === "CastError"
        ? "Invalid resource identifier"
        : error.message;

  res.status(status).json({ message });
}
