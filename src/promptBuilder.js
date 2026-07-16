function buildGeminiPrompt(input) {
	console.log(">> Building Gemini prompt with input");
  const {
    experimentName,
    experimentSlug,
    variation,
    targetUrl,
    targetSelector,
    figmaFrameUrl,
    figmaStyleData
  } = input;

	const boilerPlate = `
		(function () {
			try {
				/* main variables */
				var debug = 1;
				var variation_name = "Variation Name";

				/* all Pure helper functions */

				function waitForElement(selector, trigger, delayInterval = 50, delayTimeout = 15000) {
					var interval = setInterval(function () {
						if (document && document.querySelector(selector) && document.querySelectorAll(selector).length > 0) {
							clearInterval(interval);
							trigger();
						}
					}, delayInterval);
					setTimeout(function () {
						clearInterval(interval);
					}, delayTimeout);
				}

				/* Variation functions */

				/* Variation Init */
				function init() {
					/* start your code here */
					// Your logic here
					if (debug) console.log(variation_name + " initialized");
				}

				/* Initialise variation */
				waitForElement("body", init, 50, 15000);
			} catch (e) {
				if (debug) console.log(e, "error in Test " + variation_name);
			}
		})();
	`;

  return `
	You are an expert frontend developer who writes A/B testing variation code.

	Your task:
	Generate A/B test variation files from the provided Figma frame image and extracted Figma CSS-like JSON.

	Return ONLY valid JSON.
	Do not include markdown.
	Do not include explanations.
	Do not wrap output in code fences.

	Required JSON format:
	{
		"variationJS": "string",
		"variationCSS": "string"
	}

	Project context:
	- Boilerplate variation.js code: ${boilerPlate}
	- Experiment name: ${experimentName}
	- Experiment slug: ${experimentSlug}
	- Variation: ${variation}
	- Target URL: ${targetUrl}
	- Target selector: ${targetSelector}
	- Figma frame URL: ${figmaFrameUrl}

	Required output style:
	- Follow the boilerplate structure for variation.js.
	- Match a typical A/B testing ZIP format.
	- Wait for this selector: ${targetSelector}
	- Add a body class: ${experimentSlug}
	- Prevent duplicate injection by adding guard conditions.
	- Add guard conditions to avoid errors if the target element or variable is missing.
	- Hide or replace the target element safely.
	- Insert the variation HTML near/inside the target selector.
	- Use semantic class names with the prefix: ${experimentSlug}
	- Do not use external libraries.
	- Complex sections should be broken into smaller functions.
	- Write code for complex sections such as slider sections with proper event handling.
	- Do not include comments that say "AI generated".

	CSS requirements:
	- variation.css must be scoped under: html body.${experimentSlug}
	- Use extracted Figma styles as much as possible.
	- Use responsive CSS.
	- Add mobile breakpoint at max-width: 767px.
	- Avoid affecting unrelated page elements.
	- Keep CSS readable and production-friendly.

	Important:
	- Figma does not provide direct CSS. The JSON below is converted from Figma node properties.
	- Use the screenshot image as visual guidance.
	- Use the extracted JSON as the source for text, styles, spacing, and layout.
	- Do not include the Figma token.
	- Do not include v${variation}.json. The app creates that separately.
	- Only return variationJS and variationCSS.

	Extracted Figma style data:
	${JSON.stringify(figmaStyleData, null, 2)}
	`;
}

module.exports = {
  buildGeminiPrompt
};