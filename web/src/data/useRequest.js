import { useEffect, useState } from "react";

export default function useRequest(loadData) {
  const [lastResponse, setLastResponse] = useState(null);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    if (!loadData) return;

    const controller = new AbortController();
    async function fetchData() {
      let response;
      try {
        const data = await loadData(controller.signal);
        response = { data };
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "공고 정보를 불러오지 못했어요.";
        response = { error: message };
      }

      // 화면이 바뀌거나 다시 불러오기를 누르면 이전 요청의 응답을 반영하지 않는다.
      if (controller.signal.aborted) return;
      setLastResponse({ loadData, reloadCount, ...response });
    }

    void fetchData();
    return () => controller.abort();
  }, [loadData, reloadCount]);

  const isCurrentResponse =
    lastResponse?.loadData === loadData &&
    lastResponse?.reloadCount === reloadCount;
  const currentResponse = isCurrentResponse ? lastResponse : null;
  return {
    data: currentResponse?.data,
    error: currentResponse?.error ?? "",
    loading: Boolean(loadData && !isCurrentResponse),
    reload: () => setReloadCount((count) => count + 1),
  };
}
