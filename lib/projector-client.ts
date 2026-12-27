const PROJECTOR_TOKEN_KEY = "bootfete_projector_token";

export function saveProjectorToken(token: string) {
  sessionStorage.setItem(PROJECTOR_TOKEN_KEY, token);
}

export function getProjectorToken() {
  return sessionStorage.getItem(PROJECTOR_TOKEN_KEY);
}

export function clearProjectorToken() {
  sessionStorage.removeItem(PROJECTOR_TOKEN_KEY);
}

async function projectorFetch(url: string) {
  const token = getProjectorToken();

  if (!token) {
    throw new Error("Projector token not found");
  }

  const response = await fetch(url, {
    method: "GET",

    headers: {
      Authorization: `Bearer ${token}`,
    },

    cache: "no-store",
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Projector request failed");
  }

  return data;
}

export async function verifyProjector() {
  return projectorFetch("/api/projector/verify");
}

export async function getProjectorLiveState(roundNumber: number) {
  return projectorFetch(`/api/projector/live/${roundNumber}`);
}

export async function projectorHeartbeat() {
  return projectorFetch("/api/projector/heartbeat");
}
