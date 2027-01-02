
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "assignment_changes": {
                  Row: {
                    "board_id": string,"change_set_id": string | null,"changed_at": string,"changed_by": string | null,"changed_by_name": string | null,"date": string,"id": number,"new_value": string | null,"old_value": string | null,"op": string,"reason": string | null,"role_id": string | null,"role_name": string,"source": string,"was_published": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "board_id": string,"change_set_id"?: string | null,"changed_at"?: string,"changed_by"?: string | null,"changed_by_name"?: string | null,"date": string,"id"?: never,"new_value"?: string | null,"old_value"?: string | null,"op": string,"reason"?: string | null,"role_id"?: string | null,"role_name": string,"source"?: string,"was_published"?: boolean
                  }
                  Update: {
                    "board_id"?: string,"change_set_id"?: string | null,"changed_at"?: string,"changed_by"?: string | null,"changed_by_name"?: string | null,"date"?: string,"id"?: never,"new_value"?: string | null,"old_value"?: string | null,"op"?: string,"reason"?: string | null,"role_id"?: string | null,"role_name"?: string,"source"?: string,"was_published"?: boolean
                  }
                  Relationships: [
                    
                  ]
                },"bulletin_drafts": {
                  Row: {
                    "bulletin_id": string,"doc": NonNullable<Json>,"revision": number,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "bulletin_id": string,"doc": NonNullable<Json>,"revision"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "bulletin_id"?: string,"doc"?: NonNullable<Json>,"revision"?: number,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "bulletin_drafts_bulletin_id_fkey"
      columns: ["bulletin_id"]
isOneToOne: true
      referencedRelation: "bulletins"
      referencedColumns: ["id"]
    }
                  ]
                },"bulletin_style_calls": {
                  Row: {
                    "created_at": string,"id": string,"input_tokens": number,"model": string,"output_tokens": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"input_tokens"?: number,"model": string,"output_tokens"?: number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"input_tokens"?: number,"model"?: string,"output_tokens"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"bulletin_templates": {
                  Row: {
                    "created_at": string,"doc": NonNullable<Json>,"id": string,"name": string,"updated_at": string,"updated_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"doc": NonNullable<Json>,"id"?: string,"name": string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"doc"?: NonNullable<Json>,"id"?: string,"name"?: string,"updated_at"?: string,"updated_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"bulletin_versions": {
                  Row: {
                    "bulletin_id": string,"doc": NonNullable<Json>,"id": string,"pdf_path": string | null,"published_at": string,"published_by": string | null,"published_by_name": string | null,"version_no": number
                  }
                  ComputedFields: never
                  Insert: {
                    "bulletin_id": string,"doc": NonNullable<Json>,"id"?: string,"pdf_path"?: string | null,"published_at"?: string,"published_by"?: string | null,"published_by_name"?: string | null,"version_no": number
                  }
                  Update: {
                    "bulletin_id"?: string,"doc"?: NonNullable<Json>,"id"?: string,"pdf_path"?: string | null,"published_at"?: string,"published_by"?: string | null,"published_by_name"?: string | null,"version_no"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "bulletin_versions_bulletin_id_fkey"
      columns: ["bulletin_id"]
isOneToOne: false
      referencedRelation: "bulletins"
      referencedColumns: ["id"]
    }
                  ]
                },"bulletins": {
                  Row: {
                    "created_at": string,"created_by": string | null,"current_version_id": string | null,"date": string,"id": string,"issue": string,"status": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"current_version_id"?: string | null,"date": string,"id"?: string,"issue"?: string,"status"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"current_version_id"?: string | null,"date"?: string,"id"?: string,"issue"?: string,"status"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bulletins_current_version_fk"
      columns: ["current_version_id"]
isOneToOne: false
      referencedRelation: "bulletin_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"candidate_absences": {
                  Row: {
                    "candidate_id": string,"date_from": string,"date_to": string,"id": string,"note": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "candidate_id": string,"date_from": string,"date_to": string,"id"?: string,"note"?: string | null
                  }
                  Update: {
                    "candidate_id"?: string,"date_from"?: string,"date_to"?: string,"id"?: string,"note"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "candidate_absences_candidate_id_fkey"
      columns: ["candidate_id"]
isOneToOne: false
      referencedRelation: "duty_role_candidates"
      referencedColumns: ["id"]
    }
                  ]
                },"church_settings": {
                  Row: {
                    "key": string,"updated_at": string,"valid_from": string,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "key": string,"updated_at"?: string,"valid_from"?: string,"value": NonNullable<Json>
                  }
                  Update: {
                    "key"?: string,"updated_at"?: string,"valid_from"?: string,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"duty_assignments": {
                  Row: {
                    "actual_date": string | null,"date": string,"id": string,"original_unit_id": string | null,"out_of_pool": boolean,"person_ids": (string)[],"role_id": string,"unit_id": string | null,"updated_at": string,"updated_by": string | null,"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actual_date"?: string | null,"date": string,"id"?: string,"original_unit_id"?: string | null,"out_of_pool"?: boolean,"person_ids"?: (string)[],"role_id": string,"unit_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"value": string
                  }
                  Update: {
                    "actual_date"?: string | null,"date"?: string,"id"?: string,"original_unit_id"?: string | null,"out_of_pool"?: boolean,"person_ids"?: (string)[],"role_id"?: string,"unit_id"?: string | null,"updated_at"?: string,"updated_by"?: string | null,"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "duty_assignments_original_unit_id_fkey"
      columns: ["original_unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "duty_assignments_role_id_fkey"
      columns: ["role_id"]
isOneToOne: false
      referencedRelation: "duty_roles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "duty_assignments_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                },"duty_boards": {
                  Row: {
                    "id": string,"name": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id": string,"name": string,"sort"?: number
                  }
                  Update: {
                    "id"?: string,"name"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"duty_dates": {
                  Row: {
                    "board_id": string,"date": string,"label": string | null,"published_at": string | null,"skip": boolean,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "board_id": string,"date": string,"label"?: string | null,"published_at"?: string | null,"skip"?: boolean,"status"?: string
                  }
                  Update: {
                    "board_id"?: string,"date"?: string,"label"?: string | null,"published_at"?: string | null,"skip"?: boolean,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "duty_dates_board_id_fkey"
      columns: ["board_id"]
isOneToOne: false
      referencedRelation: "duty_boards"
      referencedColumns: ["id"]
    }
                  ]
                },"duty_role_candidates": {
                  Row: {
                    "id": string,"is_primary": boolean,"label": string | null,"person_id": string | null,"position": number,"role_id": string,"unit_id": string | null,"valid_from": string,"valid_to": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"is_primary"?: boolean,"label"?: string | null,"person_id"?: string | null,"position"?: number,"role_id": string,"unit_id"?: string | null,"valid_from"?: string,"valid_to"?: string | null
                  }
                  Update: {
                    "id"?: string,"is_primary"?: boolean,"label"?: string | null,"person_id"?: string | null,"position"?: number,"role_id"?: string,"unit_id"?: string | null,"valid_from"?: string,"valid_to"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "duty_role_candidates_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "duty_role_candidates_role_id_fkey"
      columns: ["role_id"]
isOneToOne: false
      referencedRelation: "duty_roles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "duty_role_candidates_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                },"duty_roles": {
                  Row: {
                    "board_id": string,"bulletin_week_offset": number,"created_at": string,"day_offset": number,"group_name": string,"id": string,"name": string,"scheduled": boolean,"sort": number,"valid_from": string | null,"valid_to": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "board_id": string,"bulletin_week_offset"?: number,"created_at"?: string,"day_offset"?: number,"group_name"?: string,"id"?: string,"name": string,"scheduled"?: boolean,"sort"?: number,"valid_from"?: string | null,"valid_to"?: string | null
                  }
                  Update: {
                    "board_id"?: string,"bulletin_week_offset"?: number,"created_at"?: string,"day_offset"?: number,"group_name"?: string,"id"?: string,"name"?: string,"scheduled"?: boolean,"sort"?: number,"valid_from"?: string | null,"valid_to"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "duty_roles_board_id_fkey"
      columns: ["board_id"]
isOneToOne: false
      referencedRelation: "duty_boards"
      referencedColumns: ["id"]
    }
                  ]
                },"feedback": {
                  Row: {
                    "admin_note": string | null,"app_version": string | null,"content": string,"created_at": string,"id": string,"ip_hash": string | null,"page_url": string | null,"status": string,"tags": (string)[],"user_agent": string | null,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "admin_note"?: string | null,"app_version"?: string | null,"content": string,"created_at"?: string,"id"?: string,"ip_hash"?: string | null,"page_url"?: string | null,"status"?: string,"tags"?: (string)[],"user_agent"?: string | null,"user_id"?: string | null
                  }
                  Update: {
                    "admin_note"?: string | null,"app_version"?: string | null,"content"?: string,"created_at"?: string,"id"?: string,"ip_hash"?: string | null,"page_url"?: string | null,"status"?: string,"tags"?: (string)[],"user_agent"?: string | null,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"generation_runs": {
                  Row: {
                    "applied_change_set": string | null,"board_id": string,"calendar": NonNullable<Json>,"carry_in": NonNullable<Json>,"created_at": string,"created_by": string | null,"engine_version": string,"id": string,"published": boolean,"range_from": string,"range_to": string,"result": NonNullable<Json>,"roster": NonNullable<Json>,"rule_document_id": string | null,"rule_spec_id": string | null,"seed": string,"warnings": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "applied_change_set"?: string | null,"board_id": string,"calendar": NonNullable<Json>,"carry_in": NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"engine_version": string,"id"?: string,"published"?: boolean,"range_from": string,"range_to": string,"result": NonNullable<Json>,"roster": NonNullable<Json>,"rule_document_id"?: string | null,"rule_spec_id"?: string | null,"seed": string,"warnings"?: NonNullable<Json>
                  }
                  Update: {
                    "applied_change_set"?: string | null,"board_id"?: string,"calendar"?: NonNullable<Json>,"carry_in"?: NonNullable<Json>,"created_at"?: string,"created_by"?: string | null,"engine_version"?: string,"id"?: string,"published"?: boolean,"range_from"?: string,"range_to"?: string,"result"?: NonNullable<Json>,"roster"?: NonNullable<Json>,"rule_document_id"?: string | null,"rule_spec_id"?: string | null,"seed"?: string,"warnings"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "generation_runs_board_id_fkey"
      columns: ["board_id"]
isOneToOne: false
      referencedRelation: "duty_boards"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "generation_runs_rule_document_id_fkey"
      columns: ["rule_document_id"]
isOneToOne: false
      referencedRelation: "rule_documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "generation_runs_rule_spec_id_fkey"
      columns: ["rule_spec_id"]
isOneToOne: false
      referencedRelation: "rule_specs"
      referencedColumns: ["id"]
    }
                  ]
                },"module_members": {
                  Row: {
                    "created_at": string,"created_by": string | null,"module": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"module": string,"role": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"module"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "module_members_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "module_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"people": {
                  Row: {
                    "active": boolean,"created_at": string,"id": string,"name": string,"title": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name": string,"title"?: string | null
                  }
                  Update: {
                    "active"?: boolean,"created_at"?: string,"id"?: string,"name"?: string,"title"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"people_private": {
                  Row: {
                    "note": string | null,"person_id": string,"phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "note"?: string | null,"person_id": string,"phone"?: string | null
                  }
                  Update: {
                    "note"?: string | null,"person_id"?: string,"phone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "people_private_person_id_fkey"
      columns: ["person_id"]
isOneToOne: true
      referencedRelation: "people"
      referencedColumns: ["id"]
    }
                  ]
                },"prayer_members": {
                  Row: {
                    "created_at": string | null,"id": string,"name": string,"position": Database["public"]['Enums']["prayer_position"] | null,"team_id": string | null,"updated_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"id"?: string,"name": string,"position"?: Database["public"]['Enums']["prayer_position"] | null,"team_id"?: string | null,"updated_at"?: string | null
                  }
                  Update: {
                    "created_at"?: string | null,"id"?: string,"name"?: string,"position"?: Database["public"]['Enums']["prayer_position"] | null,"team_id"?: string | null,"updated_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "prayer_members_team_id_fkey"
      columns: ["team_id"]
isOneToOne: false
      referencedRelation: "prayer_teams"
      referencedColumns: ["id"]
    }
                  ]
                },"prayer_requests": {
                  Row: {
                    "answered_at": string | null,"content": string,"created_at": string | null,"display_order": number,"id": string,"member_id": string,"series_id": string,"updated_at": string | null,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "answered_at"?: string | null,"content": string,"created_at"?: string | null,"display_order"?: number,"id"?: string,"member_id": string,"series_id": string,"updated_at"?: string | null,"week_start": string
                  }
                  Update: {
                    "answered_at"?: string | null,"content"?: string,"created_at"?: string | null,"display_order"?: number,"id"?: string,"member_id"?: string,"series_id"?: string,"updated_at"?: string | null,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "prayer_requests_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "prayer_members"
      referencedColumns: ["id"]
    }
                  ]
                },"prayer_rollovers": {
                  Row: {
                    "created_at": string | null,"member_id": string,"week_start": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"member_id": string,"week_start": string
                  }
                  Update: {
                    "created_at"?: string | null,"member_id"?: string,"week_start"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "prayer_rollovers_member_id_fkey"
      columns: ["member_id"]
isOneToOne: false
      referencedRelation: "prayer_members"
      referencedColumns: ["id"]
    }
                  ]
                },"prayer_teams": {
                  Row: {
                    "created_at": string | null,"display_order": number,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string | null,"display_order"?: number,"id"?: string,"name": string
                  }
                  Update: {
                    "created_at"?: string | null,"display_order"?: number,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string,"id": string,"person_id": string | null,"rejected_person_id": string | null,"rejected_person_peers": (string)[],"replaced_roles": (string)[],"replaced_status": Database["public"]['Enums']["app_role"] | null,"role": Database["public"]['Enums']["app_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string,"id": string,"person_id"?: string | null,"rejected_person_id"?: string | null,"rejected_person_peers"?: (string)[],"replaced_roles"?: (string)[],"replaced_status"?: Database["public"]['Enums']["app_role"] | null,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"id"?: string,"person_id"?: string | null,"rejected_person_id"?: string | null,"rejected_person_peers"?: (string)[],"replaced_roles"?: (string)[],"replaced_status"?: Database["public"]['Enums']["app_role"] | null,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "profiles_rejected_person_id_fkey"
      columns: ["rejected_person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    }
                  ]
                },"roster_cron_runs": {
                  Row: {
                    "board_id": string | null,"filled": number,"id": string,"issues": number | null,"message": string | null,"published": boolean | null,"ran_at": string,"run_date": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "board_id"?: string | null,"filled"?: number,"id"?: string,"issues"?: number | null,"message"?: string | null,"published"?: boolean | null,"ran_at"?: string,"run_date": string,"status": string
                  }
                  Update: {
                    "board_id"?: string | null,"filled"?: number,"id"?: string,"issues"?: number | null,"message"?: string | null,"published"?: boolean | null,"ran_at"?: string,"run_date"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "roster_cron_runs_board_id_fkey"
      columns: ["board_id"]
isOneToOne: false
      referencedRelation: "duty_boards"
      referencedColumns: ["id"]
    }
                  ]
                },"rule_assist_calls": {
                  Row: {
                    "board_id": string,"created_at": string,"id": string,"input_tokens": number,"model": string,"output_tokens": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "board_id": string,"created_at"?: string,"id"?: string,"input_tokens"?: number,"model": string,"output_tokens"?: number,"user_id": string
                  }
                  Update: {
                    "board_id"?: string,"created_at"?: string,"id"?: string,"input_tokens"?: number,"model"?: string,"output_tokens"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "rule_assist_calls_board_id_fkey"
      columns: ["board_id"]
isOneToOne: false
      referencedRelation: "duty_boards"
      referencedColumns: ["id"]
    }
                  ]
                },"rule_documents": {
                  Row: {
                    "board_id": string,"body": string,"created_at": string,"created_by": string | null,"id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "board_id": string,"body": string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"version": number
                  }
                  Update: {
                    "board_id"?: string,"body"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "rule_documents_board_id_fkey"
      columns: ["board_id"]
isOneToOne: false
      referencedRelation: "duty_boards"
      referencedColumns: ["id"]
    }
                  ]
                },"rule_specs": {
                  Row: {
                    "ai_summary": string | null,"board_id": string,"created_at": string,"created_by": string | null,"engine_version": string,"id": string,"name": string,"prompt": string | null,"spec": NonNullable<Json>,"spec_version": number,"valid_from": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_summary"?: string | null,"board_id": string,"created_at"?: string,"created_by"?: string | null,"engine_version": string,"id"?: string,"name": string,"prompt"?: string | null,"spec": NonNullable<Json>,"spec_version"?: number,"valid_from"?: string | null,"version": number
                  }
                  Update: {
                    "ai_summary"?: string | null,"board_id"?: string,"created_at"?: string,"created_by"?: string | null,"engine_version"?: string,"id"?: string,"name"?: string,"prompt"?: string | null,"spec"?: NonNullable<Json>,"spec_version"?: number,"valid_from"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "rule_specs_board_id_fkey"
      columns: ["board_id"]
isOneToOne: false
      referencedRelation: "duty_boards"
      referencedColumns: ["id"]
    }
                  ]
                },"sample_notes": {
                  Row: {
                    "body": string,"created_at": string,"created_by": string,"id": string,"title": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"created_by"?: string,"id"?: string,"title": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"created_by"?: string,"id"?: string,"title"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sample_notes_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"unit_members": {
                  Row: {
                    "id": string,"is_leader": boolean,"person_id": string,"unit_id": string,"valid_from": string,"valid_to": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"is_leader"?: boolean,"person_id": string,"unit_id": string,"valid_from"?: string,"valid_to"?: string | null
                  }
                  Update: {
                    "id"?: string,"is_leader"?: boolean,"person_id"?: string,"unit_id"?: string,"valid_from"?: string,"valid_to"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "unit_members_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "unit_members_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                },"unit_names": {
                  Row: {
                    "id": string,"name": string,"unit_id": string,"valid_from": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: string,"name": string,"unit_id": string,"valid_from"?: string
                  }
                  Update: {
                    "id"?: string,"name"?: string,"unit_id"?: string,"valid_from"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "unit_names_unit_id_fkey"
      columns: ["unit_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                },"units": {
                  Row: {
                    "active_from": string | null,"active_to": string | null,"created_at": string,"id": string,"kind": string,"merged_into": string | null,"parent_id": string | null,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "active_from"?: string | null,"active_to"?: string | null,"created_at"?: string,"id"?: string,"kind": string,"merged_into"?: string | null,"parent_id"?: string | null,"sort"?: number
                  }
                  Update: {
                    "active_from"?: string | null,"active_to"?: string | null,"created_at"?: string,"id"?: string,"kind"?: string,"merged_into"?: string | null,"parent_id"?: string | null,"sort"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "units_merged_into_fkey"
      columns: ["merged_into"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "units_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "units"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "admin_change_member_role":
{ Args: { "p_from": Database["public"]['Enums']["app_role"],"p_saved_at"?: string,"p_to": Database["public"]['Enums']["app_role"],"p_user_id": string }; Returns: string
                           },
"admin_list_members":
{ Args: Record<PropertyKey, never>; Returns: {
              "created_at": string,"display_name": string,"email": string,"id": string,"last_sign_in_at": string,"person_id": string,"role": Database["public"]['Enums']["app_role"],"updated_at": string
            }[]
                           },
"admin_set_member_person":
{ Args: { "p_person_id": string,"p_user_id": string }; Returns: string
                           },
"admin_set_member_role":
{ Args: { "p_role": Database["public"]['Enums']["app_role"],"p_user_id": string }; Returns: undefined
                           },
"admin_set_member_status":
{ Args: { "p_from": string,"p_saved_at"?: string,"p_to": string,"p_user_id": string }; Returns: string
                           },
"admin_set_module_role":
{ Args: { "p_module": string,"p_on": boolean,"p_role": string,"p_user_id": string }; Returns: string
                           },
"can_edit_items":
{ Args: { "p_items": Json }; Returns: boolean
                           },
"editable_boards":
{ Args: Record<PropertyKey, never>; Returns: (string)[]
                           },
"feature_roles":
{ Args: { "p_user_id": string }; Returns: (string)[]
                           },
"has_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"has_module_role":
{ Args: { "p_module": string,"p_roles"?: (string)[] }; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_rejected":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"legacy_role":
{ Args: { "p_roles": (string)[] }; Returns: Database["public"]['Enums']["app_role"]
                           },
"notify_webhook":
{ Args: { "p_id": string,"p_kind": string }; Returns: undefined
                           },
"prayer_ensure_member_week":
{ Args: { "p_member_id": string,"p_week_start": string }; Returns: undefined
                           },
"publish_bulletin":
{ Args: { "p_bulletin_id": string }; Returns: string
                           },
"publish_filled_dates":
{ Args: { "p_board_id": string,"p_dates": (string)[],"p_from": string,"p_to": string }; Returns: string
                           },
"revert_assignment_change":
{ Args: { "p_change_id": number }; Returns: string
                           },
"save_assignments":
{ Args: { "p_expected"?: Json,"p_items": Json,"p_source"?: string,"p_undo"?: string }; Returns: Json
                           },
"save_bulletin_draft":
{ Args: { "p_base_revision": number,"p_bulletin_id": string,"p_doc": Json }; Returns: number
                           },
"set_assignments":
{ Args: { "p_items": Json,"p_reason"?: string,"p_source"?: string }; Returns: string
                           },
"set_duty_dates_status":
{ Args: { "p_board_id": string,"p_dates": (string)[],"p_status": string }; Returns: undefined
                           },
"set_my_name":
{ Args: { "p_name": string }; Returns: undefined
                           },
"submit_feedback":
{ Args: { "p_app_version"?: string,"p_content": string,"p_page_url"?: string,"p_user_agent"?: string }; Returns: undefined
                           },
"unit_memberships_for_name":
{ Args: { "p_name": string }; Returns: {
              "unit_id": string,"valid_from": string,"valid_to": string
            }[]
                           },
"unit_name_at":
{ Args: { "p_date": string,"p_unit_id": string }; Returns: string
                           }
          }
          Enums: {
            "app_role": "pending"|"reader"|"editor"|"admin"|"rejected","prayer_position": "director"|"team_leader"|"team_member"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "app_role": ["pending", "reader", "editor", "admin", "rejected"],"prayer_position": ["director", "team_leader", "team_member"]
          }
        }
} as const
