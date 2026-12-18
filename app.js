"use strict";

const form = document.querySelector("#generator-form");
const urlInput = document.querySelector("#url-input");
const qrImage = document.querySelector("#qr-image");
const qrPlaceholder = document.querySelector("#qr-placeholder");
const previewSubtitle = document.querySelector("#preview-subtitle");
const statusMessage = document.querySelector("#status-message");
const downloadPngButton = document.querySelector("#download-png");
const downloadSvgButton = document.querySelector("#download-svg");
const copyUrlButton = document.querySelector("#copy-url");
const clearButton = document.querySelector("#clear-button");

let generatedUrl = "";
let pngDataUrl = "";
let svgMarkup = "";

function showMessage(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = `status-message ${type || ""}`.trim();
}

function getNormalizedUrl(value) {
  const trimmedValue = value.trim();
  if (!trimmedValue) {
    throw new Error("Please enter a URL to generate a QR code.");
  }

  const candidate = /^[a-z][a-z\d+.-]*:/i.test(trimmedValue)
    ? trimmedValue
    : `https://${trimmedValue}`;

  let parsedUrl;
  try {
    parsedUrl = new URL(candidate);
  } catch {
    throw new Error("That doesn't look like a valid URL. Check it and try again.");
  }

  if (
    !["http:", "https:"].includes(parsedUrl.protocol) ||
    !parsedUrl.hostname ||
    (parsedUrl.hostname !== "localhost" && !parsedUrl.hostname.includes("."))
  ) {
    throw new Error("Enter a valid website address using http:// or https://.");
  }

  return parsedUrl.href;
}

async function setGeneratedQr(url) {
  const qr = qrcode(0, "H");
  qr.addData(url);
  qr.make();

  svgMarkup = qr.createSvgTag({
    cellSize: 8,
    margin: 32,
    title: "QR code",
    alt: { text: `QR code for ${url}` }
  });
  pngDataUrl = await createPngDataUrl(svgMarkup, qr.getModuleCount() * 8 + 64);
  generatedUrl = url;

  qrImage.src = pngDataUrl;
  qrImage.hidden = false;
  qrPlaceholder.hidden = true;
  previewSubtitle.textContent = "Ready to scan and share";
  downloadPngButton.disabled = false;
  downloadSvgButton.disabled = false;
  copyUrlButton.disabled = false;
  showMessage("QR code generated successfully.", "success");
}

async function createPngDataUrl(svg, size) {
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const image = new Image();

  try {
    image.src = objectUrl;
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Your browser couldn't prepare the PNG image.");
    }

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, size, size);
    context.drawImage(image, 0, 0, size, size);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function triggerDownload(href, filename) {
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
}

function downloadSvg() {
  const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  triggerDownload(objectUrl, "qr-code.svg");
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const temporaryInput = document.createElement("textarea");
  temporaryInput.value = text;
  temporaryInput.setAttribute("readonly", "");
  temporaryInput.style.position = "fixed";
  temporaryInput.style.opacity = "0";
  document.body.append(temporaryInput);
  temporaryInput.select();
  const copied = document.execCommand("copy");
  temporaryInput.remove();

  if (!copied) {
    throw new Error("Copying isn't available in this browser. You can copy the URL from the input field.");
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  try {
    if (typeof qrcode !== "function") {
      throw new Error("The QR code library didn't load. Refresh the page and try again.");
    }

    await setGeneratedQr(getNormalizedUrl(urlInput.value));
  } catch (error) {
    showMessage(error.message || "Couldn't generate the QR code. Please try again.", "error");
  }
});

downloadPngButton.addEventListener("click", () => {
  if (pngDataUrl) {
    triggerDownload(pngDataUrl, "qr-code.png");
  }
});

downloadSvgButton.addEventListener("click", () => {
  if (svgMarkup) {
    downloadSvg();
  }
});

copyUrlButton.addEventListener("click", async () => {
  if (!generatedUrl) {
    return;
  }

  try {
    await copyText(generatedUrl);
    showMessage("URL copied to your clipboard.", "success");
  } catch (error) {
    showMessage(error.message || "Couldn't copy the URL.", "error");
  }
});

clearButton.addEventListener("click", () => {
  form.reset();
  generatedUrl = "";
  pngDataUrl = "";
  svgMarkup = "";
  qrImage.removeAttribute("src");
  qrImage.hidden = true;
  qrPlaceholder.hidden = false;
  previewSubtitle.textContent = "Your preview will appear here";
  downloadPngButton.disabled = true;
  downloadSvgButton.disabled = true;
  copyUrlButton.disabled = true;
  showMessage("", "");
  urlInput.focus();
});
