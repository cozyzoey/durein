export type AssigneeType = 'MEMBER' | 'TEAM' | 'DEPARTMENT'

export interface ServiceAssignment {
  id: number
  service_id: number
  role_type_id: number
  assignee_type: AssigneeType
  member_id: number | null
  team_id: number | null
  department_id: number | null
  created_at: string
  updated_at: string
}

export type ServiceAssignmentInsert = Omit<
  ServiceAssignment,
  'id' | 'created_at' | 'updated_at'
>
export type ServiceAssignmentUpdate = Partial<ServiceAssignmentInsert>
