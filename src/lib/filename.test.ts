import { describe, expect, it } from "vitest";
import { slugifyFilename } from "./filename";

describe("slugifyFilename", () => {
  it.each([
    ["Chìm Sâu Trong Mưa.mp3", "chim-sau-trong-mua"],
    ["Đừng Làm Trái Tim Anh Đau.mp3", "dung-lam-trai-tim-anh-dau"],
    ["01 - HẠNH PHÚC LÀ....mp3", "01-hanh-phuc-la"],
  ])("normalizes %s", (input, slug) => {
    expect(slugifyFilename(input)).toMatch(new RegExp(`^[a-f0-9-]{36}-${slug}\\.mp3$`));
  });
});
