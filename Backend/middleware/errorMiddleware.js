export const notFound = (req, res, next) => {
    const error = new Error(`Route not found: ${req.originalUrl}`);
    error.statusCode = 404;
    next(error);
};

export const errorHandler = (err, req, res, next) => {
    let statusCode = err.statusCode || err.status || 500;

    if (err.code === "LIMIT_FILE_SIZE") {
        statusCode = 413;
    }

    if (err.name === "MulterError" && statusCode === 500) {
        statusCode = 400;
    }

    res.status(statusCode).json({
        success: false,
        message: err.message || "Internal Server Error",
        stack: process.env.NODE_ENV === "production" ?
            undefined :
            err.stack,
    });
};