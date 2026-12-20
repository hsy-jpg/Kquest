import { describe, expect, it } from "vitest";
import { withoutBlocked } from "./moderation";

describe("withoutBlocked", () => {
  it("hides posts from blocked travelers", () => {
    const posts = [{ id: 1, userId: "a" }, { id: 2, userId: "b" }];
    expect(withoutBlocked(posts, new Set(["b"]))).toEqual([{ id: 1, userId: "a" }]);
    expect(withoutBlocked(undefined, new Set())).toEqual([]);
  });
});
