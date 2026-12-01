import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const CHECK_STEP_NAME = "Check endpoint status";

export function findVerifiedCheckTimestamp(jobs) {
	if (!Array.isArray(jobs)) return null;
	for (const job of jobs) {
		const steps = Array.isArray(job?.steps) ? job.steps : [];
		for (const step of steps) {
			if (
				step?.name === CHECK_STEP_NAME &&
				step?.conclusion === "success" &&
				typeof step?.completed_at === "string" &&
				Number.isFinite(Date.parse(step.completed_at))
			) {
				return step.completed_at;
			}
		}
	}
	return null;
}

export async function resolveLatestObservedUntil({
	repo,
	token,
	apiBase = "https://api.github.com",
	fetchImpl = fetch,
}) {
	if (!repo || !token) return null;
	const headers = {
		Accept: "application/vnd.github+json",
		Authorization: `Bearer ${token}`,
		"X-GitHub-Api-Version": "2022-11-28",
	};
	const runsResponse = await fetchImpl(
		`${apiBase}/repos/${repo}/actions/workflows/uptime.yml/runs?status=success&per_page=10`,
		{ headers, signal: AbortSignal.timeout(15_000) },
	);
	if (!runsResponse.ok) return null;
	const runsPayload = await runsResponse.json();
	const runs = Array.isArray(runsPayload?.workflow_runs)
		? runsPayload.workflow_runs
		: [];
	for (const run of runs) {
		if (!run?.id) continue;
		const jobsResponse = await fetchImpl(
			`${apiBase}/repos/${repo}/actions/runs/${run.id}/jobs`,
			{ headers, signal: AbortSignal.timeout(15_000) },
		);
		if (!jobsResponse.ok) continue;
		const jobsPayload = await jobsResponse.json();
		const verified = findVerifiedCheckTimestamp(jobsPayload?.jobs);
		if (verified) return verified;
	}
	return null;
}

async function main() {
	const repo = process.env.GITHUB_REPOSITORY ?? "";
	const token = process.env.GITHUB_TOKEN ?? "";
	if (!repo || !token) {
		console.log("Observed-until lookup skipped: missing repository or token");
		return;
	}
	const observedUntil = await resolveLatestObservedUntil({ repo, token });
	if (!observedUntil) {
		console.log("Observed-until lookup: no verified Uptime CI run found");
		return;
	}
	const envFile = process.env.GITHUB_ENV;
	if (envFile) {
		appendFileSync(envFile, `STATUS_OBSERVED_UNTIL=${observedUntil}\n`);
	}
	console.log(`Observed-until from verified Uptime CI: ${observedUntil}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
	main().catch((error) => {
		console.error(
			"Observed-until lookup failed:",
			error?.name || "UnknownError",
		);
	});
}
