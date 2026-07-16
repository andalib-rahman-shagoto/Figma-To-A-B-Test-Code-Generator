function validateGeminiCode(rawGeminiResponse, options) {
  console.log(">> Validating Gemini code");
  const cleanResponse = stripCodeFences(rawGeminiResponse);

  let parsed;

  try {
    parsed = JSON.parse(cleanResponse);
  } catch (error) {
    throw new Error("Gemini response was not valid JSON.");
  }

  if (!parsed.variationJS || typeof parsed.variationJS !== "string") {
    throw new Error("Gemini response is missing variationJS.");
  }

  if (!parsed.variationCSS || typeof parsed.variationCSS !== "string") {
    throw new Error("Gemini response is missing variationCSS.");
  }

  const variationJS = stripCodeFences(parsed.variationJS).trim();
  const variationCSS = stripCodeFences(parsed.variationCSS).trim();

  if (!variationJS.includes("waitForElement")) {
    throw new Error("variation.js must include waitForElement.");
  }

  if (!variationJS.includes(options.targetSelector)) {
    throw new Error("variation.js must include the target selector.");
  }

  if (!variationCSS.includes(`body.${options.experimentSlug}`)) {
    throw new Error(`variation.css must be scoped with body.${options.experimentSlug}.`);
  }

  return {
    variationJS,
    variationCSS
  };
}

function stripCodeFences(value) {
  console.log(">> Stripping code fences from value");
  return String(value || "")
    .replace(/^```(?:json|js|javascript|css)?/i, "")
    .replace(/```$/i, "")
    .trim();
}

module.exports = {
  validateGeminiCode
};