const JSZip = require("jszip");

async function buildVariationZip({
  experimentSlug,
  variation,
  targetUrl,
  variationJS,
  variationCSS,
  figmaStyleData,
  frameImageBuffer,
  childAssetFiles = []
}) {
  console.log(">> Building variation zip");
  const zip = new JSZip();

  const root = zip.folder(experimentSlug);
  const variationFolderName = `variation${variation}`;

  root.file(
    "figma-node-styles.json",
    JSON.stringify(figmaStyleData, null, 2)
  );

  root.file(`v${variation}.json`, generateVariationJson({
    variation,
    targetUrl
  }));

  const variationFolder = root.folder(variationFolderName);

  variationFolder.file("variation.css", variationCSS);
  variationFolder.file("variation.js", variationJS);

  const assetsFolder = root.folder("shared").folder("assets");

  if (frameImageBuffer) {
    assetsFolder.file("frame-preview.png", frameImageBuffer);
  }

  childAssetFiles.forEach(function (asset) {
    assetsFolder.file(asset.fileName, asset.buffer);
  });

  return zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE"
  });
}

function generateVariationJson({ variation, targetUrl }) {
  console.log(">> Generating variation JSON");
  const data = {
    files: [
      `./variation${variation}/variation.css`,
      `./variation${variation}/variation.js`
    ],
    urls: [
      targetUrl
    ]
  };

  return JSON.stringify(data, null, "\t");
}

module.exports = {
  buildVariationZip
};