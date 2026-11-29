import { Link, useOutletContext } from "react-router-dom";
import CommonButton from "../../components/Button/Button";
import { applicationStatuses, getOwnApplications } from "../../data/workspace";
import { routes } from "../../router/routes";
import "./ApplicationsPage.styles.css";

function ApplicationDate({ application }) {
  if (application.date) {
    return (
      <time dateTime={application.date}>
        {application.date.replaceAll("-", ".")}
      </time>
    );
  }
  if (!application.deadline) return null;

  const { deadline, deadlineHour, deadlineMinute, deadlineSecond } =
    application;
  const time =
    deadlineHour == null
      ? ""
      : [deadlineHour, deadlineMinute ?? "00", deadlineSecond]
          .filter((part) => part != null)
          .join(":");
  return (
    <time dateTime={time ? `${deadline}T${time}` : deadline}>
      마감 {deadline.replaceAll("-", ".")}
      {time && ` ${time}`}
    </time>
  );
}

function ApplicationsPage() {
  const { workspace, projectApi, applicationList, apiUserId } =
    useOutletContext();
  const { projects } = workspace;
  const applications = projectApi
    ? (applicationList.data ?? [])
    : getOwnApplications(workspace);
  const loading = Boolean(projectApi && applicationList.loading);
  const error = projectApi ? applicationList.error : "";

  return (
    <main className="applications-content">
      <p className="applications-breadcrumb">
        지원자 공간&nbsp; / &nbsp;내 지원 현황
      </p>
      <h1>내 지원 현황</h1>
      <p className="applications-description">
        지원한 프로젝트의 검토 상태와 다음 단계를 확인하세요.
      </p>

      {loading && <p role="status">지원 내역을 불러오는 중이에요.</p>}
      {error && (
        <div>
          <p role="alert">{error}</p>
          {apiUserId ? (
            <CommonButton variant="secondary" onClick={applicationList.reload}>
              다시 불러오기
            </CommonButton>
          ) : (
            <Link to={routes.login}>로그인</Link>
          )}
        </div>
      )}
      {!loading && !error && (
        <>
          <section className="applications-summary" aria-label="지원 요약">
            <article>
              <span>전체 지원</span>
              <strong>{applications.length}</strong>
            </article>
            {Object.entries(applicationStatuses).map(([status, { label }]) => (
              <article key={status}>
                <span>{label}</span>
                <strong>
                  {
                    applications.filter(
                      (application) => application.status === status,
                    ).length
                  }
                </strong>
              </article>
            ))}
          </section>

          <div className="applications-list-heading">
            <h2>지원 목록</h2>
            <span>총 {applications.length}건</span>
          </div>
          <section className="applications-list" aria-label="지원 목록">
            {applications.length === 0 && <p>지원 내역이 없어요.</p>}
            {applications.map((application) => {
              const project = projects.find(
                ({ id }) => id === application.projectId,
              );
              const { tone, label } =
                applicationStatuses[application.status] ?? {};
              return (
                <article className="application-item" key={application.id}>
                  <div className="application-copy">
                    <h3>
                      {application.projectTitle ??
                        project?.title ??
                        "프로젝트 공고"}
                    </h3>
                    {application.role && <span>{application.role}</span>}
                    <ApplicationDate application={application} />
                  </div>
                  <Link
                    className="application-post-link"
                    to={routes.projectDetail(application.projectId)}
                  >
                    공고 보기&nbsp; ›
                  </Link>
                  <span
                    className={`application-status${tone ? ` ${tone}` : ""}`}
                  >
                    {label ?? "상태 확인 불가"}
                  </span>
                </article>
              );
            })}
          </section>
        </>
      )}
    </main>
  );
}

export default ApplicationsPage;
