# App Store / Google Play 출시 가이드 (K-Quest)

이 저장소에는 Capacitor로 만든 iOS(`ios/`)·Android(`android/`) 네이티브 프로젝트가 들어 있습니다.
웹 앱을 그대로 감싸므로 기능 코드는 `src/`만 고치면 됩니다.

## 빌드 방법
> Mac에 Xcode·Android Studio를 설치하지 않고 GitHub 클라우드에서 빌드하려면 [cloud-builds.md](cloud-builds.md)를 보세요.

1. `npm ci`
2. `.env.native.example`을 복사해 `.env.native`를 만들고 값을 넣습니다(Supabase는 Vercel과 같은 값, 지도 키는 아래 '지도 키' 참고).
3. iOS: Mac + Xcode에서 `npm run cap:ios` → Signing & Capabilities에서 팀 선택 → Product › Archive → App Store Connect 업로드
4. Android: Android Studio에서 `npm run cap:android` → Build › Generate Signed App Bundle(.aab) → Play Console 업로드

앱 ID: `com.aetherlab.kquest` (스토어에 한 번 올리면 바꿀 수 없으니 확정 후 진행)

## 코드에서 이미 처리한 심사 항목
| 항목 | 근거 | 처리 |
|---|---|---|
| 앱 안에서 계정 삭제 | Apple 5.1.1(v), Google Play 계정 삭제 정책 | Profile › ⚙️ › Delete account |
| 개인정보처리방침·약관 | Apple 5.1.1(i), Play 사용자 데이터 정책 | /privacy, /terms, /location-terms |
| 위치 권한 사유 문구 | Apple 5.1.1(ii) | Info.plist `NSLocationWhenInUseUsageDescription`, 앱 내 사전 안내 시트 |
| 카메라·사진 권한 문구 | Apple 5.1.1(ii) | Info.plist `NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription` |
| 사용자 게시물 신고·차단 | Apple 1.2, Play UGC 정책 | 게시물·댓글·리뷰·채팅·프로필 ⋯ 메뉴, 관리자 › 신고 탭, 약관에 무관용 조항 |
| 위치정보법 동의 | 위치정보법 18조 | 위치 사용 전 위치기반서비스 약관 동의, 설정에서 철회 |
| 암호화 수출 신고 | App Store Connect | `ITSAppUsesNonExemptEncryption = false` |

## 직접 해야 하는 일
- [x] **앱 아이콘·스플래시**: `assets/`의 원본으로 iOS·Android 세트를 만들어 넣었어요. 바꾸려면 `assets/icon-only.png`(1024×1024) 등을 교체하고 `npx @capacitor/assets generate --ios --android`를 다시 실행하세요.
- [x] **스크린샷**: 프로젝트 파일 `store-assets/`에 iPhone 6.9"(1320×2868) 5장, Android(1080×1920) 5장, Play 그래픽 이미지(1024×500)가 있어요. 행사 화면은 날짜가 지나면 다시 찍어 주세요.
- [ ] **지도 키(앱 전용)**: Google Cloud Console › API 및 서비스 › 사용자 인증 정보 › 사용자 인증 정보 만들기 › API 키. 이름 `kquest-app`, 애플리케이션 제한사항 '없음'(iOS 앱은 웹사이트 주소를 보내지 않아 웹사이트 제한을 걸면 지도가 안 떠요), API 제한사항 'Maps JavaScript API'만 선택. 할당량 메뉴에서 하루 요청 수 상한도 걸어 두세요. 이 키를 `.env.native`의 `VITE_GOOGLE_MAPS_API_KEY`에 넣습니다. 웹(Vercel) 키는 그대로 두세요.
- [ ] **Supabase Auth › URL Configuration**에 `capacitor://localhost`, `https://localhost` 추가(비밀번호 재설정 링크)
- [ ] **App Store Connect › 앱 개인정보**: 이메일, 사진, 사용자 콘텐츠, 사용 데이터(제품 상호작용) 수집 / 추적 안 함 / 위치는 서버로 수집하지 않음
- [ ] **Play Console › 데이터 보안**: 위 내용과 같게, "전송 중 암호화됨", "삭제 요청 가능" 체크
- [ ] **연령 등급**: 사용자 간 소통(채팅·게시물)이 있으므로 설문에서 "사용자 생성 콘텐츠/소통" 예
- [ ] **심사 메모**: "로그인 없이 바로 사용 가능(익명 계정). 위치는 Explore › Locate에서 확인할 수 있음"이라고 적어 두면 심사가 빨라요.
- [ ] **신고 처리**: 관리자 페이지 › 신고 탭을 하루 한 번 확인(24시간 내 처리 약속)
