---
name: verify-azit
description: 바른 아지트(wealthywei) 변경 후 보안 감사·타입 검사·핵심 단위 테스트·빌드를 한 번에 검증하는 폐쇄 루프 스킬입니다. 코드 수정 완료 후 반드시 실행하세요.
---

# 아지트 폐쇄 루프 통합 검증 절차 (verify-azit)

코드나 규칙을 수정한 뒤에는 "고쳤습니다"라고 말하기 전에 반드시 아래 순서를 통과시켜야 합니다.

1. **기본 통합 검증 실행**:
   ```powershell
   npm.cmd run verify
   ```
   - `scripts/security-audit.mjs` (전체 API 중앙 가드·테넌트 격리·PII·의료법·`fs.writeFileSync`·`ignoreBuildErrors: false`)
   - `npx tsc --noEmit` (TypeScript 0 오류)
   - `scripts/tests/test-*.ts` (직업찾기 2.0, 마스터 전용 13개 AI 팀, 메뉴 권한 격리, 라이브 브라우저 SSRF/마스터 잠금, 아지트 단일 마스코트)

2. **배포 직전 전체 검증 (빌드 포함)**:
   ```powershell
   npm.cmd run verify:full
   ```

3. **핵심 원칙 문서 대조**:
   - 제품·권한 변경 시 `docs/PRODUCT.md`
   - UI·문구·이미지 변경 시 `docs/DESIGN.md`
   - API·DB·암호화·의료법 변경 시 `docs/SECURITY.md`

4. **실패 시 대응**:
   - 실패한 항목을 모두 고친 뒤 `npm.cmd run verify:full`이 종료 코드 `0`으로 통과할 때까지 반복합니다.
