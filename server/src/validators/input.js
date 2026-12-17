export class HttpError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "HttpError";
    this.statusCode = statusCode;
  }
}

export class InputError extends HttpError {
  constructor(message) {
    super(400, message);
    this.name = "InputError";
  }
}

export function sanitizePayload(body, fields, { partial = false } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new InputError("Request body must be a JSON object.");
  }

  const unknownFields = Object.keys(body).filter((key) => !Object.hasOwn(fields, key));
  if (unknownFields.length) {
    throw new InputError(`Unknown field: ${unknownFields[0]}.`);
  }

  if (partial && Object.keys(body).length === 0) {
    throw new InputError("Provide at least one field to update.");
  }

  const result = {};
  for (const [key, rules] of Object.entries(fields)) {
    if (!Object.hasOwn(body, key)) {
      if (!partial && rules.required) {
        throw new InputError(`${key} is required.`);
      }
      continue;
    }

    const value = body[key];
    if (rules.type === "string") {
      if (typeof value !== "string") {
        throw new InputError(`${key} must be a string.`);
      }
      const trimmed = value.trim();
      if (rules.required && trimmed.length === 0) {
        throw new InputError(`${key} is required.`);
      }
      if (rules.maxLength && trimmed.length > rules.maxLength) {
        throw new InputError(`${key} must be at most ${rules.maxLength} characters.`);
      }
      if (rules.minLength && trimmed.length < rules.minLength) {
        throw new InputError(`${key} must be at least ${rules.minLength} characters.`);
      }
      if (rules.pattern && !rules.pattern.test(trimmed)) {
        throw new InputError(`${key} has an invalid format.`);
      }
      if (rules.enum && !rules.enum.includes(trimmed)) {
        throw new InputError(`${key} must be one of: ${rules.enum.join(", ")}.`);
      }
      result[key] = rules.uppercase ? trimmed.toUpperCase() : trimmed;
      continue;
    }

    if (rules.type === "number") {
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new InputError(`${key} must be a number.`);
      }
      if (rules.integer && !Number.isInteger(value)) {
        throw new InputError(`${key} must be an integer.`);
      }
      if (rules.min !== undefined && value < rules.min) {
        throw new InputError(`${key} must be at least ${rules.min}.`);
      }
      if (rules.max !== undefined && value > rules.max) {
        throw new InputError(`${key} must be at most ${rules.max}.`);
      }
      result[key] = value;
      continue;
    }

    if (rules.type === "date") {
      if (typeof value !== "string" || !isValidDateOnly(value)) {
        throw new InputError(`${key} must be a valid date.`);
      }
      result[key] = new Date(value);
      continue;
    }

    if (rules.type === "datetime") {
      if (typeof value !== "string" || !isValidDateTime(value)) {
        throw new InputError(`${key} must be a valid ISO date-time.`);
      }
      result[key] = new Date(value);
    }
  }

  return result;
}

export function validateBody(fields) {
  return (req, res, next) => {
    try {
      req.validatedBody = sanitizePayload(req.body, fields);
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function validateUpdateBody(fields) {
  return (req, res, next) => {
    try {
      req.validatedBody = sanitizePayload(req.body, fields, { partial: true });
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function validateListQuery(allowedFilters, filterEnums = {}, filterPatterns = {}) {
  return (req, res, next) => {
    const permitted = new Set(["page", "limit", "search", ...allowedFilters]);
    const unknownKey = Object.keys(req.query).find((key) => !permitted.has(key));
    if (unknownKey) {
      return next(new InputError(`Unknown query parameter: ${unknownKey}.`));
    }

    let page;
    let limit;
    try {
      page = parsePositiveInteger(req.query.page, 1, "page");
      limit = parsePositiveInteger(req.query.limit, 20, "limit");
    } catch (error) {
      return next(error);
    }
    if (limit > 100) {
      return next(new InputError("limit must be at most 100."));
    }
    if ((page - 1) * limit > 100_000) {
      return next(new InputError("Requested page is too large."));
    }
    if (req.query.search !== undefined && typeof req.query.search !== "string") {
      return next(new InputError("search must be a string."));
    }
    if (req.query.search && req.query.search.length > 100) {
      return next(new InputError("search must be at most 100 characters."));
    }

    const filters = {};
    for (const key of allowedFilters) {
      if (req.query[key] !== undefined) {
        const value = req.query[key];
        if (typeof value !== "string") {
          return next(new InputError(`${key} must be a string.`));
        }
        if (filterEnums[key] && !filterEnums[key].includes(value)) {
          return next(new InputError(`${key} must be one of: ${filterEnums[key].join(", ")}.`));
        }
        if (filterPatterns[key] && !filterPatterns[key].test(value)) {
          return next(new InputError(`${key} has an invalid format.`));
        }
        filters[key] = value;
      }
    }
    req.validatedQuery = {
      page,
      limit,
      search: req.query.search?.trim(),
      filters
    };
    next();
  };
}

function parsePositiveInteger(value, defaultValue, field) {
  if (value === undefined) {
    return defaultValue;
  }
  if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) {
    throw new InputError(`${field} must be a positive integer.`);
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) {
    throw new InputError(`${field} is too large.`);
  }
  return parsed;
}

function isValidDateOnly(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isValidDateTime(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    return false;
  }
  if (!isValidDateOnly(value.slice(0, 10))) {
    return false;
  }
  const date = new Date(value);
  return !Number.isNaN(date.getTime());
}

export function validateObjectId(req, res, next) {
  if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
    return next(new InputError("Invalid record id."));
  }
  next();
}

export function validateReportRange(req, res, next) {
  const allowed = new Set(["from", "to"]);
  const unknownKey = Object.keys(req.query).find((key) => !allowed.has(key));
  if (unknownKey) {
    return next(new InputError(`Unknown query parameter: ${unknownKey}.`));
  }

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const defaultFrom = new Date(now);
  defaultFrom.setUTCDate(defaultFrom.getUTCDate() - 29);
  const from = req.query.from ?? defaultFrom.toISOString().slice(0, 10);
  const to = req.query.to ?? today;

  if (typeof from !== "string" || !isValidDateOnly(from)) {
    return next(new InputError("from must be a valid YYYY-MM-DD date."));
  }
  if (typeof to !== "string" || !isValidDateOnly(to)) {
    return next(new InputError("to must be a valid YYYY-MM-DD date."));
  }

  const startDate = new Date(`${from}T00:00:00.000Z`);
  const toDate = new Date(`${to}T00:00:00.000Z`);
  if (startDate > toDate) {
    return next(new InputError("from must be on or before to."));
  }
  const endExclusive = new Date(toDate);
  endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
  const days = (endExclusive - startDate) / 86_400_000;
  if (days > 366) {
    return next(new InputError("Report date range cannot exceed 366 days."));
  }

  req.validatedRange = { from, to, startDate, endExclusive, days };
  next();
}
