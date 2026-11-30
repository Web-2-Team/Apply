import { useState } from "react";
import { Link, useOutletContext } from "react-router-dom";
import CommonButton from "../../components/Button/Button";
import CommonInput from "../../components/Input/Input";
import BadgeChoices from "../../components/BadgeChoices/BadgeChoices";
import { majorChoices } from "../../data/workspace";
import { routes } from "../../router/routes";
import "./ProfilePage.styles.css";

function ProfilePage() {
  // 레이아웃에서 서버 프로필과 프로필 API를 가져온다.
  const {
    profile, profileRequest, projectApi, apiUserId,
  } = useOutletContext();
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  // 서버에 저장된 기존 전공도 선택지에서 사라지지 않게 합친다.
  const majorOptions = [...new Set([...majorChoices, ...(profile?.majors ?? [])])];

  async function handleSubmit(event) {
    // 기본 폼 이동을 막고 현재 입력값을 객체로 만든다.
    event.preventDefault();
    if (saving) return;
    const form = new FormData(event.currentTarget);
    const nextProfile = {
      name: form.get("name").trim(),
      studentId: form.get("studentId").trim(),
      email: form.get("email").trim(),
      majors: form.getAll("majors"),
    };

    // 필수 사용자 정보를 먼저 검사한다.
    if (!nextProfile.name || !nextProfile.studentId || !nextProfile.email) {
      setError("실명, 학번, 이메일을 모두 입력해 주세요.");
      return;
    }
    // 전공을 하나 이상 선택했는지 확인한다.
    if (nextProfile.majors.length === 0) {
      setError("전공을 하나 이상 선택해 주세요.");
      return;
    }

    setFeedback("");
    setError("");
    setSaving(true);
    try {
      // 서버 저장이 성공한 경우에만 프로필을 다시 조회한다.
      await projectApi.updateProfile(nextProfile);
      setFeedback("프로필 정보를 저장했어요.");
      profileRequest.reload();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSaving(false);
    }
  }

  if (!profile) {
    return (
      <main className="profile-settings">
        <h1>프로필 설정</h1>
        {!apiUserId ? <Link to={routes.login}>로그인</Link>
          : profileRequest.loading ? <p role="status">프로필을 불러오는 중이에요.</p>
            : (
              <>
                <p role="alert">{profileRequest.error || "프로필을 불러오지 못했어요."}</p>
                <CommonButton onClick={profileRequest.reload}>다시 불러오기</CommonButton>
              </>
            )}
      </main>
    );
  }

  return (
    <main className="profile-settings">
      <h1>프로필 설정</h1>
      <section
        className="profile-settings-card"
        aria-labelledby="profile-details"
      >
        <h2 id="profile-details">사용자 정보</h2>
        <form
          className="profile-settings-form"
          onSubmit={handleSubmit}
          onChange={() => {
            setFeedback("");
            setError("");
          }}
        >
          <CommonInput
            label="실명"
            name="name"
            defaultValue={profile.name}
            autoComplete="name"
            maxLength={50}
            required
          />
          <CommonInput
            label="학번"
            name="studentId"
            defaultValue={profile.studentId}
            maxLength={30}
            required
          />
          <CommonInput
            label="이메일"
            name="email"
            type="email"
            defaultValue={profile.email}
            autoComplete="email"
            maxLength={254}
            required
          />
          <BadgeChoices
            label="전공"
            name="majors"
            options={majorOptions}
            defaultValues={profile.majors}
          />
          {error && (
            <p className="profile-settings-error" role="alert">
              {error}
            </p>
          )}
          <div className="profile-settings-actions">
            <CommonButton type="submit" loading={saving}>저장</CommonButton>
            <span role="status">{feedback}</span>
          </div>
        </form>
      </section>

      <section
        className="profile-settings-card"
        aria-labelledby="profile-password"
      >
        <h2 id="profile-password">비밀번호</h2>
        <p>계정 인증 기능이 연결되면 비밀번호를 변경할 수 있어요.</p>
        <CommonButton disabled>비밀번호 변경</CommonButton>
      </section>
    </main>
  );
}

export default ProfilePage;
