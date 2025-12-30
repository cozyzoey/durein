import { useState } from 'react'

import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Modal } from '@/shared/ui/modal'

interface SpecialServiceModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (data: { name: string; date: string; time: string }) => void
}

export function SpecialServiceModal({
  isOpen,
  onClose,
  onSave,
}: SpecialServiceModalProps) {
  const [name, setName] = useState('')
  const [date, setDate] = useState(new Date().toISOString().split('T')[0])
  const [time, setTime] = useState('10:00')

  function handleSave() {
    if (!name.trim()) {
      alert('예배 이름을 입력하세요')
      return
    }
    onSave({ name: name.trim(), date, time })
    setName('')
    setDate(new Date().toISOString().split('T')[0])
    setTime('10:00')
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="특별예배 추가"
      headerColor="purple"
      actions={
        <>
          <Button variant="edit" onClick={onClose} className="px-5 py-2.5">
            취소
          </Button>
          <Button variant="purple" onClick={handleSave} className="px-5 py-2.5">
            추가
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            예배 이름
          </label>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 부활절예배, 성탄예배"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            날짜
          </label>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-slate-700">
            시간
          </label>
          <Input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
        </div>
      </div>
    </Modal>
  )
}
