/** Shrink large images before upload so uploads finish faster. */
export const compressImage = (file: File, maxWidth = 1920, quality = 0.82): Promise<File> => {
  return new Promise((resolve) => {
    if (file.size < 250 * 1024 || !file.type.startsWith('image/')) {
      return resolve(file);
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new window.Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        let width = img.width;
        let height = img.height;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(file);
        ctx.drawImage(img, 0, 0, width, height);
        // JPEG has no transparency: see-through areas of a PNG would turn black.
        // Browsers that cannot write WebP produce a PNG instead.
        const outputType = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              return resolve(file);
            }
            resolve(
              new File([blob], file.name.replace(/\.[^/.]+$/, `.${blob.type.split('/')[1]}`), {
                type: blob.type,
                lastModified: Date.now(),
              })
            );
          },
          outputType,
          quality
        );
      };
      img.onerror = () => resolve(file);
    };
    reader.onerror = () => resolve(file);
  });
};
