import { useEffect, useState } from "react";

export default function useRequest(loadData) {
  // 마지막으로 완료된 요청 결과를 저장한다.
  const [lastResponse, setLastResponse] = useState(null);
  // 같은 요청을 다시 실행할 때 증가시키는 번호이다.
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    // 요청 함수가 없으면 조회하지 않는다.
    if (!loadData) return;

    // 화면이 사라지면 네트워크 요청을 취소한다.
    const controller = new AbortController();
    async function fetchData() {
      let response;
      try {
        // 호출한 화면에 AbortSignal을 전달한다.
        const data = await loadData(controller.signal);
        response = { data };
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "공고 정보를 불러오지 못했어요.";
        response = { error: message };
      }

      // 화면이 바뀌거나 요청이 취소되면 오래된 응답을 반영하지 않는다.
      if (controller.signal.aborted) return;
      setLastResponse({ loadData, reloadCount, ...response });
    }

    void fetchData();
    return () => controller.abort();
  }, [loadData, reloadCount]);

  // 현재 화면과 요청 번호에 해당하는 응답인지 확인한다.
  const isCurrentResponse =
    lastResponse?.loadData === loadData &&
    lastResponse?.reloadCount === reloadCount;
  const currentResponse = isCurrentResponse ? lastResponse : null;
  return {
    data: currentResponse?.data,
    error: currentResponse?.error ?? "",
    loading: Boolean(loadData && !isCurrentResponse),
    // 번호를 바꿔 useEffect가 요청을 다시 실행하게 한다.
    reload: () => setReloadCount((count) => count + 1),
  };
}
