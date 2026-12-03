// eslint-disable-next-line @typescript-eslint/no-require-imports
const sanitizeHtml = require("sanitize-html") as typeof import("sanitize-html");

export const MAX_DESCRIPTION_LENGTH = 20000;
export const MAX_DESCRIPTION_TEXT_LENGTH = 5000;

const ALLOWED_TAGS = [
  "p", "br", "strong", "b", "em", "i", "u", "s",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "blockquote", "pre", "code",
  "a", "span", "div"
];

const ALLOWED_STYLES: Record<string, Record<string, RegExp[]>> = {
  "*": {
    color: [/^#[0-9a-fA-F]{3,8}$/, /^rgb\(\s*\d{1,3},\s*\d{1,3},\s*\d{1,3}\s*\)$/, /^rgba\(\s*\d{1,3},\s*\d{1,3},\s*\d{1,3},\s*(0|1|0?\.\d+)\s*\)$/],
    "background-color": [/^#[0-9a-fA-F]{3,8}$/, /^rgb\(\s*\d{1,3},\s*\d{1,3},\s*\d{1,3}\s*\)$/, /^rgba\(\s*\d{1,3},\s*\d{1,3},\s*\d{1,3},\s*(0|1|0?\.\d+)\s*\)$/],
    "text-align": [/^(left|right|center|justify)$/],
  },
};

export const sanitizeProductDescription = (input: string): string => {
  const cleaned = sanitizeHtml(input, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ["href", "name", "target", "rel"],
      "*": ["style"],
    },
    allowedStyles: ALLOWED_STYLES,
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => {
        const href = attribs.href ?? "";
        const safeHref = /^(https?:|mailto:)/i.test(href) ? href : "";
        return {
          tagName,
          attribs: {
            ...(safeHref ? { href: safeHref } : {}),
            ...(safeHref.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {}),
          },
        };
      },
    },
  }).trim();

  // collapse empty rich-text artifacts
  const withoutEmpty = cleaned
    .replace(/<p>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "")
    .replace(/<div>(\s|&nbsp;|<br\s*\/?>)*<\/div>/gi, "")
    .trim();
  return withoutEmpty;
};

export const descriptionTextLength = (html: string): number => {
  const text = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length;
};

export const isEffectivelyEmptyDescription = (html: string): boolean => {
  return descriptionTextLength(html) === 0;
};
