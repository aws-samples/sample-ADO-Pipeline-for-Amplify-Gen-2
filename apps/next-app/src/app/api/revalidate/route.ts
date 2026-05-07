import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

/**
 * On-demand revalidation endpoint.
 *
 * POST /api/revalidate?path=/posts&secret=<token>
 *
 * The secret must match the REVALIDATE_SECRET env var set on the
 * Next.js server function (configure it in sst.config.ts via
 * `environment`). Skipping the secret returns 401.
 *
 * This exists to showcase the API-routes path through SST's SSR
 * Lambda. For real production use you would also validate the
 * path against an allow-list.
 */
export async function POST(request: Request) {
	const { searchParams } = new URL(request.url);
	const path = searchParams.get("path");
	const secret = searchParams.get("secret");

	const expected = process.env.REVALIDATE_SECRET;
	if (!expected || secret !== expected) {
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
		usage: "POST /api/revalidate?path=<path>&secret=<token>",
	});
}
