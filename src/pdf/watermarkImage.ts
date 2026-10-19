export async function watermarkImage(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error("Choose an image smaller than 5 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (image.naturalWidth * image.naturalHeight > 40_000_000) {
      throw new Error("Choose an image smaller than 40 megapixels.");
    }
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Unable to read this watermark image.");
    context.drawImage(image, 0, 0);
    const data = canvas.toDataURL("image/png");
    if (data.length > 16 * 1024 * 1024) throw new Error("Choose a smaller watermark image.");
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
