async function generateVariationCodeWithGemini({ prompt, imageBuffer, mimeType = "image/png" }) {
  console.log(">> Generating variation code with Gemini");
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

  if (!apiKey) {
    throw new Error("Missing GEMINI_API_KEY in .env file.");
  }

  const parts = [];

  if (imageBuffer) {
    parts.push({
      inlineData: {
        mimeType,
        data: imageBuffer.toString("base64")
      }
    });
  }

  parts.push({
    text: prompt
  });

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts
        }
      ],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: "application/json"
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API failed: ${response.status} ${errorText}`);
  }

  const data = await response.json();

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return text;
}

module.exports = {
  generateVariationCodeWithGemini
};