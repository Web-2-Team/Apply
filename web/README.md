# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

## API 설정

저장소 루트의 `web/.env.local`에 `VITE_PROJECT_API_BASE_URL`을 백엔드 기본 주소로 설정한 뒤 `web` 폴더에서 `yarn dev`를 실행합니다. 프런트엔드에서 같은 출처로 API를 제공할 때는 `/`를 사용합니다. 주소가 비어 있으면 데모로 실행합니다.

- 로그인은 서버의 HttpOnly 세션 쿠키를 사용합니다. 새로고침하면 `GET /user/session`으로 로그인 상태를 확인합니다.
- 로그인 후 보호된 공고·사용자 API에는 화면의 사용자 ID를 `X-Expected-User-Id`로 보냅니다. 서버는 쿠키로 인증한 계정과 비교하고, 계정이 바뀌었으면 `412`를 반환합니다.
- 로컬에서 웹과 API가 다른 포트를 쓰면 API 실행 환경에 `WEB_ORIGIN=http://localhost:5173`을 설정하고, 웹 환경 파일에는 `VITE_PROJECT_API_BASE_URL=http://localhost:3000`을 지정합니다. 쿠키가 전송되도록 두 주소의 호스트는 모두 `localhost`로 맞춥니다.
- 회원가입 화면은 학교 이메일 인증을 요구합니다. 이 저장소의 백엔드에는 코드 발송(`/auth/signin/email`)과 검증(`/auth/signin/email_code`) 라우트가 아직 없어 가입 흐름을 완료하려면 두 라우트가 필요합니다.
- 공고 관리의 목록과 상세는 `/user/created`, `/user/created/:projectId`를 사용합니다. 내 지원 현황은 `/user/apply`의 합격 여부를 표시합니다.
- 공고 등록·수정은 JSON 본문에 `"major": {"FE": 2, "BE": 1}`을 보내고, 지원은 URL의 쿼리 값으로 `?major=FE`를 보냅니다.

`/user/created`는 내 공고 목록과 공고별 지원자 수(`applicant`)를 반환합니다. `/user/created/:projectId`는 공고와 모집 직군을 `{ project, major }`로 반환합니다. `/user/apply`는 내가 지원한 직군(`major_name`)과 결과(`is_passed`)를 반환합니다. `is_passed`의 `null`은 검토 중, `1`은 합격, `0`은 불합격입니다.
