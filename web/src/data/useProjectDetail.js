import { useMemo } from "react";
import { useOutletContext } from "react-router-dom";
import {
  fromCreatedDetail,
  fromProjectDetail,
  projectIdString,
} from "./projectData.ts";
import useRequest from "./useRequest.js";

export default function useProjectDetail(projectId, { owned = false } = {}) {
  const { projectApi, apiUserId, workspace } = useOutletContext();
  const id = projectIdString(projectId);
  const request = useMemo(() => {
    if (!projectApi || !id) return null;
    if (owned) {
      return async (signal) =>
        fromCreatedDetail(await projectApi.readCreated(id, { signal }), id);
    }
    return async (signal) =>
      fromProjectDetail(await projectApi.read(id, { signal }), id, apiUserId);
  }, [projectApi, id, apiUserId, owned]);
  const { data, ...state } = useRequest(request);

  return {
    ...state,
    project: projectApi
      ? data
      : workspace.projects.find(
          (project) => project.id === projectId && (!owned || project.managed),
        ),
  };
}
