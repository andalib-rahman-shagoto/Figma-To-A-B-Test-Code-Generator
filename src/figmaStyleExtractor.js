function extractFigmaStyleData(documentNode) {
  console.log(">> Extracting Figma style data from document node");
  if (!documentNode) {
    throw new Error("Missing Figma document node.");
  }

  const frameBox = documentNode.absoluteBoundingBox || {
    x: 0,
    y: 0,
    width: 0,
    height: 0
  };

  const allNodes = flattenNodes(documentNode);

  const nodes = allNodes
    .filter(function (node) {
      return node.id !== documentNode.id && node.visible !== false;
    })
    .map(function (node, index) {
      return extractNodeData(node, frameBox, index);
    })
    .filter(Boolean);

  const imageAssets = extractImageAssets(documentNode);

  return {
    frame: {
      id: documentNode.id,
      name: documentNode.name || "Selected Figma Frame",
      type: documentNode.type,
      width: round(frameBox.width),
      height: round(frameBox.height),
      background: getSolidFill(documentNode),
      css: extractNodeCss(documentNode, frameBox, true)
    },
    nodes,
    imageAssets
  };
}

function extractImageAssets(documentNode) {
  console.log(">> Extracting image assets from document node");
  const allNodes = flattenNodes(documentNode).filter(function (node) {
    return node.visible !== false;
  });

  const found = [];

  allNodes.forEach(function (node) {
    const fills = Array.isArray(node.fills) ? node.fills : [];

    fills.forEach(function (fill, fillIndex) {
      if (fill.type === "IMAGE" && fill.imageRef) {
        found.push({
          nodeId: node.id,
          nodeName: node.name || "image",
          imageRef: fill.imageRef,
          fileName: makeAssetFileName(node.name || "image", node.id, fillIndex)
        });
      }
    });
  });

  const deduped = [];
  const seen = new Set();

  found.forEach(function (item) {
    if (!seen.has(item.imageRef)) {
      seen.add(item.imageRef);
      deduped.push(item);
    }
  });

  return deduped;
}

function makeAssetFileName(nodeName, nodeId, fillIndex) {
  console.log(">> Generating asset file name for node");
  const safeName = String(nodeName || "image")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const safeId = String(nodeId || "node")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-");

  return `${safeName || "image"}-${safeId}-${fillIndex + 1}.png`;
}

function flattenNodes(node, result = []) {
  if (!node) return result;

  result.push(node);

  if (node.children && Array.isArray(node.children)) {
    node.children.forEach(function (child) {
      flattenNodes(child, result);
    });
  }

  return result;
}

function extractNodeData(node, frameBox, index) {
  console.log(">> Extracting node data for node");
  const supportedTypes = [
    "TEXT",
    "RECTANGLE",
    "ELLIPSE",
    "FRAME",
    "GROUP",
    "INSTANCE",
    "COMPONENT",
    "VECTOR",
    "LINE",
    "BOOLEAN_OPERATION"
  ];

  if (!supportedTypes.includes(node.type)) {
    return null;
  }

  return {
    index,
    id: node.id,
    name: node.name || "",
    type: node.type,
    text: node.type === "TEXT" ? node.characters || "" : undefined,
    css: extractNodeCss(node, frameBox, false),
    childrenCount: Array.isArray(node.children) ? node.children.length : 0
  };
}

function extractNodeCss(node, frameBox, isFrameRoot) {
  console.log(">> Extracting CSS for node");
  const box = node.absoluteBoundingBox || {};
  const relative = getRelativeBox(box, frameBox);

  const css = {};

  if (box.width != null) css.width = `${round(box.width)}px`;
  if (box.height != null) css.height = `${round(box.height)}px`;

  if (!isFrameRoot && relative) {
    css.position = "absolute";
    css.left = `${relative.left}%`;
    css.top = `${relative.top}%`;
    css.widthPercent = `${relative.width}%`;
    css.heightPercent = `${relative.height}%`;
  }

  const fill = getSolidFill(node);
  if (fill) {
    if (node.type === "TEXT") {
      css.color = fill;
    } else {
      css.background = fill;
    }
  }

  const stroke = getStroke(node);
  if (stroke) css.border = stroke;

  if (node.cornerRadius != null) {
    css.borderRadius = `${round(node.cornerRadius)}px`;
  }

  if (node.type === "ELLIPSE") {
    css.borderRadius = "50%";
  }

  if (node.opacity != null && node.opacity !== 1) {
    css.opacity = round(node.opacity);
  }

  if (node.effects && Array.isArray(node.effects)) {
    const shadow = getShadow(node.effects);
    if (shadow) css.boxShadow = shadow;
  }

  if (node.type === "TEXT") {
    Object.assign(css, extractTextCss(node));
  }

  if (node.layoutMode) {
    Object.assign(css, extractLayoutCss(node));
  }

  return css;
}

