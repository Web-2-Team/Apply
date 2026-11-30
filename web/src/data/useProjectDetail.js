import { useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import {
  fromCreatedDetail,
  fromProjectDetail,
  projectIdString,
} from "./projectData.js";
import useRequest from "./useRequest.js";

export default function useProjectDetail(
  projectId,
  { owned: isOwnerView = false } = {},
) {
  // 공통 레이아웃에서 API와 현재 사용자 세션을 가져온다.
  const { projectApi, apiUserId } = useOutletContext();
  // URL 파라미터를 안전한 API ID로 변환한다.
  const apiProjectId = projectIdString(projectId);
  const loadProject = useMemo(() => {
    if (!apiProjectId) return null;

    // 공고 관리 화면에서는 로그인한 사용자가 등록한 공고의 상세를 조회한다.
    // 공고자 화면이면 본인 공고 전용 상세 API를 호출한다.
    if (isOwnerView) {
      return async (signal) => {
        const response = await projectApi.readCreated(apiProjectId, { signal });
        return fromCreatedDetail(response, apiProjectId);
      };
    }

    // 일반 화면이면 공개 공고 상세 API를 호출한다.
    return async (signal) => {
      const response = await projectApi.read(apiProjectId, { signal });
      return fromProjectDetail(response, apiProjectId, apiUserId);
    };
  }, [projectApi, apiProjectId, apiUserId, isOwnerView]);
  // 요청 상태와 변환된 공고 데이터를 화면에 반환한다.
  const { data: serverProject, ...requestState } = useRequest(loadProject);

  return { ...requestState, project: serverProject };
}
