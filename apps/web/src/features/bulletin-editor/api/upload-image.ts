import { createClient } from '@durein/platform/supabase/client'

const BUCKET = 'bulletin-images'
const MAX_SIDE = 2400
const MAX_BYTES = 10 * 1024 * 1024

async function shrink(file: File): Promise<Blob> {
  if (file.type === 'image/gif') return file
  const bitmap = await createImageBitmap(file)
  const ratio = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  if (ratio === 1 && file.size < 3 * 1024 * 1024) return file
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * ratio)
  canvas.height = Math.round(bitmap.height * ratio)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg'
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('이미지를 줄이지 못했어요.'))), type, 0.9),
  )
}

export function pickImageFile(): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/png,image/jpeg,image/webp,image/gif'
    input.onchange = () => resolve(input.files?.[0] ?? null)
    input.oncancel = () => resolve(null)
    input.click()
  })
}

export async function uploadImage(file: File, folder: string) {
  if (!file.type.startsWith('image/')) throw new Error('이미지 파일만 넣을 수 있어요.')
  const blob = await shrink(file)
  if (blob.size > MAX_BYTES) throw new Error('10MB 보다 작은 이미지를 골라 주세요.')
  const ext = { 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[blob.type] ?? 'jpg'
  const path = `${folder}/${crypto.randomUUID()}.${ext}`
  const supabase = createClient()
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false })
  if (error) throw new Error('이미지를 올리지 못했어요.')
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}
