// React의 개발 검사를 활성화하는 StrictMode를 불러온다.
import { StrictMode } from "react";
// React 앱을 DOM에 연결하는 createRoot를 불러온다.
import { createRoot } from "react-dom/client";
// 전역 스타일을 불러온다.
import "./index.css";
// 앱 최상위 컴포넌트를 불러온다.
import App from "./App.jsx";

// HTML의 root 요소를 React 렌더링 대상으로 선택한다.
createRoot(document.getElementById("root")).render(
  // 개발 모드에서 부작용을 점검하도록 StrictMode로 감싼다.
  <StrictMode>
    {/* 라우터와 전체 화면을 포함한 앱을 렌더링한다. */}
    <App />
  </StrictMode>,
);
