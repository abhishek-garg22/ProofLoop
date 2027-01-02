const MAX_TERMS = 5;

// Makes user text safe to use inside a regular expression (so "c++" or "(" are plain text).
export const escapeRegex = (text) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Every word must match in at least one of the fields (case-insensitive, partial matches).
// At most MAX_TERMS distinct words are used.
export const buildTextFilter = (search, fields) => {
  const terms = [...new Set(search.split(/\s+/).filter(Boolean))].slice(
    0,
    MAX_TERMS,
  );

  if (terms.length === 0) return {};

  return {
    $and: terms.map((term) => ({
      $or: fields.map((field) => ({
        [field]: { $regex: escapeRegex(term), $options: "i" },
      })),
    })),
  };
};
