require("dotenv").config();

const crypto = require("crypto");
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

app.use(express.urlencoded({ extended: true, limit: "25mb" }));
app.use(express.json({ limit: "25mb" }));
app.use(express.static(path.join(__dirname, "public")));

const jobs = new Map();

function createJob() {
  const jobId = crypto.randomUUID();

  jobs.set(jobId, {
    jobId,
    status: "running",
    events: [],
    clients: [],
    zipBuffer: null,
    fileName: null,
    error: null,
    createdAt: Date.now()
  });

  return jobId;
}

function getJob(jobId) {
  return jobs.get(jobId);
}

function terminalLog(label, data) {
  console.log(`\n========== ${label} ==========`);
  console.dir(data, {
    depth: null,
    colors: true,
    maxArrayLength: 50
  });
}

function sendProgress(jobId, payload) {
  const job = getJob(jobId);

  if (!job) return;

  const eventPayload = {
    type: payload.type || "progress",
    step: payload.step || 0,
    totalSteps: payload.totalSteps || 10,
    percent: payload.percent || 0,
    title: payload.title || "Processing...",
    message: payload.message || "",
    downloadUrl: payload.downloadUrl || null,
    fileName: payload.fileName || null,
    time: new Date().toISOString()
  };

  job.events.push(eventPayload);

  job.clients.forEach(function (client) {
    client.write(`data: ${JSON.stringify(eventPayload)}\n\n`);
  });
}

function finishJob(jobId) {
  const job = getJob(jobId);

  if (!job) return;

  job.clients.forEach(function (client) {
    client.end();
  });

  job.clients = [];

  setTimeout(function () {
    jobs.delete(jobId);
  }, 10 * 60 * 1000);
}

app.post("/generate/start", function (req, res) {
  const jobId = createJob();

  res.json({
    success: true,
    jobId
  });

  setImmediate(function () {
    runGeneration(jobId, req.body);
  });
});

app.get("/generate/progress/:jobId", function (req, res) {
  const jobId = req.params.jobId;
  const job = getJob(jobId);

  if (!job) {
    res.status(404).json({
      error: "Job not found."
    });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  job.events.forEach(function (eventPayload) {
    res.write(`data: ${JSON.stringify(eventPayload)}\n\n`);
  });

  if (job.status === "completed" || job.status === "failed") {
    res.end();
    return;
  }

  job.clients.push(res);

  req.on("close", function () {
    job.clients = job.clients.filter(function (client) {
      return client !== res;
    });
  });
});

app.get("/generate/download/:jobId", function (req, res) {
  const jobId = req.params.jobId;
  const job = getJob(jobId);

  if (!job) {
    res.status(404).send("Job not found.");
    return;
  }

  if (job.status !== "completed" || !job.zipBuffer) {
    res.status(400).send("ZIP is not ready yet.");
    return;
  }

  res.setHeader("Content-Type", "application/zip");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${job.fileName}"`
  );

  res.send(job.zipBuffer);
});

