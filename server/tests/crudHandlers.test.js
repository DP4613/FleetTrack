import assert from "node:assert/strict";
import test from "node:test";
import { createCrudHandlers } from "../src/controllers/createCrudHandlers.js";
import { errorHandler } from "../src/middleware/errorHandler.js";

test("list handler applies validated filters, escaped search, and pagination", async () => {
  const captured = {};
  const rows = [{ registrationNumber: "AB-123" }];
  const Model = {
    find(query) {
      captured.query = query;
      return {
        sort(value) {
          captured.sort = value;
          return this;
        },
        skip(value) {
          captured.skip = value;
          return this;
        },
        limit(value) {
          captured.limit = value;
          return this;
        },
        lean() {
          return Promise.resolve(rows);
        }
      };
    },
    countDocuments(query) {
      assert.deepEqual(query, captured.query);
      return Promise.resolve(21);
    }
  };
  const handlers = createCrudHandlers(Model, {
    searchableFields: ["registrationNumber", "make"],
    filterFields: { status: "status" }
  });
  let responseBody;

  await handlers.list(
    {
      validatedQuery: {
        page: 2,
        limit: 10,
        search: "ab.1",
        filters: { status: "available" }
      }
    },
    { json: (body) => (responseBody = body) },
    (error) => {
      throw error;
    }
  );

  assert.equal(captured.skip, 10);
  assert.equal(captured.limit, 10);
  assert.deepEqual(captured.sort, { createdAt: -1 });
  assert.equal(captured.query.status, "available");
  assert.equal(captured.query.$or[0].registrationNumber.$regex, "ab\\.1");
  assert.deepEqual(responseBody.data, rows);
  assert.deepEqual(responseBody.pagination, {
    page: 2,
    limit: 10,
    total: 21,
    totalPages: 3
  });
});

test("get handler returns a clear not-found response", async () => {
  const Model = {
    findById() {
      return { lean: async () => null };
    }
  };
  const handlers = createCrudHandlers(Model, {
    searchableFields: [],
    filterFields: {}
  });
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
    }
  };

  await handlers.get({ params: { id: "0123456789abcdef01234567" } }, response, (error) => {
    throw error;
  });

  assert.equal(response.statusCode, 404);
  assert.deepEqual(response.body, { error: { message: "Record not found." } });
});

test("duplicate key errors become conflict responses without database details", () => {
  const response = {
    statusCode: 200,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
    }
  };

  errorHandler(
    { code: 11000, keyPattern: { licenseNumber: 1 }, keyValue: { licenseNumber: "SECRET" } },
    {},
    response,
    (error) => {
      throw error;
    }
  );

  assert.equal(response.statusCode, 409);
  assert.deepEqual(response.body, {
    error: { message: "licenseNumber already exists." }
  });
});
