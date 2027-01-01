/** Keep a preview small enough to send and cheap to read: its long edge at most `max` pixels. */
export async function shrink(dataUrl: string, max = 1200): Promise<string> {
  const image = new Image()
  image.src = dataUrl
  await image.decode()
  const scale = max / Math.max(image.width, image.height)
  if (scale >= 1) return dataUrl
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/png')
}