async function runGeneration(jobId, body) {
  try {
    const totalSteps = 10;

    sendProgress(jobId, {
      step: 1,
      totalSteps,
      percent: 5,
      title: "Starting",
      message: "Reading form input..."
    });

    const {
      figmaToken,
      figmaFrameUrl,
      experimentName,
      variation,
      targetUrl,
      targetSelector
    } = body;

    terminalLog("FORM DATA RECEIVED", {
      figmaToken: figmaToken ? "[TOKEN RECEIVED - NOT LOGGED]" : null,
      figmaFrameUrl,
      experimentName,
      variation,
      targetUrl,
      targetSelector
    });

    if (!figmaToken) throw new Error("Figma token is required.");
    if (!figmaFrameUrl) throw new Error("Figma frame URL is required.");
    if (!experimentName) throw new Error("Experiment name is required.");
    if (!variation) throw new Error("Variation letter is required.");
    if (!targetUrl) throw new Error("Target page URL is required.");
    if (!targetSelector) throw new Error("Target selector is required.");

    const cleanVariation = variation.trim().toUpperCase();
    const experimentSlug = slugify(experimentName);

    terminalLog("EXPERIMENT DATA CREATED", {
      experimentSlug,
      cleanVariation
    });

    sendProgress(jobId, {
      step: 2,
      totalSteps,
      percent: 12,
      title: "Parsing Figma URL",
      message: "Extracting Figma file key and frame node ID..."
    });

    const parsedFigmaUrl = parseFigmaFrameUrl(figmaFrameUrl);
    const { fileKey, nodeId } = parsedFigmaUrl;

    terminalLog("FIGMA URL PARSED", parsedFigmaUrl);

    sendProgress(jobId, {
      step: 3,
      totalSteps,
      percent: 22,
      title: "Fetching Figma frame",
      message: "Getting selected frame and child layer data from Figma..."
    });

    const figmaNodeResponse = await fetchFigmaNode({
      token: figmaToken,
      fileKey,
      nodeId
    });

    terminalLog("FIGMA NODE RESPONSE SUMMARY", {
      responseKeys: Object.keys(figmaNodeResponse || {}),
      nodeIds: Object.keys(figmaNodeResponse.nodes || {})
    });

    const documentNode = figmaNodeResponse.nodes?.[nodeId]?.document;

    if (!documentNode) {
      throw new Error("Selected Figma frame document not found.");
    }

    terminalLog("DOCUMENT NODE EXTRACTED", {
      id: documentNode.id,
      name: documentNode.name,
      type: documentNode.type,
      absoluteBoundingBox: documentNode.absoluteBoundingBox,
      childrenCount: documentNode.children?.length || 0
    });

    sendProgress(jobId, {
      step: 4,
      totalSteps,
      percent: 35,
      title: "Downloading frame preview",
      message: "Exporting the selected Figma frame as preview image..."
    });

    const frameImageUrl = await fetchFigmaFrameImageUrl({
      token: figmaToken,
      fileKey,
      nodeId
    });

    const frameImageBuffer = await downloadImageBuffer(frameImageUrl);

    terminalLog("FRAME IMAGE DOWNLOADED", {
      frameImageUrl,
      imageSizeBytes: frameImageBuffer.length,
      imageSizeKB: Math.round(frameImageBuffer.length / 1024)
    });

    sendProgress(jobId, {
      step: 5,
      totalSteps,
      percent: 48,
      title: "Extracting styles",
      message: "Reading text, colors, spacing, layout, and image references..."
    });

    const figmaStyleData = extractFigmaStyleData(documentNode);

    terminalLog("FIGMA STYLE DATA EXTRACTED", {
      frame: figmaStyleData.frame,
      totalNodes: figmaStyleData.nodes.length,
      totalImageAssets: figmaStyleData.imageAssets?.length || 0,
      imageAssets: figmaStyleData.imageAssets || [],
      firstFiveNodes: figmaStyleData.nodes.slice(0, 5)
    });

    sendProgress(jobId, {
      step: 6,
      totalSteps,
      percent: 58,
      title: "Downloading child images",
      message: "Checking child layers and saving image assets..."
    });

    const imageFillMap = await fetchFigmaImageFillMap({
      token: figmaToken,
      fileKey
    });

    const childAssetFiles = [];

    for (const asset of figmaStyleData.imageAssets || []) {
      const imageUrl = imageFillMap[asset.imageRef];

      if (!imageUrl) {
        terminalLog("CHILD IMAGE SKIPPED", {
          asset,
          reason: "No image URL found for imageRef"
        });

        continue;
      }

      const buffer = await downloadImageBuffer(imageUrl);

      childAssetFiles.push({
        fileName: asset.fileName,
        buffer
      });

      terminalLog("CHILD IMAGE DOWNLOADED", {
        fileName: asset.fileName,
        imageRef: asset.imageRef,
        imageSizeBytes: buffer.length,
        imageSizeKB: Math.round(buffer.length / 1024)
      });
    }

    terminalLog("CHILD ASSET FILES PREPARED", {
      totalChildAssetFiles: childAssetFiles.length,
      childAssetFiles: childAssetFiles.map(function (asset) {
        return {
          fileName: asset.fileName,
          imageSizeBytes: asset.buffer.length,
          imageSizeKB: Math.round(asset.buffer.length / 1024)
        };
      })
    });

    sendProgress(jobId, {
      step: 7,
      totalSteps,
      percent: 68,
      title: "Preparing AI prompt",
      message: "Preparing Figma data and assets for Gemini..."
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

    const prompt = buildGeminiPrompt(generationInput);

    terminalLog("GEMINI PROMPT CREATED", {
      promptLength: prompt.length,
      promptPreview: prompt.slice(0, 1000)
    });

    sendProgress(jobId, {
      step: 8,
      totalSteps,
      percent: 78,
      title: "Generating code",
      message: "Gemini is generating variation.js and variation.css..."
    });

    const geminiResponse = await generateVariationCodeWithGemini({
      prompt,
      imageBuffer: frameImageBuffer,
      mimeType: "image/png"
    });

    terminalLog("GEMINI RESPONSE RECEIVED", {
      responseLength: geminiResponse.length,
      responsePreview: geminiResponse.slice(0, 1000)
    });

    sendProgress(jobId, {
      step: 9,
      totalSteps,
      percent: 88,
      title: "Validating code",
      message: "Checking generated JavaScript and CSS..."
    });

    const generatedCode = validateGeminiCode(geminiResponse, {
      targetSelector,
      experimentSlug,
      variation: cleanVariation
    });

    terminalLog("GENERATED CODE VALIDATED", {
      variationJSLength: generatedCode.variationJS.length,
      variationCSSLength: generatedCode.variationCSS.length
    });

    sendProgress(jobId, {
      step: 10,
      totalSteps,
      percent: 96,
      title: "Creating ZIP",
      message: "Packaging variation files and assets..."
    });

    const zipBuffer = await buildVariationZip({
      experimentSlug,
      variation: cleanVariation,
      targetUrl,
      variationJS: generatedCode.variationJS,
      variationCSS: generatedCode.variationCSS,
      figmaStyleData,
      frameImageBuffer,
      childAssetFiles
    });

    terminalLog("ZIP CREATED", {
      zipSizeBytes: zipBuffer.length,
      zipSizeKB: Math.round(zipBuffer.length / 1024)
    });

    const job = getJob(jobId);

    job.status = "completed";
    job.zipBuffer = zipBuffer;
    job.fileName = `${experimentSlug}.zip`;

    sendProgress(jobId, {
      type: "completed",
      step: totalSteps,
      totalSteps,
      percent: 100,
      title: "Completed",
      message: "ZIP generated successfully. Download will start now.",
      downloadUrl: `/generate/download/${jobId}`,
      fileName: job.fileName
    });

    finishJob(jobId);
  } catch (error) {
    const job = getJob(jobId);

    if (job) {
      job.status = "failed";
      job.error = error.message;
    }

    terminalLog("GENERATION FAILED", {
      message: error.message,
      stack: error.stack
    });

    sendProgress(jobId, {
      type: "error",
      step: 0,
      totalSteps: 10,
      percent: 100,
      title: "Failed",
      message: error.message
    });

    finishJob(jobId);
  }
}

const PORT = process.env.PORT || 3000;

app.listen(PORT, function () {
  console.log(`Server running at http://localhost:${PORT}`);
});