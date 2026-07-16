async function fetchFigmaNode({ token, fileKey, nodeId }) {
  console.log(">> Fetching Figma node");
  const endpoint = `https://api.figma.com/v1/files/${fileKey}/nodes?ids=${encodeURIComponent(nodeId)}`;

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      "X-Figma-Token": token
    }
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Figma node fetch failed: ${response.status} ${errorText}`);
  }

  return response.json();
}

async function fetchFigmaFrameImageUrl({ token, fileKey, nodeId }) {
  console.log(">> Fetching Figma frame image URL");
  const endpoint = `https://api.figma.com/v1/images/${fileKey}?ids=${encodeURIComponent(nodeId)}&format=png&scale=1`;

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      "X-Figma-Token": token
    }
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Figma frame image export failed: ${response.status} ${errorText}`);
  }

  const data = await response.json();
  const imageUrl = data.images?.[nodeId];

  if (!imageUrl) {
    throw new Error("Figma did not return an image URL for this frame.");
  }

  return imageUrl;
}

async function fetchFigmaImageFillMap({ token, fileKey }) {
  console.log(">> Fetching Figma image fill map");
  const endpoint = `https://api.figma.com/v1/files/${fileKey}/images`;

  const response = await fetch(endpoint, {
    method: "GET",
    headers: {
      "X-Figma-Token": token
    }
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Figma image fill fetch failed: ${response.status} ${errorText}`);
  }

  const data = await response.json();

  return data.meta?.images || data.images || {};
}

async function downloadImageBuffer(imageUrl) {
  console.log(">> Downloading image buffer");
  const response = await fetch(imageUrl);

  if (!response.ok) {
    throw new Error(`Could not download image: ${response.status}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

module.exports = {
  fetchFigmaNode,
  fetchFigmaFrameImageUrl,
  fetchFigmaImageFillMap,
  downloadImageBuffer
};