import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import SkillsError from "@/app/(member)/student/error";

describe("Skills error state", () => {
  it("SKL01 shows a plain message and a Try again button, not the server error", () => {
    const html = renderToStaticMarkup(createElement(SkillsError, { error: new Error("Complete your profile first"), reset: () => {} }));
    expect(html).toContain("We could not open your Skills page");
    expect(html).toContain("Try again");
    expect(html).not.toContain("Complete your profile first");
  });
});
