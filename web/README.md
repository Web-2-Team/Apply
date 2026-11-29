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

- 로그인 성공 응답의 JSON에 `accessToken`과 `userId`가 필요합니다. `access-token`, `user-id` 또는 응답에서 읽을 수 있는 `Authorization: Bearer …` 헤더도 지원합니다. 쿠키만 사용하는 로그인 응답으로는 Bearer 토큰이 필요한 `/user` API를 호출할 수 없습니다.
- 회원가입은 학교 이메일 인증 코드 요청 → 코드 검증 → 가입 순서로 진행합니다.
- 공고 관리의 목록과 상세는 `/user/created`, `/user/created/:projectId`를 사용합니다. 내 지원 현황은 `/user/apply`의 합격 여부를 표시합니다.

`VITE_PROJECT_API_BASE_URL`로 지정한 서버는 위 인증 경로와 `/project` 및 `/user` 경로를 모두 제공해야 합니다. 현재 저장소의 `apps/api`는 `/project`만 등록하므로, 별도 라우팅이나 백엔드가 없다면 이 주소로 사용할 수 없습니다. `/user/created`는 공고 배열(`project-id`, `title`, `subtitle`, `applicant`, `deadline`, `status`), `/user/created/:projectId`는 0개 또는 1개의 공고 배열(목록 필드에 `desc`, `spec`, `size` 포함), `/user/apply`는 지원 배열(`project-id`, `title`, `deadline`, `is-passed`)을 반환해야 합니다. `deadline`은 `YYYY-MM-DD HH:mm:ss` 또는 기존 `YYYY-MM-DD-HH` 형식이어야 하며, `is-passed`는 `null`, `true`/`1`, `false`/`0` 또는 이에 대응하는 문자열이어야 합니다.
