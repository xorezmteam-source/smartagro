// Client-side browser image compressor: shrinks 5MB+ phone photos to <=800px WebP (~50-90 KB)

export interface CompressedImageResult {
  dataUrl: string
  mediaType: string
  originalKb: number
  compressedKb: number
  width: number
  height: number
}

export async function compressImageToWebP(
  file: File,
  maxDim = 800,
  quality = 0.8
): Promise<CompressedImageResult> {
  const originalKb = Math.max(1, Math.round(file.size / 1024))

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error("Faylni o'qib bo'lmadi"))
    reader.readAsDataURL(file)
  })

  if (typeof document === 'undefined') {
    return { dataUrl, mediaType: file.type || 'image/jpeg', originalKb, compressedKb: originalKb, width: 0, height: 0 }
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image()
    el.onload = () => resolve(el)
    el.onerror = () => reject(new Error('Rasm formati xato'))
    el.src = dataUrl
  })

  let { width, height } = img
  if (width > maxDim || height > maxDim) {
    if (width >= height) {
      height = Math.round((height * maxDim) / width)
      width = maxDim
    } else {
      width = Math.round((width * maxDim) / height)
      height = maxDim
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return { dataUrl, mediaType: file.type || 'image/jpeg', originalKb, compressedKb: originalKb, width, height }
  }

  ctx.drawImage(img, 0, 0, width, height)

  let outUrl = canvas.toDataURL('image/webp', quality)
  let mediaType = 'image/webp'
  if (!outUrl.startsWith('data:image/webp')) {
    outUrl = canvas.toDataURL('image/jpeg', quality)
    mediaType = 'image/jpeg'
  }

  const base64Part = outUrl.split(',')[1] || ''
  const compressedKb = Math.max(1, Math.round((base64Part.length * 3) / 4 / 1024))

  return {
    dataUrl: outUrl,
    mediaType,
    originalKb,
    compressedKb,
    width,
    height,
  }
}
