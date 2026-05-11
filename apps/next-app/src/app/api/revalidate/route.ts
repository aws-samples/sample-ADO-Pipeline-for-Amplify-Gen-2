import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

/**
 * On-demand revalidation endpoint.
 *
 * POST /api/revalidate?path=/posts
 * Authorization: Bearer <token>
 *
 * The bearer token must match the REVALIDATE_SECRET env var set on
 * the Next.js server function (configure it in sst.config.ts via
 * `environment`). Missing or invalid token returns 401.
 *
 * This exists to showcase the API-routes path through SST's SSR
 * Lambda. For real production use you would also validate the
 * path against an allow-list.
 */
export async function POST(request: Request) {
	const { searchParams } = new URL(request.url);
	const path = searchParams.get("path");

	const expected = process.env.REVALIDATE_SECRET;
	const authHeader = request.headers.get("authorization");
	const token = authHeader?.startsWith("Bearer ")
		? authHeader.slice(7)
		: null;

	if (!expected || token !== expected) {
		return NextResponse.json(
			{ revalidated: false, error: "unauthorized" },
			{
				status: 401,
			}
		);
	}

	if (!path) {
		return NextResponse.json(
			{ revalidated: false, error: "missing path" },
			{
				status: 400,
			}
		);
	}

	try {
		revalidatePath(path);
		return NextResponse.json({ revalidated: true, path, now: Date.now() });
	} catch (err) {
		const message = err instanceof Error ? err.message : "unknown error";
		return NextResponse.json(
			{ revalidated: false, error: message },
			{
				status: 500,
			}
		);
	}
}

export async function GET() {
	return NextResponse.json({
		usage:
			'POST /api/revalidate?path=<path> with header "Authorization: Bearer <token>"',
	});
}
