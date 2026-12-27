import { defineModule } from '@durein/platform/module'
import { NotebookPen } from 'lucide-react'

export const module = defineModule({
  id: 'sample',
  name: '예제 메모',
  icon: NotebookPen,
  release: 'dev',
  roles: { writer: '작성자', manager: '관리자' },
})
