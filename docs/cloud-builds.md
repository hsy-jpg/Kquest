# 클라우드 빌드 가이드 (Xcode·Android Studio 없이 앱 만들기)

GitHub의 클라우드 컴퓨터가 앱을 대신 빌드합니다. 내 Mac에는 아무것도 설치하지 않아도 됩니다.

| 워크플로 | 하는 일 | 결과물 |
|---|---|---|
| `iOS build (TestFlight)` | Apple 클라우드 Mac(macOS 26, Xcode 26)에서 빌드 → App Store Connect 업로드 | iPhone의 TestFlight 앱에 새 빌드가 나타남 |
| `Android build (signed AAB)` | Linux에서 빌드 → 업로드 키로 서명 | `.aab`(Google Play 업로드용), `.apk`(폰에 바로 설치용) 다운로드 |

비밀 값(서명 키, API 키, 지도 키)은 모두 **GitHub Secrets**에만 넣습니다. 저장소에는 절대 커밋하지 않습니다(`.gitignore`에 `*.jks`, `*.p8` 등 추가됨).

---

## 0. 준비: 이 PR을 main에 합치기
GitHub는 main 브랜치에 있는 워크플로만 "Run workflow" 버튼을 보여 줍니다. PR을 먼저 머지하세요.

## 1. 공통 Secrets (iOS·Android 둘 다 사용)
저장소 → **Settings › Secrets and variables › Actions › New repository secret**

| 이름 | 값 | 어디서 |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase 주소 | Vercel › 프로젝트 › Settings › Environment Variables (같은 값) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase 공개 키 | 위와 같음 |
| `VITE_GOOGLE_MAPS_API_KEY` | **앱 전용** 지도 키 | `docs/store-release.md`의 '지도 키(앱 전용)' 참고 |
| `VITE_GOOGLE_MAPS_MAP_ID` | 지도 ID (없으면 비워도 됨) | Vercel 값과 같음 |

## 2. Android
### 2-1. 업로드 키(keystore) 만들기 — 딱 한 번
1. Java가 없다면 https://adoptium.net 에서 Temurin JDK(macOS .pkg)를 설치합니다.
2. 터미널에서:
   ```bash
   keytool -genkeypair -v -keystore kquest-upload.jks -alias kquest-upload \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
   비밀번호를 두 번 묻습니다. 이름·조직 질문은 아무 값이나 넣어도 됩니다.
3. **백업**: `kquest-upload.jks` 파일과 비밀번호를 비밀번호 관리자나 개인 클라우드(예: iCloud Drive 비공개 폴더)에 2곳 이상 보관하세요. Google Play 앱 서명을 쓰면 잃어버려도 Play Console에서 재설정을 요청할 수 있지만, 며칠이 걸립니다.
4. Secret용 문자열 복사:
   ```bash
   base64 -i kquest-upload.jks | pbcopy
   ```

### 2-2. Android Secrets
| 이름 | 값 |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | 4번에서 복사한 긴 문자열 |
| `ANDROID_KEYSTORE_PASSWORD` | keystore 비밀번호 |
| `ANDROID_KEY_ALIAS` | `kquest-upload` |
| `ANDROID_KEY_PASSWORD` | 키 비밀번호 (keytool이 따로 묻지 않았다면 keystore 비밀번호와 같음) |

### 2-3. 실행
**Actions › Android build (signed AAB) › Run workflow** → 버전(예 `1.0.0`) 입력 → 약 10분 후 실행 화면 아래 **Artifacts**에서 다운로드.
- `.apk`: Android 폰으로 옮겨 설치(“출처를 알 수 없는 앱” 허용 필요)
- `.aab`: Play Console › 테스트 › 내부 테스트 › 새 버전 만들기에 업로드

## 3. iOS
### 3-1. Apple Developer Program 가입 (연 US$99)
1. https://developer.apple.com/programs/enroll/ → Apple 계정(2단계 인증 필수)으로 로그인 → **개인(Individual)** 으로 가입.
   - 회사 이름으로 스토어에 올리려면 '조직'으로 가입해야 하고 D-U-N-S 번호가 필요합니다. 개인 가입이면 판매자 이름이 본인 실명으로 표시됩니다.
2. 승인까지 보통 하루~이틀 걸립니다.
3. 승인 후 https://developer.apple.com/account → **Membership details**의 **Team ID**(10자리)를 적어 둡니다.

### 3-2. 앱 등록
1. developer.apple.com › **Certificates, IDs & Profiles › Identifiers › +** → App IDs → App → Bundle ID `com.aetherlab.kquest`(Explicit) → 등록.
2. https://appstoreconnect.apple.com › **앱 › + › 신규 앱** → 플랫폼 iOS, 이름 `K-Quest`(이미 쓰이면 다른 이름), 기본 언어, 번들 ID `com.aetherlab.kquest`, SKU `kquest`.

### 3-3. App Store Connect API 키 만들기
1. App Store Connect › **사용자 및 액세스 › 통합 › App Store Connect API › 팀 키** → **+**
2. 이름 `github-actions`, 액세스 **관리자(Admin)** — 클라우드 서명 인증서를 자동으로 만들려면 관리자 권한이 필요합니다.
3. 생성 후 **Issuer ID**, **키 ID**를 적고, **API 키 다운로드**로 `AuthKey_XXXX.p8` 파일을 받습니다. **한 번만** 다운로드됩니다. 안전한 곳에 백업하세요.

### 3-4. iOS Secrets
| 이름 | 값 |
|---|---|
| `APPLE_TEAM_ID` | 3-1의 Team ID |
| `ASC_KEY_ID` | 키 ID |
| `ASC_ISSUER_ID` | Issuer ID |
| `ASC_KEY_P8` | `.p8` 파일을 텍스트 편집기로 열어 `-----BEGIN PRIVATE KEY-----`부터 `-----END PRIVATE KEY-----`까지 전부 복사 |

### 3-5. 실행 → TestFlight 설치
1. **Actions › iOS build (TestFlight) › Run workflow** → 버전 입력 → 약 15~25분.
2. 성공 후 App Store Connect › 앱 › **TestFlight**에 빌드가 '처리 중'으로 보이고, 10~30분 뒤 사용 가능해집니다.
3. TestFlight › **내부 테스트 › +** 그룹 만들기 → 본인 Apple 계정 추가.
4. iPhone에 App Store에서 **TestFlight** 앱 설치 → 초대 메일/앱에서 K-Quest **설치**.

## 자주 나는 오류
| 메시지 | 원인·해결 |
|---|---|
| `GitHub Secret이 비어 있어요: …` | 표시된 이름의 Secret을 추가(철자 정확히) |
| `No Accounts` / `Cloud signing permission error` | API 키 액세스가 관리자가 아님 → 관리자 키를 새로 만들어 Secrets 교체 |
| `No suitable application records were found` | 3-2의 App Store Connect 앱 등록이 안 됨 |
| `The bundle version must be higher` | 같은 빌드 번호 재업로드 → 워크플로를 다시 실행하면 번호가 자동으로 올라감 |
| Android `Keystore was tampered with, or password was incorrect` | `ANDROID_KEYSTORE_PASSWORD` 확인 |

빌드 번호는 워크플로 실행 횟수(`github.run_number`)로 자동 증가합니다.
