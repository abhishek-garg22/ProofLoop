// Central place for API calls. Future features (auth, etc.) will be added here.

async function request(path) {
  const response = await fetch(path);

  // Parse JSON even for error statuses (e.g. 503), because the body is useful.
  let data = null;
  try {
    data = await response.json();
  } catch {
    // Response had no JSON body
  }

  return { ok: response.ok, status: response.status, data };
}

// GET /api/health  (API only, no database)
export async function getHealth() {
  const { ok, status, data } = await request("/api/health");
  if (!ok || !data) {
    throw new Error(`Health check failed (status ${status})`);
  }
  return data;
}

// GET /api/health/db  (returns data for both 200 and 503)
export async function getDbHealth() {
  const { status, data } = await request("/api/health/db");
  if (!data) {
    throw new Error(`Database health check failed (status ${status})`);
  }
  return data;
}
