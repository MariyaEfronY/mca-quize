// ==========================================
// ADMIN TYPES
// ==========================================

export interface Admin {
  id: string;
  name: string;
  email: string;
  role: "super_admin" | "event_admin";
  eventId: string | null;
}

export interface AuthResponse {
  success: boolean;
  authenticated?: boolean;
  message?: string;
  admin?: Admin;
  permissions?: {
    canManageAllEvents: boolean;
    canManageAssignedEvent: boolean;
  };
}

// ==========================================
// EVENT TYPES
// ==========================================

export type EventStatus = "draft" | "published" | "ongoing" | "completed";

export interface EventData {
  _id: string;
  eventName: string;
  eventCode: string;
  description?: string;
  eventDate?: string | null;
  status: EventStatus;
  totalRounds: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface EventsResponse {
  success: boolean;
  count: number;
  events: EventData[];
  message?: string;
}

export interface EventResponse {
  success: boolean;
  event: EventData;
  message?: string;
}

export interface CreateEventPayload {
  eventName: string;
  eventCode: string;
  description?: string;
  eventDate: string;
  totalRounds: number;
}

// ==========================================
// TEAM TYPES
// ==========================================

export interface TeamMember {
  name: string;
  registrationNumber: string;
  email?: string;
  department?: string;
}

export interface TeamData {
  _id: string;
  eventId:
    | string
    | {
        _id: string;
        eventName: string;
        eventCode: string;
      };
  teamName: string;
  teamCode: string;
  members: TeamMember[];
  teamOrder: number;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface TeamsResponse {
  success: boolean;
  count?: number;
  teams: TeamData[];
  message?: string;
}

export interface TeamResponse {
  success: boolean;
  team: TeamData;
  message?: string;
}

export interface CreateTeamPayload {
  eventId: string;
  teamName: string;
  teamCode: string;
  members: TeamMember[];
  teamOrder: number;
}

// ==========================================
// COMMON API REQUEST
// ==========================================

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(endpoint, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.message || "Something went wrong.");
  }

  return data as T;
}

// ==========================================
// AUTHENTICATION API
// ==========================================

export async function loginAdmin(
  email: string,
  password: string,
): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function getCurrentAdmin(): Promise<AuthResponse> {
  return apiRequest<AuthResponse>("/api/auth/me", {
    method: "GET",
    cache: "no-store",
  });
}

export async function logoutAdmin(): Promise<void> {
  await apiRequest("/api/auth/logout", {
    method: "POST",
  });
}

// ==========================================
// EVENT MANAGEMENT API
// ==========================================

export async function getEvents(): Promise<EventsResponse> {
  return apiRequest<EventsResponse>("/api/events", {
    method: "GET",
    cache: "no-store",
  });
}

export async function getEvent(eventId: string): Promise<EventResponse> {
  return apiRequest<EventResponse>(`/api/events/${eventId}`, {
    method: "GET",
    cache: "no-store",
  });
}

