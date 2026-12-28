from typing import Any, Literal
from pydantic import BaseModel, Field


EvidenceStatus = Literal["verified", "flagged", "cleared"]


class TelemetryLogsIn(BaseModel):
    totalEdits: int = 0
    editsInWindow: int = 0
    windowHistory: list[dict[str, Any]] = Field(default_factory=list)
    pasteEvents: list[dict[str, Any]] = Field(default_factory=list)
    flaggedPastes: int = 0
    tabSwitches: int = 0


class SubmissionRunRequest(BaseModel):
    taskId: str = "task-fastapi-001"
    candidateId: str = "BC-104"
    code: str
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
    flaggedPastes: int = 0


class VivaSubmitOut(BaseModel):
    vivaScore: int
    defenseRating: str
    rubricScore: int
    redactedAnswers: dict[str, str]
    token: str
    claims: dict[str, Any]


class ProofVerifyRequest(BaseModel):
    token: str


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


class TaskCreateRequest(BaseModel):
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


class UserRoleUpdateRequest(BaseModel):
    userId: str = Field(min_length=1)
    role: Literal["candidate", "reviewer", "recruiter"]


class HealthOut(BaseModel):
    status: str
    store: Literal["supabase", "sqlite-local"]
    environment: str
