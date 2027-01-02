from typing import Any, Literal
from pydantic import BaseModel, Field


EvidenceStatus = Literal["verified", "flagged", "cleared"]


class TelemetryLogsIn(BaseModel):
    totalEdits: int = Field(default=0, ge=0, le=10000000)
    editsInWindow: int = Field(default=0, ge=0, le=10000000)
    windowHistory: list[dict[str, Any]] = Field(default_factory=list, max_length=1000)
    pasteEvents: list[dict[str, Any]] = Field(default_factory=list, max_length=1000)
    flaggedPastes: int = Field(default=0, ge=0, le=1000000)
    tabSwitches: int = Field(default=0, ge=0, le=1000000)


class SubmissionRunRequest(BaseModel):
    taskId: str = "task-fastapi-001"
    candidateId: str = "BC-104"
    code: str = Field(max_length=16000)
    telemetryLogs: TelemetryLogsIn = Field(default_factory=TelemetryLogsIn)


class TestCaseResultOut(BaseModel):
    id: str
    name: str
    passed: bool
    detail: str


class SubmissionRunOut(BaseModel):
    candidateId: str
    codingScore: int
    engine: str
    taskId: str
    submittedAt: str
    passedCount: int
    totalCount: int
    results: list[TestCaseResultOut]
    trustSignal: Literal["verified", "flagged"]
    submissionId: str


class VivaSubmitRequest(BaseModel):
    candidateId: str = "BC-104"
    taskId: str = "task-fastapi-001"
    submissionId: str = Field(min_length=1)
    answers: dict[str, str] = Field(default_factory=dict)
    durationUsed: int = 0
    passedCount: int = 0
    totalCount: int = 5
    flaggedPastes: int = Field(default=0, ge=0, le=1000000)


class VivaSubmitOut(BaseModel):
    engine: str = "server-rubric"
    vivaScore: int
    defenseRating: str
    rubricScore: int
    redactedAnswers: dict[str, str]
    token: str
    claims: dict[str, Any]


class ProofVerifyRequest(BaseModel):
    token: str = Field(max_length=12000)


class ProofVerifyOut(BaseModel):
    valid: bool
    reason: str | None = None
    header: dict[str, Any] | None = None
    claims: dict[str, Any] | None = None


class ReviewerDecisionRequest(BaseModel):
    status: EvidenceStatus
    note: str = ""


class CutoffUpdateRequest(BaseModel):
    cutoff: int = Field(ge=40, le=95)


class RevealConfirmRequest(BaseModel):
    reason: str = "Final interview panel shortlist"


class PublishLiveRequest(BaseModel):
    submissionId: str = Field(min_length=1)
    candidateId: str = "BC-104"
    taskId: str = "task-fastapi-001"
    passedCount: int = 0
    totalCount: int = 5
    vivaScore: int = 0
    defenseRating: str = "Pending defense"
    answers: dict[str, str] = Field(default_factory=dict)
    telemetryLogs: TelemetryLogsIn = Field(default_factory=TelemetryLogsIn)


class HiddenCase(BaseModel):
    stdin: str = Field(max_length=2000)
    expectedOutput: str = Field(max_length=2000)

class TaskCreateRequest(BaseModel):
    jobOnly: bool = False
    id: str = Field(min_length=3, max_length=64, pattern=r"^[a-z0-9-]+$")
    role: str = Field(min_length=2, max_length=120)
    title: str = Field(min_length=3, max_length=160)
    durationMinutes: int = Field(default=25, ge=5, le=180)
    difficulty: str = Field(default="Day-One Practical", max_length=80)
    stack: list[str] = Field(default_factory=lambda: ["Python 3.11"])
    summary: str = Field(min_length=10, max_length=1000)
    requirements: list[str] = Field(default_factory=list)
    hiddenTestsPreview: list[str] = Field(default_factory=list)
    starterCode: str = Field(min_length=1, max_length=16000)
    solutionHint: str = ""
    hiddenCases: list[HiddenCase] = Field(default_factory=list, max_length=5)


class ProblemTwinRequest(BaseModel):
    rawProblem: str = Field(min_length=15, max_length=6000)
    companyTerms: list[str] = Field(default_factory=list, max_length=25)
    targetRole: str = Field(default="Backend Developer Intern", min_length=2, max_length=120)
    durationMinutes: int = Field(default=25, ge=5, le=180)


class TwistRunOut(BaseModel):
    taskId: str
    twistTitle: dict[str, str]
    twistPrompt: dict[str, str]
    passedCount: int
    totalCount: int
    results: list[TestCaseResultOut]
    engine: str
    evaluatedAt: str


class UserRoleUpdateRequest(BaseModel):
    userId: str = Field(min_length=1, max_length=254)
    role: Literal["candidate", "reviewer", "recruiter"]


class CandidateProfileRequest(BaseModel):
    fullName: str = Field(default="", max_length=120)
    college: str = Field(default="", max_length=160)
    degree: str = Field(default="", max_length=120)
    graduationYear: str = Field(default="", max_length=16)
    cgpa: str = Field(default="", max_length=24)
    city: str = Field(default="", max_length=80)
    skills: list[str] = Field(default_factory=list, max_length=20)
    portfolioUrl: str = Field(default="", max_length=300)


class RecruiterProfileRequest(BaseModel):
    fullName: str = Field(default="", max_length=120)
    title: str = Field(default="", max_length=120)
    organization: str = Field(default="", max_length=160)
    industry: str = Field(default="", max_length=80)
    city: str = Field(default="", max_length=80)
    companySize: str = Field(default="", max_length=40)
    website: str = Field(default="", max_length=300)
    aboutCompany: str = Field(default="", max_length=600)
    focusSkills: list[str] = Field(default_factory=list, max_length=20)


class HealthOut(BaseModel):
    status: str
    store: Literal["supabase", "sqlite-local"]
    environment: str
    ok: bool = True
    judge0: dict[str, Any] = Field(default_factory=dict)
    ai: dict[str, Any] = Field(default_factory=dict)

class InterviewInviteRequest(BaseModel):
    candidateId: str = Field(min_length=1, max_length=100)


class InterviewResponseRequest(BaseModel):
    decision: Literal["accepted", "declined"]