function extractTextCss(node) {
  console.log(">> Extracting text CSS for node");
  const style = node.style || {};
  const css = {};

  if (style.fontFamily) css.fontFamily = style.fontFamily;
  if (style.fontSize != null) css.fontSize = `${round(style.fontSize)}px`;
  if (style.fontWeight != null) css.fontWeight = style.fontWeight;
  if (style.lineHeightPx != null) css.lineHeight = `${round(style.lineHeightPx)}px`;
  if (style.letterSpacing != null) css.letterSpacing = `${round(style.letterSpacing)}px`;

  if (style.textAlignHorizontal) {
    css.textAlign = String(style.textAlignHorizontal).toLowerCase();
  }

  if (style.textCase === "UPPER") {
    css.textTransform = "uppercase";
  }

  return css;
}

function extractLayoutCss(node) {
  console.log(">> Extracting layout CSS for node");
  const css = {};

  css.display = "flex";

  if (node.layoutMode === "HORIZONTAL") {
    css.flexDirection = "row";
  }

  if (node.layoutMode === "VERTICAL") {
    css.flexDirection = "column";
  }

  if (node.itemSpacing != null) {
    css.gap = `${round(node.itemSpacing)}px`;
  }

  const paddingTop = node.paddingTop || 0;
  const paddingRight = node.paddingRight || 0;
  const paddingBottom = node.paddingBottom || 0;
  const paddingLeft = node.paddingLeft || 0;

  if (paddingTop || paddingRight || paddingBottom || paddingLeft) {
    css.padding = `${round(paddingTop)}px ${round(paddingRight)}px ${round(paddingBottom)}px ${round(paddingLeft)}px`;
  }

  if (node.primaryAxisAlignItems) {
    css.justifyContent = mapFigmaAxisAlign(node.primaryAxisAlignItems);
  }

  if (node.counterAxisAlignItems) {
    css.alignItems = mapFigmaAxisAlign(node.counterAxisAlignItems);
  }

  return css;
}

function mapFigmaAxisAlign(value) {
  console.log(">> Mapping Figma axis align value to CSS");
  const map = {
    MIN: "flex-start",
    CENTER: "center",
    MAX: "flex-end",
    SPACE_BETWEEN: "space-between"
  };

  return map[value] || "flex-start";
}

function getRelativeBox(box, frameBox) {
  console.log(">> Calculating relative box position and size");
  if (!box || !frameBox || !frameBox.width || !frameBox.height) {
    return null;
  }

  return {
    left: round(((box.x - frameBox.x) / frameBox.width) * 100),
    top: round(((box.y - frameBox.y) / frameBox.height) * 100),
    width: round((box.width / frameBox.width) * 100),
    height: round((box.height / frameBox.height) * 100)
  };
}

function getSolidFill(node) {
  console.log(">> Getting solid fill color for node");
  if (!node.fills || !Array.isArray(node.fills)) {
    return null;
  }

  const fill = node.fills.find(function (item) {
    return item.type === "SOLID" && item.visible !== false && item.color;
  });

  if (!fill) return null;

  return rgbaToCss(fill.color, fill.opacity ?? 1);
}

function getStroke(node) {
  console.log(">> Getting stroke for node");
  if (!node.strokes || !Array.isArray(node.strokes)) {
    return null;
  }

  const stroke = node.strokes.find(function (item) {
    return item.type === "SOLID" && item.visible !== false && item.color;
  });

  if (!stroke) return null;

  const color = rgbaToCss(stroke.color, stroke.opacity ?? 1);
  const weight = node.strokeWeight || 1;

  return `${round(weight)}px solid ${color}`;
}

function getShadow(effects) {
  console.log(">> Getting shadow effect for node");
  const shadow = effects.find(function (effect) {
    return effect.type === "DROP_SHADOW" && effect.visible !== false;
  });

  if (!shadow) return null;

  const x = shadow.offset?.x || 0;
  const y = shadow.offset?.y || 0;
  const blur = shadow.radius || 0;
  const color = rgbaToCss(shadow.color, shadow.color?.a ?? 1);

  return `${round(x)}px ${round(y)}px ${round(blur)}px ${color}`;
}

function rgbaToCss(color, opacity = 1) {
  console.log(">> Converting RGBA to CSS color");
  if (!color) return null;

  const r = Math.round((color.r || 0) * 255);
  const g = Math.round((color.g || 0) * 255);
  const b = Math.round((color.b || 0) * 255);
  const a = color.a != null ? color.a : opacity;

  return `rgba(${r}, ${g}, ${b}, ${round(a)})`;
}

function round(value) {
  console.log(">> Rounding value to two decimal places");
  if (value == null || Number.isNaN(Number(value))) return value;
  return Math.round(Number(value) * 100) / 100;
}

module.exports = {
  extractFigmaStyleData
};