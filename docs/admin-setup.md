# MVP 고도화 적용 가이드 (AI 사진 인증 · 관리자 · 매장 리포트)

이 변경은 **DB 마이그레이션 → Edge Function 배포 → 관리자 등록 → 프론트 배포** 순서로 적용합니다.
프론트를 먼저 배포해도 기존 기능은 동작하지만, 관리자 화면과 AI 인증은 DB 적용 전까지 쓸 수 없습니다.

> **운영 DB(Kquest, ref `fvaxnyokxdzszsgludvz`) 적용 현황 (2026-12-02 확인)**
> - [x] 마이그레이션 2개 적용 (`20261202074951`, `20261202084022`)
> - [x] `verify-quest-photo` 배포 (JWT 검증 켜짐), AI 키 Secret 등록 확인
> - [x] 관리자 1명 등록
> - [x] 프론트 코드 main 병합 (#6)
> - [ ] 실제 사용 테스트: 매장 등록 → AI 인증 퀘스트 설정 → 사진 PASS/RETRY → 리포트 CSV

## 1. DB 마이그레이션 적용

- `supabase/migrations/20261202074951_add_admin_stores_ai_photo_verification.sql` (본 기능)
- `supabase/migrations/20261202084022_harden_views_and_definer_functions.sql` (보안 점검 후속 조치)

운영 DB에는 둘 다 이미 적용돼 있으니 다시 실행하지 마세요.

- Supabase CLI: `supabase db push`
- 또는 Supabase 대시보드 → SQL Editor에 파일 내용을 붙여 넣고 실행

추가되는 것

| 구분 | 내용 |
|---|---|
| 관리자 권한 | `admin_users` 테이블, `is_admin()` 함수 |
| 매장 | `stores` 테이블 (관리자만 읽기·쓰기) |
| 퀘스트 | `store_id`(매장 연결), `ai_verification_enabled`, `verification_criteria`, `origin`, `created_by` 컬럼 |
| 이벤트 | `quest_events`에 `CLICK` 유형과 `click_target` 컬럼, `record_quest_click()` |
| 인증 결과 | `quest_proofs`에 `verification_method`, `ai_result`(PASS/RETRY), `ai_confidence`, `ai_reason`, `ai_retry_tip`, `ai_model`, `criteria_snapshot` |
| 관리자 함수 | `admin_save_quest`, `admin_set_quest_status`, `admin_quest_stats`, `admin_store_report` |
| 보안 | AI 인증이 켜진 퀘스트는 기존 `submit_quest_photo`(업로드만 하면 통과)로 완료할 수 없음 |
| 보안 보강(2번째 파일) | `journal_entries_with_counts` 뷰를 호출자 권한(security_invoker)으로 바꾸고 쓰기 권한 회수(이전에는 공개 키만으로 저널 글 수정·삭제 가능), `public_xp_totals` 쓰기 권한 회수, 로그인 안 한 호출자의 `is_admin()`·`handle_new_user()` 실행 권한 회수 |

## 2. Edge Function 배포

```bash
supabase functions deploy verify-quest-photo
```

- 사진 판정에는 Gemini를 씁니다. Supabase 대시보드 → Edge Functions → Secrets에 `GEMINI_API_KEY`(Google AI Studio에서 발급)를 넣으세요. Lovable Cloud 프로젝트라면 `LOVABLE_API_KEY`로도 동작합니다.
- 한 사용자당 AI 판정은 기본 10분에 5번까지입니다(`AI_VERIFY_MAX_ATTEMPTS`, `AI_VERIFY_WINDOW_MINUTES`로 조정).
- 선택 설정: `AI_VERIFY_MODEL`(기본: `GEMINI_API_KEY`면 `gemini-2.5-flash`, `LOVABLE_API_KEY`면 `google/gemini-3-flash-preview`), `AI_VERIFY_MIN_CONFIDENCE`(기본 `0.6`)

## 3. 관리자 계정 등록

1. 앱에서 이메일로 회원가입·로그인합니다. 익명 계정은 관리자 화면에 들어갈 수 없습니다.
2. Supabase SQL Editor에서 실행합니다.

```sql
insert into public.admin_users (user_id, note)
select id, '대표' from auth.users where email = '관리자이메일@example.com';
```

3. `https://kquest-rose.vercel.app/admin` 에 접속합니다.

## 4. 관리자 화면 사용법

| 탭 | 할 수 있는 일 |
|---|---|
| 퀘스트 관리 | 퀘스트 등록·수정, 공개/비공개, 매장 연결, AI 인증 조건 설정 |
| 퀘스트 통계 | 퀘스트별 조회·클릭·시작·인증 완료·AI 통과/재시도 건수, 열 머리글 클릭으로 정렬, CSV |
| 매장 리포트 | 매장별 합계 지표, 기간 선택, CSV 내려받기(엑셀에서 한글 깨짐 없음) |
| 매장 관리 | 매장 등록·수정·삭제 |

지표 정의

- 조회: 퀘스트 상세 화면 진입. 같은 사용자는 30분 안에 다시 봐도 1번만 셉니다.
- 클릭: 상세 화면의 `Start Quest`, Google Maps, Kakao Map 버튼 클릭. 10초 안의 같은 버튼 중복 클릭은 1번만 셉니다.
- 시작: 퀘스트 진행 화면 진입(사용자·퀘스트당 1번)
- 인증 완료: 사진 인증을 통과해 완료한 사용자 수(사용자·퀘스트당 1번)
- AI 통과/재시도: AI 판정 결과 건수(재시도는 같은 사용자가 여러 번 낼 수 있음)
- 앱 안의 예시(데모) 퀘스트(`src/data/quests.ts`)는 DB 퀘스트가 아니므로 집계되지 않습니다.

## 5. AI 사진 인증 흐름

1. 사용자가 사진을 올리면 비공개 버킷 `quest-proofs`에 저장됩니다.
2. 앱이 `verify-quest-photo` 함수를 호출하면, 함수가 관리자가 쓴 통과 조건으로 사진을 판정합니다.
3. 결과는 `quest_proofs`에 저장됩니다.
   - PASS: 퀘스트가 완료되고 XP와 연속 기록이 반영됩니다.
   - RETRY: 퀘스트는 진행 중으로 남고, 사용자에게 이유와 다시 찍을 팁이 표시됩니다.
4. AI 서비스 오류가 나면 아무것도 기록하지 않고, 사용자에게 잠시 후 다시 시도하라고 안내합니다.

통과 조건 작성 팁: 찍어야 할 대상을 구체적으로 쓰고(예: "떡볶이가 담긴 접시가 선명하게 보인다"), 얼굴이 나와야 하는 조건은 넣지 않습니다. 조건 문구는 사용자 화면에도 표시됩니다.
