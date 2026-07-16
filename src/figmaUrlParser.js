function parseFigmaFrameUrl(figmaUrl) {
  console.log(">> Parsing Figma frame URL");
  if (!figmaUrl) {
    throw new Error("Figma URL is required.");
  }

  let url;

  try {
    url = new URL(figmaUrl);
  } catch {
    throw new Error("Invalid Figma URL.");
  }

  const fileKeyMatch = figmaUrl.match(/figma\.com\/(?:file|design)\/([^/]+)/);

  if (!fileKeyMatch) {
    throw new Error("Could not extract Figma file key.");
  }

  const fileKey = fileKeyMatch[1];

  let nodeId = url.searchParams.get("node-id");

  if (!nodeId) {
    throw new Error("Could not extract node-id from Figma frame link.");
  }

  nodeId = decodeURIComponent(nodeId).replace(/-/g, ":");

  return {
    fileKey,
    nodeId
  };
}

function slugify(value) {
  console.log(">> Slugifying value");
  const slug = String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "figma-ab-test";
}

module.exports = {
  parseFigmaFrameUrl,
  slugify
};