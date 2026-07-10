require("dotenv").config();

const express = require("express");
const path = require("path");

const { parseFigmaFrameUrl, slugify } = require("./src/figmaUrlParser");

const {
  fetchFigmaNode,
  fetchFigmaFrameImageUrl,
  fetchFigmaImageFillMap,
  downloadImageBuffer
} = require("./src/figmaClient");

const { extractFigmaStyleData } = require("./src/figmaStyleExtractor");
const { buildGeminiPrompt } = require("./src/promptBuilder");
const { generateVariationCodeWithGemini } = require("./src/geminiClient");
const { validateGeminiCode } = require("./src/codeValidator");
const { buildVariationZip } = require("./src/zipBuilder");

const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function logData(label, data) {
  console.log(`\n========== ${label} ==========`);
}

app.post("/generate", async function (req, res) {
  try {
    console.log("\n\n========== REQUEST START ==========");

    const {
      figmaToken,
      figmaFrameUrl,
      experimentName,
      variation,
      targetUrl,
      targetSelector
    } = req.body;

    logData("1. FORM DATA FROM public/index.html TO server.js", {
      figmaToken: figmaToken ? "[TOKEN RECEIVED - NOT LOGGED]" : null,
      figmaFrameUrl,
      experimentName,
      variation,
      targetUrl,
      targetSelector
    });

    const cleanVariation = variation.trim().toUpperCase();
    const experimentSlug = slugify(experimentName);

    logData("2. EXPERIMENT DATA CREATED IN server.js", {
      experimentName,
      experimentSlug,
      variation,
      cleanVariation,
      targetUrl,
      targetSelector
    });

    const parsedFigmaUrl = parseFigmaFrameUrl(figmaFrameUrl);

    logData("3. DATA RETURNED FROM parseFigmaFrameUrl()", parsedFigmaUrl);

    const { fileKey, nodeId } = parsedFigmaUrl;

    logData("4. DATA SENT FROM server.js TO fetchFigmaNode()", {
      token: "[TOKEN SENT TO FIGMA API - NOT LOGGED]",
      fileKey,
      nodeId
    });

    const figmaNodeResponse = await fetchFigmaNode({
      token: figmaToken,
      fileKey,
      nodeId
    });

    logData("5. DATA RETURNED FROM fetchFigmaNode()", {
      responseKeys: Object.keys(figmaNodeResponse || {}),
      nodeIds: Object.keys(figmaNodeResponse.nodes || {}),
      rawResponse: figmaNodeResponse
    });

    const documentNode = figmaNodeResponse.nodes?.[nodeId]?.document;

    if (!documentNode) {
      throw new Error("Selected Figma frame document not found.");
    }

    logData("6. DOCUMENT NODE EXTRACTED FROM FIGMA RESPONSE", {
      id: documentNode.id,
      name: documentNode.name,
      type: documentNode.type,
      absoluteBoundingBox: documentNode.absoluteBoundingBox,
      childrenCount: documentNode.children?.length || 0,
      documentNode
    });

    logData("7. DATA SENT FROM server.js TO fetchFigmaFrameImageUrl()", {
      token: "[TOKEN SENT TO FIGMA IMAGE API - NOT LOGGED]",
      fileKey,
      nodeId
    });

    const frameImageUrl = await fetchFigmaFrameImageUrl({
      token: figmaToken,
      fileKey,
      nodeId
    });

    logData("8. IMAGE URL RETURNED FROM fetchFigmaFrameImageUrl()", {
      frameImageUrl
    });

    const frameImageBuffer = await downloadImageBuffer(frameImageUrl);

    logData("9. FRAME IMAGE BUFFER RETURNED FROM downloadImageBuffer()", {
      bufferType: "Buffer",
      imageSizeBytes: frameImageBuffer.length,
      imageSizeKB: Math.round(frameImageBuffer.length / 1024)
    });

    logData("10. DATA SENT FROM server.js TO extractFigmaStyleData()", {
      documentNode
    });

    const figmaStyleData = extractFigmaStyleData(documentNode);

    logData("11. DATA RETURNED FROM extractFigmaStyleData()", {
      frame: figmaStyleData.frame,
      totalNodes: figmaStyleData.nodes.length,
      totalImageAssets: figmaStyleData.imageAssets?.length || 0,
      imageAssets: figmaStyleData.imageAssets || [],
      firstFiveNodes: figmaStyleData.nodes.slice(0, 5),
      figmaStyleData
    });

    logData("12. DATA SENT FROM server.js TO fetchFigmaImageFillMap()", {
      token: "[TOKEN SENT TO FIGMA IMAGE FILL API - NOT LOGGED]",
      fileKey
    });

    const imageFillMap = await fetchFigmaImageFillMap({
      token: figmaToken,
      fileKey
    });

    logData("13. DATA RETURNED FROM fetchFigmaImageFillMap()", {
      totalImageRefs: Object.keys(imageFillMap || {}).length,
      imageFillMap
    });

    const childAssetFiles = [];

    for (const asset of figmaStyleData.imageAssets || []) {
      const imageUrl = imageFillMap[asset.imageRef];

      logData("14. CHILD IMAGE ASSET MATCH CHECK", {
        asset,
        imageUrl
      });

      if (!imageUrl) {
        console.log(`No image URL found for imageRef: ${asset.imageRef}`);
        continue;
      }

      const buffer = await downloadImageBuffer(imageUrl);

      const childAsset = {
        fileName: asset.fileName,
        buffer
      };

      childAssetFiles.push(childAsset);

      logData("15. CHILD IMAGE DOWNLOADED", {
        fileName: asset.fileName,
        imageRef: asset.imageRef,
        imageUrl,
        imageSizeBytes: buffer.length,
        imageSizeKB: Math.round(buffer.length / 1024)
      });
    }

    logData("16. FINAL CHILD ASSET FILES SENT TO ZIP BUILDER LATER", {
      totalChildAssetFiles: childAssetFiles.length,
      files: childAssetFiles.map(function (asset) {
        return {
          fileName: asset.fileName,
          imageSizeBytes: asset.buffer.length,
          imageSizeKB: Math.round(asset.buffer.length / 1024)
        };
      })
    });

    const generationInput = {
      figmaFrameUrl,
      experimentName,
      experimentSlug,
      variation: cleanVariation,
      targetUrl,
      targetSelector,
      fileKey,
      nodeId,
      figmaStyleData
    };

    logData("17. DATA SENT FROM server.js TO buildGeminiPrompt()", {
      generationInput
    });

    const prompt = buildGeminiPrompt(generationInput);

    logData("18. PROMPT RETURNED FROM buildGeminiPrompt()", {
      prompt
    });

    logData("19. DATA SENT FROM server.js TO generateVariationCodeWithGemini()", {
      prompt,
      imageBuffer: {
        bufferType: "Buffer",
        imageSizeBytes: frameImageBuffer.length,
        imageSizeKB: Math.round(frameImageBuffer.length / 1024)
      },
      mimeType: "image/png"
    });

    const geminiResponse = await generateVariationCodeWithGemini({
      prompt,
      imageBuffer: frameImageBuffer,
      mimeType: "image/png"
    });

    logData("20. DATA RETURNED FROM generateVariationCodeWithGemini()", {
      geminiResponse
    });

    logData("21. DATA SENT FROM server.js TO validateGeminiCode()", {
      rawGeminiResponse: geminiResponse,
      options: {
        targetSelector,
        experimentSlug,
        variation: cleanVariation
      }
    });

    const generatedCode = validateGeminiCode(geminiResponse, {
      targetSelector,
      experimentSlug,
      variation: cleanVariation
    });

    logData("22. DATA RETURNED FROM validateGeminiCode()", {
      variationJS: generatedCode.variationJS,
      variationCSS: generatedCode.variationCSS
    });

    logData("23. DATA SENT FROM server.js TO buildVariationZip()", {
      experimentSlug,
      variation: cleanVariation,
      targetUrl,
      variationJS: generatedCode.variationJS,
      variationCSS: generatedCode.variationCSS,
      frameImageBuffer: {
        bufferType: "Buffer",
        imageSizeBytes: frameImageBuffer.length,
        imageSizeKB: Math.round(frameImageBuffer.length / 1024)
      },
      childAssetFiles: childAssetFiles.map(function (asset) {
        return {
          fileName: asset.fileName,
          imageSizeBytes: asset.buffer.length,
          imageSizeKB: Math.round(asset.buffer.length / 1024)
        };
      })
    });

    const zipBuffer = await buildVariationZip({
      experimentSlug,
      variation: cleanVariation,
      targetUrl,
      variationJS: generatedCode.variationJS,
      variationCSS: generatedCode.variationCSS,
      frameImageBuffer,
      childAssetFiles
    });

    logData("24. DATA RETURNED FROM buildVariationZip()", {
      zipBufferType: "Buffer",
      zipSizeBytes: zipBuffer.length,
      zipSizeKB: Math.round(zipBuffer.length / 1024)
    });

    console.log("\n========== REQUEST COMPLETED ==========\n");

    res.setHeader("Content-Type", "application/zip");

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${experimentSlug}.zip"`
    );

    res.send(zipBuffer);
  } catch (error) {
    console.log("\n========== ERROR ==========");
    console.error(error);

    res.status(500).send({
      error: error.message
    });
  }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, function () {
  console.log(`Server running at http://localhost:${PORT}`);
});