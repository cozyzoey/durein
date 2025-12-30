# 두레인 - 개발 가이드라인

## 핵심 원칙
**최신 베스트 프랙티스를 항상 우선한다**

## 프로젝트 정보
- **앱**: 두레인 (두레교회 내부 서비스 웹앱)
- **타겟**: 모바일 사용자 (모바일 스크린 최적화)
- **언어**: 한국어 전용
- **패키지 매니저**: pnpm (npm이나 yarn 사용 금지)

## 기술 스택
- React 19.1.1 + TypeScript 5.8.3
- Vite 7.1.6 (번들러)
- TailwindCSS 4.1.13 (스타일링)
- TanStack React Query 5.89.0 (서버 상태 관리)
- Supabase 2.57.4 (백엔드 서비스 - PostgreSQL 데이터베이스)

## 아키텍처: FSD (Feature-Sliced Design)

반드시 다음 폴더 구조를 유지할 것:
```
src/
├── app/       # 앱 초기화, 프로바이더, 라우팅
├── pages/     # 라우트별 페이지 컴포넌트
├── widgets/   # 재사용 가능한 큰 UI 블록
├── features/  # 비즈니스 기능 단위
├── entities/  # 도메인 모델과 API
│   ├── {entity}/
│   │   ├── model/   # 타입 정의 (types.ts)
│   │   └── api/     # Supabase 쿼리 (queries.ts)
└── shared/    # 공통 유틸리티, UI 컴포넌트
    ├── lib/     # 유틸 함수 (supabase.ts, query-client.ts 등)
    └── ui/      # 공통 UI 컴포넌트
```

## 코드 작성 규칙

### 필수 준수 사항
1. **간결성 최우선** - 불필요한 코드 작성 금지
2. **주석 금지** - 코드 자체가 설명이 되도록 작성
3. **이모지 사용 금지** - 사용자가 명시적으로 요청한 경우만 예외
4. **한국어 사용** - 모든 UI 텍스트는 한국어로 작성

### 명명 규칙
- **파일명**: `kebab-case` (예: `prayer-list.tsx`, `use-prayer.ts`)
- **컴포넌트**: `PascalCase`
- **함수/변수**: `camelCase`

### 변수 선언
```typescript
// 함수는 반드시 function 키워드 사용
function handleSubmit() {
  // ...
}

// 그 외는 const 사용
const userName = 'John'
const isActive = true
```

### 임포트 규칙
```typescript
// 절대 경로만 사용 (@/ alias)
import { Button } from '@/shared/ui/button'

// 상대 경로 사용 금지
import { Button } from '../../../shared/ui/button' // ❌
```

## UI 컴포넌트 규칙

### shadcn/ui 사용
- 모든 UI 컴포넌트는 `@/shared/ui`에 위치

### TailwindCSS 클래스 합성

반드시 `cn` 유틸리티 사용:
```typescript
import { cn } from '@/shared/lib'

// 조건부 클래스
const buttonClass = cn(
  'px-4 py-2 rounded',
  isPrimary && 'bg-blue-500',
  isDisabled && 'opacity-50 cursor-not-allowed'
)

// 클래스 병합 (충돌 자동 해결)
const customButton = cn(
  'bg-red-500 text-white', // 기본 클래스
  className // props로 받은 클래스가 우선
)
```

## 개발 명령어
```bash
pnpm dev    # 개발 서버 실행
pnpm build  # 프로덕션 빌드
pnpm lint   # 린트 + 자동 수정
pnpm type   # 타입 체크
```

## 환경 변수 설정
프로젝트 루트에 `.env` 파일 생성:
```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_API_KEY=your_supabase_anon_key
```

## 디자인 시스템

### 컬러
- **Primary 컬러**: 블랙 (`slate-800`, `slate-900`)
- **Secondary 컬러**: 앰버 (`amber-600`)
- **전체적인 톤**: 그레이 계열 (slate)

### 타이포그래피
- **최소 폰트 사이즈**: 16px (`text-base`) - 모바일 가독성을 위해 모든 텍스트는 16px 이상 사용

### 모바일 우선 디자인
- 터치 타겟 최소 44x44px 유지
- 스와이프, 탭 등 모바일 제스처 고려
- 세로 모드(portrait) 최적화
- 데스크톱은 모바일 UI를 중앙 정렬로 표시

## 데이터베이스 (Supabase)

### 테이블 구조
- `members` - 교인 정보
- `teams` - 팀 정보
- `departments` - 부서 정보
- `service_types` - 예배 유형 (주일낮예배, 주일오후예배, 금요심야기도)
- `service_role_types` - 섬김 역할 (사회, 대표기도, 찬양인도 등)
- `service_type_roles` - 예배별 필요 역할 매핑
- `services` - 예배 일정 (정기 + 특별예배)
- `service_assignments` - 예배별 역할 담당자 배정

### API 쿼리 작성 규칙
```typescript
// entities/{entity}/api/queries.ts
import { supabase } from '@/shared/lib/supabase'
import type { Entity, EntityInsert, EntityUpdate } from '../model/types'

export const entityQueries = {
  getAll: async (): Promise<Entity[]> => {
    const { data, error } = await supabase
      .from('table_name')
      .select('*')
      .order('name')

    if (error) throw error
    return data
  },

  create: async (entity: EntityInsert): Promise<Entity> => {
    const { data, error } = await supabase
      .from('table_name')
      .insert(entity)
      .select()
      .single()

    if (error) throw error
    return data
  },
}
```

### React Query 훅 사용
```typescript
// features/{feature}/api/use-entity.ts
import { useQuery } from '@tanstack/react-query'
import { entityQueries } from '@/entities/entity/api/queries'

export function useEntities() {
  return useQuery({
    queryKey: ['entities'],
    queryFn: entityQueries.getAll,
  })
}
```

## 작업 시 체크리스트
- [ ] FSD 폴더 구조 준수했는가?
- [ ] 파일명은 kebab-case인가?
- [ ] 함수는 function 키워드로 선언했는가?
- [ ] 절대 경로(@/)를 사용했는가?
- [ ] 불필요한 주석을 제거했는가?
- [ ] 한국어로 UI 텍스트를 작성했는가?
- [ ] pnpm lint를 실행했는가?
- [ ] 타입 정의가 올바른가? (pnpm type)