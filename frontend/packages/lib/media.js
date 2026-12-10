import { api } from "./api/client.js";

// 10 MB, has to match the backend limit
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const POLL_INTERVAL_MS = 1000;
const POLL_TIMEOUT_MS = 60 * 1000;

export function validateImageFile(file) {
  if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
    return "Only JPG, PNG and WebP images are supported";
  }

  if (file.size > MAX_IMAGE_SIZE) {
    return "The image must be smaller than 10 MB";
  }

  return null;
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createUpload(uploadPath, file) {
  return api.post(uploadPath, { content_type: file.type, size: file.size });
}

// straight to the storage's presigned url, not to our api
async function sendToStorage(upload, file) {
  const response = await fetch(upload.upload_url, {
    method: upload.method,
    headers: upload.headers,
    body: file,
  });

  if (!response.ok) {
    throw new Error("Failed to upload the image, please try again");
  }
}

function completeUpload(imageId, crop) {
  return api.post(`/images/uploads/${imageId}/complete`, {
    crop: crop ?? null,
  });
}

function fetchUpload(imageId) {
  return api.get(`/images/uploads/${imageId}`);
}

// Loads the processed image before it replaces the local preview, otherwise it
// would be empty until it loads
function preloadImages(...urls) {
  return Promise.all(
    urls.map((url) => {
      const img = new Image();
      img.src = url;
      return img.decode().catch(() => {});
    })
  );
}

// uploadPath is the api path that starts the upload, e.g. "/users/avatar".
// Resolves with the processed image once it's loaded, or with null when it's
// still processing after the timeout.
export async function uploadImage(uploadPath, file, crop) {
  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  const upload = await createUpload(uploadPath, file);
  await sendToStorage(upload, file);
  await completeUpload(upload.image_id, crop);

  const deadline = Date.now() + POLL_TIMEOUT_MS;

  while (Date.now() < deadline) {
    await wait(POLL_INTERVAL_MS);

    const image = await fetchUpload(upload.image_id);

    if (image.status === "ready") {
      await preloadImages(image.url, image.thumbnail_url);
      return image;
    }

    if (image.status === "failed") {
      throw new Error("The image could not be processed");
    }
  }

  // do not error on timeout
  return null;
}
