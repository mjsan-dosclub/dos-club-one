import sanitizeHtml from "sanitize-html";

// Rich text from the editor is cleaned here before it is stored (DC-040). Only what the Quill editor produces is kept:
// text formatting, lists, headings, links (https or mail), Quill classes, colours and alignment, https or inline images, YouTube and Vimeo videos.
const colour = [/^#[0-9a-f]{3,8}$/i, /^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i];

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: ["p", "br", "strong", "b", "em", "i", "u", "s", "strike", "h1", "h2", "h3", "blockquote", "pre", "code", "ol", "ul", "li", "a", "span", "div", "img", "iframe"],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    img: ["src", "alt", "width", "height"],
    iframe: ["src", "class", "frameborder", "allowfullscreen"],
    "*": ["class", "style"],
  },
  allowedClasses: { "*": ["ql-*"] },
  allowedStyles: { "*": { color: colour, "background-color": colour, "text-align": [/^(left|right|center|justify)$/] } },
  allowedSchemes: ["https", "mailto"],
  allowedSchemesByTag: { img: ["https", "data"] },
  allowedIframeHostnames: ["www.youtube.com", "player.vimeo.com"],
  allowProtocolRelative: false,
  transformTags: { a: (tag, attribs) => ({ tagName: tag, attribs: { ...attribs, target: "_blank", rel: "noopener noreferrer" } }) },
};

/** Cleaned HTML, or null when the editor holds nothing (Quill's empty value is "<p><br></p>"). */
export function cleanRichText(html: string | null | undefined): string | null {
  if (html == null) return null;
  let out = sanitizeHtml(html, OPTIONS);
  // An inline image must be a real image type, never SVG (can carry script).
  out = out.replace(/<img\b[^>]*\bsrc="data:(?!image\/(?:png|jpeg|webp|gif);base64,)[^"]*"[^>]*>/gi, "");
  const text = out.replace(/<(?!img\b|iframe\b)[^>]*>/gi, "").replace(/&nbsp;|\s/g, "");
  return text === "" && !/<(img|iframe)\b/i.test(out) ? null : out;
}
