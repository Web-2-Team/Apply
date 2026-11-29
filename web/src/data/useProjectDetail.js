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
  const { projectApi, apiUserId, workspace } = useOutletContext();
  const apiProjectId = projectIdString(projectId);
  const loadProject = useMemo(() => {
    if (!projectApi || !apiProjectId) return null;

    // 공고 관리 화면에서는 로그인한 사용자가 등록한 공고의 상세를 조회한다.
    if (isOwnerView) {
      return async (signal) => {
        const response = await projectApi.readCreated(apiProjectId, { signal });
        return fromCreatedDetail(response, apiProjectId);
      };
    }

    return async (signal) => {
      const response = await projectApi.read(apiProjectId, { signal });
      return fromProjectDetail(response, apiProjectId, apiUserId);
    };
  }, [projectApi, apiProjectId, apiUserId, isOwnerView]);
  const { data: serverProject, ...requestState } = useRequest(loadProject);

  if (projectApi) return { ...requestState, project: serverProject };

  const demoProject = workspace.projects.find(
    (project) => project.id === projectId && (!isOwnerView || project.managed),
  );
  return { ...requestState, project: demoProject };
}
