import { sanitizeProductDescription, isEffectivelyEmptyDescription } from "../../../utils/rich-text";

describe("rich-text sanitizer", () => {
  it("keeps allowed formatting", () => {
    const html = '<p><strong>Bold</strong> <em>i</em> <u>u</u></p><ul><li>One</li></ul>';
    expect(sanitizeProductDescription(html)).toContain("<strong>Bold</strong>");
    expect(sanitizeProductDescription(html)).toContain("<ul>");
  });

  it("strips scripts and unsafe attributes", () => {
    const html = '<p onclick="alert(1)">Hi<script>alert(1)</script><a href="javascript:alert(1)">x</a></p>';
    const out = sanitizeProductDescription(html);
    expect(out).not.toContain("<script");
    expect(out).not.toContain("onclick");
    expect(out).not.toContain("javascript:");
  });

  it("treats empty rich text as empty", () => {
    expect(isEffectivelyEmptyDescription('<p><br></p>')).toBe(true);
  });
});
