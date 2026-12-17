import assert from "node:assert/strict";
import test from "node:test";
import { apiRequest, queryString } from "./api.js";

test("apiRequest includes cookie credentials and serializes JSON request bodies", async (t) => {
  let requestUrl;
  let requestOptions;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return {
      ok: true,
      status: 201,
      json: async () => ({ data: { id: "created" } })
    };
  });

  const response = await apiRequest("/vehicles", {
    method: "POST",
    body: { registrationNumber: "AB-123" }
  });

  assert.equal(requestUrl, "/api/v1/vehicles");
  assert.equal(requestOptions.method, "POST");
  assert.equal(requestOptions.credentials, "include");
  assert.equal(requestOptions.headers["Content-Type"], "application/json");
  assert.deepEqual(JSON.parse(requestOptions.body), {
    registrationNumber: "AB-123"
  });
  assert.deepEqual(response, { data: { id: "created" } });
});

test("apiRequest surfaces API error messages", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({
    ok: false,
    status: 409,
    json: async () => ({ error: { message: "Vehicle is already assigned." } })
  }));

  await assert.rejects(
    apiRequest("/trips", { method: "POST", body: {} }),
    /Vehicle is already assigned/
  );
});

test("apiRequest handles empty success responses", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    status: 204
  }));

  assert.equal(await apiRequest("/vehicles/record-id", { method: "DELETE" }), null);
});

test("queryString omits empty values and encodes search text", () => {
  assert.equal(
    queryString({ page: 2, limit: 20, search: "van & truck", status: "" }),
    "?page=2&limit=20&search=van+%26+truck"
  );
  assert.equal(queryString({}), "");
});
