import { useState } from "react";
import { FiArrowLeft, FiUser } from "react-icons/fi";
import { Link, useOutletContext, useParams } from "react-router-dom";
import CommonButton from "../../components/Button/Button";
import useProjectDetail from "../../data/useProjectDetail";
import { applicationStatuses } from "../../data/workspace";
import { routes } from "../../router/routes";
import "./ApplicantReviewPage.styles.css";

function ApplicantReviewPage() {
  const { projectId } = useParams();
  return <ApplicantReview key={projectId} projectId={projectId} />;
}

function ApplicantReview({ projectId }) {
  // 공고자 전용 API와 공고 상세 조회 상태를 가져온다.
  const { projectApi } = useOutletContext();
  const { project, loading, error, reload } = useProjectDetail(projectId, {
    owned: true,
  });
  const [statusFilter, setStatusFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [feedback, setFeedback] = useState("");
  const [decisionError, setDecisionError] = useState("");
  const [pendingDecision, setPendingDecision] = useState(null);

  // 상세 응답의 지원자 목록이 없으면 빈 목록으로 처리한다.
  const applications = project?.applicants ?? [];
  const roles = [...new Set(applications.map(({ role }) => role))].filter(Boolean);
  // 상태와 역할 필터를 모두 통과한 지원자만 표시한다.
  const visibleApplications = applications.filter(
    ({ status, role }) =>
      (!statusFilter || status === statusFilter) &&
      (!roleFilter || role === roleFilter),
  );

  async function decide(application, status) {
    // 동시에 여러 심사 요청을 보내지 않도록 잠근다.
    if (pendingDecision) return;
    setPendingDecision({ id: application.id, status });
    setDecisionError("");
    setFeedback("");

    try {
      // 서버에는 합격 여부를 boolean으로 전달한다.
      await projectApi.decide(project.id, application.userId, status === "accepted");
      // 저장이 끝나면 최신 심사 결과를 다시 조회한다.
      setFeedback(
        `${application.applicant} 지원자를 ${applicationStatuses[status].label} 처리했어요.`,
      );
      reload();
    } catch (error) {
      setDecisionError(
        error instanceof Error
          ? error.message
          : "심사 결과를 저장하지 못했어요.",
      );
    } finally {
      setPendingDecision(null);
    }
  }

  return (
    <main className="creator-page applicant-review-page">
      <Link className="creator-back" to={routes.postings}>
        <FiArrowLeft aria-hidden="true" /> 공고 관리
      </Link>
      <h1>지원자 심사</h1>
      <p className="review-feedback" role="status">{feedback}</p>

      {loading ? (
        <p className="review-empty" role="status">공고를 불러오는 중이에요.</p>
      ) : error || !project?.managed ? (
        <>
          <p className="review-empty" role={error ? "alert" : undefined}>
            {error || "심사할 수 있는 공고를 찾을 수 없어요."}
          </p>
          {error && (
            <CommonButton variant="secondary" onClick={reload}>
              다시 시도
            </CommonButton>
          )}
        </>
      ) : (
        <>
          <section className="review-posting-summary" aria-label="검토 중인 공고">
            <div>
              <span>검토 중인 공고</span>
              <h2>{project.title}</h2>
            </div>
            <p><span>지원자 {applications.length}명 · </span>모집 {project.members}명</p>
          </section>

          <dl className="review-statistics" aria-label="지원자 심사 현황">
            <div>
              <dt>지원자 전체</dt>
              <dd>{applications.length}</dd>
            </div>
            {Object.entries(applicationStatuses).map(([status, { label }]) => (
              <div key={status}>
                <dt>{label}</dt>
                <dd className={`review-count--${status}`}>
                  {applications.filter((application) => application.status === status).length}
                </dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="applicant-review-list">
            <div className="review-toolbar">
              <h2 id="applicant-review-list">지원자 목록</h2>
              {applications.length > 0 && (
                <div className="review-filters">
                  <select
                    aria-label="심사 상태"
                    value={statusFilter}
                    onChange={(event) => setStatusFilter(event.target.value)}
                  >
                    <option value="">전체 상태</option>
                    {Object.entries(applicationStatuses).map(([status, { label }]) => (
                      <option key={status} value={status}>{label}</option>
                    ))}
                  </select>
                  <select
                    aria-label="지원 역할"
                    value={roleFilter}
                    onChange={(event) => setRoleFilter(event.target.value)}
                  >
                    <option value="">역할 전체</option>
                    {roles.map((role) => <option key={role} value={role}>{role}</option>)}
                  </select>
                </div>
              )}
            </div>

            {visibleApplications.length > 0 ? (
              <table className="review-table">
                <thead>
                  <tr>
                    <th scope="col">지원자</th>
                    <th scope="col">지원 역할</th>
                    <th scope="col">심사 결과</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleApplications.map((application) => (
                    <tr key={application.id}>
                      <td>
                        <div className="review-person">
                          <span className="review-person-icon" aria-hidden="true"><FiUser /></span>
                          <strong>{application.applicant}</strong>
                        </div>
                      </td>
                      <td data-label="지원 역할">{application.role}</td>
                      <td data-label="심사 결과">
                        {application.status === "review" ? (
                          <div className="review-decisions">
                            <CommonButton
                              className="creator-secondary review-decision"
                              variant="secondary"
                              aria-label={`${application.applicant} 합격`}
                              disabled={Boolean(pendingDecision)}
                              loading={
                                pendingDecision?.id === application.id &&
                                pendingDecision.status === "accepted"
                              }
                              onClick={() => decide(application, "accepted")}
                            >
                              합격
                            </CommonButton>
                            <CommonButton
                              className="creator-secondary review-decision review-decision--reject"
                              variant="secondary"
                              aria-label={`${application.applicant} 불합격`}
                              disabled={Boolean(pendingDecision)}
                              loading={
                                pendingDecision?.id === application.id &&
                                pendingDecision.status === "rejected"
                              }
                              onClick={() => decide(application, "rejected")}
                            >
                              불합격
                            </CommonButton>
                          </div>
                        ) : (
                          <span className={`review-result review-result--${application.status}`}>
                            {applicationStatuses[application.status]?.label ?? "상태 확인 불가"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="review-empty">
                {applications.length > 0
                  ? "조건에 맞는 지원자가 없어요."
                  : "아직 받은 지원서가 없어요."}
              </p>
            )}
            {decisionError && (
              <p className="workspace-form-error" role="alert">{decisionError}</p>
            )}
          </section>
        </>
      )}
    </main>
  );
}

export default ApplicantReviewPage;
