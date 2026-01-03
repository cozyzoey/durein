export interface Department {
  id: number
  name: string
  label: string | null
  description: string | null
  is_active: boolean
  created_at: string
}

export type DepartmentInsert = Omit<Department, 'id' | 'created_at'>
export type DepartmentUpdate = Partial<DepartmentInsert>
