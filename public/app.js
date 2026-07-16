const form = document.getElementById("generateForm");
const generateButton = document.getElementById("generateButton");

const progressOverlay = document.getElementById("progressOverlay");
const progressSpinner = document.getElementById("progressSpinner");
const progressHeading = document.getElementById("progressHeading");
const progressSubheading = document.getElementById("progressSubheading");
const progressBar = document.getElementById("progressBar");
const progressPercent = document.getElementById("progressPercent");
const currentStepTitle = document.getElementById("currentStepTitle");
const currentStepMessage = document.getElementById("currentStepMessage");
const stepList = document.getElementById("stepList");
const progressSuccess = document.getElementById("progressSuccess");
const progressError = document.getElementById("progressError");
const closeProgressButton = document.getElementById("closeProgressButton");

let eventSource = null;

const steps = [
  "Starting",
  "Parsing Figma URL",
  "Fetching Figma frame",
  "Downloading frame preview",
  "Extracting styles",
  "Downloading child images",
  "Preparing AI prompt",
  "Generating code",
  "Validating code",
  "Creating ZIP"
];

function renderStepList() {
  stepList.innerHTML = "";

  steps.forEach(function (step, index) {
    const item = document.createElement("div");
    item.className = "step-item";
    item.dataset.stepIndex = String(index + 1);

    const dot = document.createElement("span");
    dot.className = "step-dot";

    const text = document.createElement("span");
    text.textContent = step;

    item.appendChild(dot);
    item.appendChild(text);

    stepList.appendChild(item);
  });
}

function updateStepList(activeStep) {
  const items = stepList.querySelectorAll(".step-item");

  items.forEach(function (item) {
    const stepIndex = Number(item.dataset.stepIndex);

    item.classList.remove("is-active", "is-done");

    if (stepIndex < activeStep) {
      item.classList.add("is-done");
    }

    if (stepIndex === activeStep) {
      item.classList.add("is-active");
    }
  });
}

function openProgressPopup() {
  progressOverlay.classList.add("is-active");
  progressSpinner.classList.remove("is-hidden");
  progressHeading.textContent = "Generating variation ZIP";
  progressSubheading.textContent = "Please keep this page open.";
  progressBar.style.width = "0%";
  progressPercent.textContent = "0%";
  currentStepTitle.textContent = "Starting...";
  currentStepMessage.textContent = "Preparing generation process...";
  progressSuccess.classList.remove("is-active");
  progressError.classList.remove("is-active");
  progressError.textContent = "";
  closeProgressButton.classList.remove("is-active");

  renderStepList();
  updateStepList(1);
}

function updateProgress(eventData) {
  const percent = eventData.percent || 0;
  const step = eventData.step || 1;

  progressBar.style.width = `${percent}%`;
  progressPercent.textContent = `${percent}%`;
  currentStepTitle.textContent = eventData.title || "Processing...";
  currentStepMessage.textContent = eventData.message || "";

  updateStepList(step);

  console.log("Progress update:", {
    step: eventData.step,
    percent: eventData.percent,
    title: eventData.title,
    message: eventData.message,
    type: eventData.type
  });
}

function markCompleted(eventData) {
  progressSpinner.classList.add("is-hidden");
  progressHeading.textContent = "Completed";
  progressSubheading.textContent = "Your ZIP file is ready.";
  progressBar.style.width = "100%";
  progressPercent.textContent = "100%";
  currentStepTitle.textContent = "Completed";
  currentStepMessage.textContent = eventData.message || "ZIP generated successfully.";
  progressSuccess.classList.add("is-active");
  closeProgressButton.classList.add("is-active");

  updateStepList(steps.length + 1);

  generateButton.disabled = false;

  if (eventData.downloadUrl) {
    window.location.href = eventData.downloadUrl;
  }
}

function markFailed(eventData) {
  progressSpinner.classList.add("is-hidden");
  progressHeading.textContent = "Generation failed";
  progressSubheading.textContent = "Please check the error message below.";
  progressError.textContent = eventData.message || "Something went wrong.";
  progressError.classList.add("is-active");
  closeProgressButton.classList.add("is-active");
  generateButton.disabled = false;
}

function startProgressStream(jobId) {
  if (eventSource) {
    eventSource.close();
  }

  eventSource = new EventSource(`/generate/progress/${jobId}`);

  eventSource.onmessage = function (event) {
    const eventData = JSON.parse(event.data);

    if (eventData.type === "progress") {
      updateProgress(eventData);
    }

    if (eventData.type === "completed") {
      updateProgress(eventData);
      markCompleted(eventData);

      eventSource.close();
      eventSource = null;
    }

    if (eventData.type === "error") {
      markFailed(eventData);

      eventSource.close();
      eventSource = null;
    }
  };

  eventSource.onerror = function () {
    markFailed({
      message: "Connection to progress stream was lost."
    });

    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
  };
}

function getSafeFormDataForConsole(formData) {
  const data = {};

  for (const [key, value] of formData.entries()) {
    if (key === "figmaToken") {
      data[key] = value ? "[TOKEN ENTERED - NOT LOGGED]" : "";
    } else {
      data[key] = value;
    }
  }

  return data;
}

form.addEventListener("submit", async function (event) {
  event.preventDefault();

  openProgressPopup();

  generateButton.disabled = true;

  const formData = new FormData(form);

  console.log("Form submitted:", getSafeFormDataForConsole(formData));

  try {
    const response = await fetch("/generate/start", {
      method: "POST",
      body: new URLSearchParams(formData)
    });

    const responseText = await response.text();

    let result;

    try {
      result = JSON.parse(responseText);
    } catch (jsonError) {
      throw new Error(
        "Backend did not return JSON. Raw response starts with: " +
        responseText.slice(0, 120)
      );
    }

    console.log("Generation job started:", result);

    if (!response.ok || !result.success) {
      throw new Error(result.error || "Failed to start generation.");
    }

    startProgressStream(result.jobId);
  } catch (error) {
    console.error("Frontend submit error:", error);

    markFailed({
      message: error.message
    });
  }
});

closeProgressButton.addEventListener("click", function () {
  progressOverlay.classList.remove("is-active");
});