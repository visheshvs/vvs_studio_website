const LONG_EDGE = 2400;

// Makes the smaller web copy. Redrawing on a canvas leaves all camera data behind.
export async function webCopy(file: File, longEdge = LONG_EDGE): Promise<{ blob: Blob; width: number; height: number }> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, longEdge / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not make a web copy'))), 'image/jpeg', 0.86));
  const size = { width: image.width, height: image.height };
  image.close();
  return { blob, ...size };
}
