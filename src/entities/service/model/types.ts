import type { Department } from '@/entities/department/model/types'
import type { Member } from '@/entities/member/model/types'
import type { RoleType } from '@/entities/role-type/model/types'
import type { ServiceType } from '@/entities/service-type/model/types'

export type ServiceCategory = 'REGULAR' | 'SPECIAL'
export type ServiceStatus = 'SCHEDULED' | 'COMPLETED'
export type AssigneeType = 'MEMBER' | 'TEAM' | 'DEPARTMENT'

export interface Service {
  id: number
  service_type_id: number | null
  title: string | null
  service_date: string
  service_time: string
  category: ServiceCategory
  memo: string | null
  status: ServiceStatus
  created_at: string
  updated_at: string
}

export interface AssignmentWithDetails {
  id: number
  service_id: number
  role_type_id: number
  assignee_type: AssigneeType
  member_id: number | null
  team_id: number | null
  department_id: number | null
  role_type: RoleType
  member: Member | null
  department: Department | null
}

export interface EligibleAssignee {
  id: number
  service_type_role_id: number
  assignee_type: AssigneeType
  member_id: number | null
  team_id: number | null
  department_id: number | null
  member: Member | null
}

export interface ServiceTypeRole {
  id: number
  service_type_id: number
  role_type_id: number
  is_required: boolean
  display_order: number
  role_type: RoleType
  eligible_assignees: EligibleAssignee[]
}

export interface ServiceTypeWithRoles extends ServiceType {
  roles: ServiceTypeRole[]
}

export interface ServiceWithDetails extends Service {
  service_type: ServiceTypeWithRoles | null
  assignments: AssignmentWithDetails[]
}

export type ServiceInsert = Omit<Service, 'id' | 'created_at' | 'updated_at'>
export type ServiceUpdate = Partial<ServiceInsert>