export async function createEvent(
  payload: CreateEventPayload,
): Promise<EventResponse> {
  return apiRequest<EventResponse>("/api/events", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateEvent(
  eventId: string,
  payload: Partial<CreateEventPayload> & {
    status?: EventStatus;
  },
): Promise<EventResponse> {
  return apiRequest<EventResponse>(`/api/events/${eventId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function deleteEvent(
  eventId: string,
): Promise<{ success: boolean; message: string }> {
  return apiRequest(`/api/events/${eventId}`, {
    method: "DELETE",
  });
}

// ==========================================
// TEAM MANAGEMENT API
// ==========================================

export async function getTeams(eventId?: string): Promise<TeamsResponse> {
  const query = eventId ? `?eventId=${encodeURIComponent(eventId)}` : "";

  return apiRequest<TeamsResponse>(`/api/teams${query}`, {
    method: "GET",
    cache: "no-store",
  });
}

export async function getTeam(teamId: string): Promise<TeamResponse> {
  return apiRequest<TeamResponse>(`/api/teams/${teamId}`, {
    method: "GET",
    cache: "no-store",
  });
}

export async function createTeam(
  payload: CreateTeamPayload,
): Promise<TeamResponse> {
  return apiRequest<TeamResponse>("/api/teams", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateTeam(
  teamId: string,
  payload: Partial<CreateTeamPayload>,
): Promise<TeamResponse> {
  return apiRequest<TeamResponse>(`/api/teams/${teamId}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

// ==========================================
// ROUND 1 QUESTION TYPES
// ==========================================

export type QuestionContentType = "text" | "image" | "text_image";

export interface QuestionMedia {
  s3Key: string;
  contentType: string;
  fileName: string;
  fileSize: number;
}

export interface Round1Option {
  label: "A" | "B" | "C" | "D";
  type: QuestionContentType;
  text?: string;
  media?: QuestionMedia;
}

export interface Round1Question {
  _id: string;
  eventId: string;
  questionNumber: number;
  type: QuestionContentType;
  text?: string;
  media?: QuestionMedia;
  options: Round1Option[];
  correctOption: "A" | "B" | "C" | "D";
  marks: number;
  negativeMarks: number;
  status?: string;
  createdAt?: string;
}

export interface Round1QuestionsResponse {
  success: boolean;
  count?: number;
  questions: Round1Question[];
  message?: string;
}

export interface Round1QuestionResponse {
  success: boolean;
  message?: string;
  question: Round1Question;
}

export interface CreateRound1QuestionPayload {
  eventId: string;
  questionNumber: number;
  type: QuestionContentType;
  text?: string;
  media?: QuestionMedia;
  options: Round1Option[];
  correctOption: "A" | "B" | "C" | "D";
  marks: number;
  negativeMarks: number;
}

// ==========================================
// S3 MEDIA TYPES
// ==========================================

export interface MediaUploadUrlResponse {
  success: boolean;
  uploadUrl: string;
  s3Key: string;
  expiresIn: number;
  contentType: string;
  fileSize: number;
}

export interface MediaConfirmResponse {
  success: boolean;
  media: QuestionMedia;
  message?: string;
}

// ==========================================
// ROUND 1 QUESTION API
// ==========================================

export async function getRound1Questions(
  eventId: string,
): Promise<Round1QuestionsResponse> {
  return apiRequest<Round1QuestionsResponse>(
    `/api/questions/round-1?eventId=${encodeURIComponent(eventId)}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function createRound1Question(
  payload: CreateRound1QuestionPayload,
): Promise<Round1QuestionResponse> {
  return apiRequest<Round1QuestionResponse>("/api/questions/round-1", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function archiveRound1Question(
  questionId: string,
  eventId: string,
): Promise<{ success: boolean; message: string }> {
  return apiRequest(
    `/api/questions/${questionId}?eventId=${encodeURIComponent(eventId)}&roundNumber=1`,
    {
      method: "DELETE",
    },
  );
}

// ==========================================
// S3 MEDIA UPLOAD API
// ==========================================

export async function requestMediaUploadUrl(payload: {
  eventId: string;
  roundNumber: number;
  questionNumber: number;
  fileName: string;
  contentType: string;
  fileSize: number;
}): Promise<MediaUploadUrlResponse> {
  return apiRequest<MediaUploadUrlResponse>("/api/media/upload-url", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function confirmMediaUpload(payload: {
  eventId: string;
  s3Key: string;
  contentType: string;
}): Promise<MediaConfirmResponse> {
  return apiRequest<MediaConfirmResponse>("/api/media/confirm", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// ==========================================
// ROUND 2 RAPID FIRE TYPES
// ==========================================

export interface Round2Question {
  _id: string;
  eventId: string;
  questionNumber: number;
  text: string;
  marks: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Round2QuestionsResponse {
  success: boolean;
  count?: number;
  questions: Round2Question[];
  message?: string;
}

export interface Round2QuestionResponse {
  success: boolean;
  question: Round2Question;
  message?: string;
}

export interface CreateRound2QuestionPayload {
  eventId: string;
  questionNumber: number;
  text: string;
  marks: number;
}

// ==========================================
// ROUND 2 API FUNCTIONS
// ==========================================

export async function getRound2Questions(
  eventId: string,
): Promise<Round2QuestionsResponse> {
  return apiRequest<Round2QuestionsResponse>(
    `/api/questions/round-2?eventId=${encodeURIComponent(eventId)}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function createRound2Question(
  payload: CreateRound2QuestionPayload,
): Promise<Round2QuestionResponse> {
  return apiRequest<Round2QuestionResponse>("/api/questions/round-2", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateRound2Question(
  questionId: string,
  payload: Partial<CreateRound2QuestionPayload>,
): Promise<Round2QuestionResponse> {
  return apiRequest<Round2QuestionResponse>(`/api/questions/${questionId}`, {
    method: "PATCH",
    body: JSON.stringify({
      ...payload,
      roundNumber: 2,
    }),
  });
}

export async function deleteRound2Question(
  questionId: string,
): Promise<{ success: boolean; message: string }> {
  return apiRequest(`/api/questions/${questionId}?roundNumber=2`, {
    method: "DELETE",
  });
}

// ==========================================
// ROUND 3 QUESTION TYPES
// ==========================================

export interface Round3Question {
  _id: string;
  eventId: string;
  questionNumber: number;
  text: string;
  marks: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Round3QuestionsResponse {
  success: boolean;
  count?: number;
  questions: Round3Question[];
  message?: string;
}

export interface Round3QuestionResponse {
  success: boolean;
  question: Round3Question;
  message?: string;
}

export interface CreateRound3QuestionPayload {
  eventId: string;
  questionNumber: number;
  text: string;
  marks: number;
}

// ==========================================
// ROUND 3 API FUNCTIONS
// ==========================================

export async function getRound3Questions(
  eventId: string,
): Promise<Round3QuestionsResponse> {
  return apiRequest<Round3QuestionsResponse>(
    `/api/questions/round-3?eventId=${encodeURIComponent(eventId)}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function createRound3Question(
  payload: CreateRound3QuestionPayload,
): Promise<Round3QuestionResponse> {
  return apiRequest<Round3QuestionResponse>("/api/questions/round-3", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteRound3Question(
  questionId: string,
): Promise<{ success: boolean; message: string }> {
  return apiRequest(`/api/questions/${questionId}?roundNumber=3`, {
    method: "DELETE",
  });
}

// ==========================================
// TEAM ASSIGNMENT TYPES
// ==========================================

export interface TeamAssignmentData {
  _id: string;
  eventId: string;
  teamId: string;
  roundNumber: 1 | 2 | 3;
  questionIds: string[];
  isLocked: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AssignmentsResponse {
  success: boolean;
  count?: number;
  assignments: TeamAssignmentData[];
  message?: string;
}

export interface AssignmentResponse {
  success: boolean;
  assignment: TeamAssignmentData;
  message?: string;
}

export interface CreateAssignmentPayload {
  eventId: string;
  teamId: string;
  roundNumber: 1 | 2 | 3;
  questionIds: string[];
}

// ==========================================
// ASSIGNMENT API FUNCTIONS
// ==========================================

export async function getAssignments(
  eventId: string,
  roundNumber: 1 | 2 | 3,
): Promise<AssignmentsResponse> {
  return apiRequest<AssignmentsResponse>(
    `/api/assignments?eventId=${encodeURIComponent(eventId)}&roundNumber=${roundNumber}`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
}

export async function createAssignment(
  payload: CreateAssignmentPayload,
): Promise<AssignmentResponse> {
  return apiRequest<AssignmentResponse>("/api/assignments", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function getTeamAssignment(
  teamId: string,
): Promise<AssignmentsResponse> {
  return apiRequest<AssignmentsResponse>(`/api/assignments/team/${teamId}`, {
    method: "GET",
    cache: "no-store",
  });
}

export async function lockAssignment(
  assignmentId: string,
): Promise<AssignmentResponse> {
  return apiRequest<AssignmentResponse>(
    `/api/assignments/${assignmentId}/lock`,
    {
      method: "PATCH",
    },
  );
}
