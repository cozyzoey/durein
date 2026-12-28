import { ImagePlus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { safeImageSrc } from '@/entities/bulletin/model/rich'
import type { ImageBlock } from '@/entities/bulletin/model/types'
import { Button } from '@durein/ui/button'

import { pickImageFile, uploadImage } from '../../api/upload-image'
import { TextField } from './fields'

export function ImageEditor({
  block,
  onChange,
  imageFolder,
}: {
  block: ImageBlock
  onChange: (block: ImageBlock) => void
  imageFolder: string
}) {
  const [loading, setLoading] = useState(false)
  const src = safeImageSrc(block.src)

  async function pick() {
    const file = await pickImageFile()
    if (!file) return
    setLoading(true)
    try {
      onChange({ ...block, src: await uploadImage(file, imageFolder) })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '이미지를 올리지 못했어요.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {src ? (
        <img src={src} alt={block.caption} className="bg-muted max-h-64 w-full rounded-[6px] object-contain" />
      ) : (
        <div className="text-muted-foreground bg-muted flex h-32 items-center justify-center rounded-[6px] text-base">
          아직 이미지가 없어요
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        className="h-11 self-start rounded-[6px] text-base"
        disabled={loading}
        onClick={() => void pick()}
      >
        <ImagePlus /> {loading ? '올리는 중' : src ? '이미지 바꾸기' : '이미지 고르기'}
      </Button>
      <TextField
        label="설명 (비우면 인쇄하지 않아요)"
        value={block.caption}
        onChange={(caption) => onChange({ ...block, caption })}
      />
    </div>
  )
}
