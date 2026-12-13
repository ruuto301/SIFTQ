import { describe, expect, it } from "vite-plus/test";
import {
  DS_MEMO_CONTENT_MAX_CODE_POINTS,
  emptyDsMemo,
  isDsMemoContentValid,
  isDsMemoVersionValid,
  toDsMemo,
} from "../src/ds-memo";

describe("ds-memo domain", () => {
  it("builds an empty memo with version 0", () => {
    expect(emptyDsMemo("local")).toEqual({
      owner_id: "local",
      content: "",
      version: 0,
      updated_at: "",
    });
  });

  it("validates content by Unicode code points", () => {
    expect(isDsMemoContentValid("")).toBe(true);
    expect(isDsMemoContentValid("a".repeat(DS_MEMO_CONTENT_MAX_CODE_POINTS))).toBe(true);
    expect(isDsMemoContentValid("a".repeat(DS_MEMO_CONTENT_MAX_CODE_POINTS + 1))).toBe(false);
    // Surrogate pairs count as 1 code point each, even though UTF-16 length is 2x.
    expect(isDsMemoContentValid("😀".repeat(DS_MEMO_CONTENT_MAX_CODE_POINTS))).toBe(true);
    expect(isDsMemoContentValid("😀".repeat(DS_MEMO_CONTENT_MAX_CODE_POINTS + 1))).toBe(false);
  });

  it("validates non-negative safe integer versions", () => {
    expect(isDsMemoVersionValid(0)).toBe(true);
    expect(isDsMemoVersionValid(1)).toBe(true);
    expect(isDsMemoVersionValid(42)).toBe(true);
    expect(isDsMemoVersionValid(-1)).toBe(false);
    expect(isDsMemoVersionValid(1.5)).toBe(false);
    expect(isDsMemoVersionValid(Number.NaN)).toBe(false);
    expect(isDsMemoVersionValid(Number.POSITIVE_INFINITY)).toBe(false);
    expect(isDsMemoVersionValid(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
    expect(isDsMemoVersionValid("1")).toBe(false);
    expect(isDsMemoVersionValid(null)).toBe(false);
    expect(isDsMemoVersionValid(undefined)).toBe(false);
  });

  it("parses valid D1 rows and rejects invalid ones", () => {
    expect(
      toDsMemo({
        owner_id: "local",
        content: "hello",
        version: 3,
        updated_at: "2026-01-01T00:00:00.000Z",
      }),
    ).toEqual({
      owner_id: "local",
      content: "hello",
      version: 3,
      updated_at: "2026-01-01T00:00:00.000Z",
    });

    expect(toDsMemo(null)).toBeUndefined();
    expect(toDsMemo(undefined)).toBeUndefined();
    expect(toDsMemo([])).toBeUndefined();
    expect(toDsMemo({ owner_id: "", content: "x", version: 1, updated_at: "" })).toBeUndefined();
    expect(toDsMemo({ owner_id: "local", content: 123, version: 1, updated_at: "" })).toBeUndefined();
    expect(toDsMemo({ owner_id: "local", content: "x", version: -1, updated_at: "" })).toBeUndefined();
    expect(toDsMemo({ owner_id: "local", content: "x", version: 1, updated_at: 42 })).toBeUndefined();
  });
});
