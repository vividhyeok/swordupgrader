# 검생역전

휴대폰의 탭만으로 타이밍·반응속도·기억력 미션을 깨고 강화권을 얻는 브라우저 게임. 0~99의 100단계, 난이도와 실력에 따른 강화 확률, 실패 시 +0, 선택형 실패 직전 단계 복구, 영구 도감과 개인 기록을 제공합니다.

실행: `npm run dev` 후 http://localhost:4173 접속. 별도 설치나 빌드가 없는 정적 HTML/CSS/JavaScript 프로젝트입니다. `npm test`, `npm run check`로 검증합니다.

## 화면과 강화 연출

메인은 스크롤 없는 게임 화면입니다. 검과 강화 버튼을 중심으로 두고 미션·난이도 선택, 도감, 기록, 설정은 모달에서 열립니다. 미션 통과 후 바로 강화를 시작할 수 있습니다. 강화 성공은 메인 화면에 공개하며 검을 가리는 팝업을 띄우지 않습니다. 실패 파손 연출이 끝난 뒤 복구를 선택합니다. 기존 저장 데이터 키와 강화 규칙은 유지합니다.

`dist/forge-fx.js`는 브라우저 기본 Web Animations API를 사용해 가열 → 세 번의 타격 → 정적 → 성공 공개/검 파손을 연결합니다. 이동과 불꽃은 transform/opacity를 애니메이션하고 `Animation.finished`로 순서를 제어합니다. 파편은 같은 검 이미지에 정적 clip-path를 적용합니다. 효과음은 Web Audio로 생성하므로 음원 로딩이 없습니다. 진동은 지원되는 브라우저에서만 동작합니다. 효과음과 진동은 설정에서 끌 수 있고, 운영체제의 동작 줄이기 설정에서는 흔들림·섬광·불꽃을 생략합니다.

구현 참고: https://developer.mozilla.org/en-US/docs/Web/API/Element/animate 및 https://web.dev/articles/animations-guide

## 검 이미지

기본 제공 이미지 도구로 제작한 16종의 검을 하나의 4×4 아틀라스 `dist/assets/swords.png`로 사용합니다. 100단계와 이미지 100장은 다릅니다. 현재 원화는 16종이며 각 단계의 강화 수치는 별도로 진행됩니다. 최종 생성 프롬프트는 `art-direction.txt`에 있습니다. 이후 100개 개별 원화로 확장하려면 `WEAPONS`, `weaponIndex`, `artStyle`을 함께 변경합니다.

## 광고 복구

현재는 **실제 광고가 아닌 복구 체험**입니다. 실제 광고 노출이나 수익은 발생하지 않습니다. `dist/ads.js`에 Google Publisher Tag 보상형 광고 어댑터를 준비했습니다. 승인된 Google Ad Manager 광고 단위 경로를 `AD_CONFIG.adUnitPath`에 설정하면 이용자가 복구를 선택했을 때만 광고를 요청합니다. `rewardedSlotGranted`가 발생한 뒤 광고가 닫혀야 복구되며, 광고 없음·오류·중도 종료로는 보상이 지급되지 않습니다. 보상은 추첨 대상 강화 성공이 아닌 실패 직전 검 자체입니다.

수익화 전에는 실제 광고 계정/도메인 승인, 동의 관리 및 개인정보 고지, 기기별 실제 광고 검증이 필요합니다. 현재 저장은 브라우저 localStorage이므로 조작 방지와 기기 간 동기화가 없습니다. 상용 경쟁/재화 기능을 추가할 때 강화 결과와 복구 지급은 서버에서 검증해야 합니다. 광고 승인과 수익은 보장되지 않습니다.

공식 참고: https://developers.google.com/publisher-tag/samples/display-rewarded-ad 및 https://support.google.com/adsense/answer/9121589
