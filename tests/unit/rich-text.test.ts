import { describe, it, expect } from "vitest";
import { cleanRichText } from "../../src/lib/rich-text";

describe("rich text cleaning (DC-040)", () => {
  it("RTX01 keeps what the editor produces", () => {
    const html = '<h2 class="ql-align-center">Title</h2><p><strong>Bold</strong> <em>it</em> <span style="color: rgb(230, 0, 0);">red</span></p><ol><li class="ql-indent-1">One</li></ol><p><a href="https://example.test/a">link</a></p>';
    const out = cleanRichText(html)!;
    expect(out).toContain('<h2 class="ql-align-center">Title</h2>');
    expect(out).toContain("<strong>Bold</strong>");
    expect(out).toContain('style="color:rgb(230, 0, 0)"');
    expect(out).toContain('class="ql-indent-1"');
    expect(out).toContain('href="https://example.test/a"');
    expect(out).toContain('rel="noopener noreferrer"');
  });
  it("RTX02 removes scripts, event handlers, unsafe links and unsafe styles", () => {
    const out = cleanRichText('<p onclick="x()">a</p><script>alert(1)</script><a href="javascript:alert(1)">b</a><span style="position:fixed;color:red;background:url(http://x)">c</span><img src="http://insecure.test/a.png" onerror="x()"><style>p{}</style>')!;
    expect(out).not.toMatch(/script|onclick|onerror|javascript:|position|url\(|<style/i);
    expect(out).not.toContain("http://insecure");
  });
  it("RTX03 images must be https or a real inline image; SVG and other data links are dropped", () => {
    expect(cleanRichText('<p>x</p><img src="https://example.test/a.png" alt="a">')).toContain('src="https://example.test/a.png"');
    expect(cleanRichText('<p>x</p><img src="data:image/png;base64,AAAA">')).toContain("data:image/png;base64,AAAA");
    expect(cleanRichText('<p>x</p><img src="data:image/svg+xml;base64,AAAA">')).not.toContain("svg");
    expect(cleanRichText('<p>x</p><img src="data:text/html;base64,AAAA">')).not.toContain("data:text");
  });
  it("RTX04 videos only from YouTube or Vimeo", () => {
    expect(cleanRichText('<iframe class="ql-video" src="https://www.youtube.com/embed/abc" frameborder="0" allowfullscreen="true"></iframe>')).toContain("youtube.com/embed/abc");
    expect(cleanRichText('<p>x</p><iframe src="https://evil.test/x"></iframe>')).not.toContain("evil.test");
  });
  it("RTX05 an empty editor becomes nothing", () => {
    expect(cleanRichText("<p><br></p>")).toBeNull();
    expect(cleanRichText("  ")).toBeNull();
    expect(cleanRichText(null)).toBeNull();
    expect(cleanRichText("<p>&nbsp;</p>")).toBeNull();
  });
});
