import { notFound } from "next/navigation";
import { Link } from "@repo/ui/link";

// Pre-render the first few post pages at build time, then fall
// back to ISR for anything not in the initial set.
export const revalidate = 60;

type Post = { id: number; title: string; body: string };

function parsePostId(slug: string): string | null {
	const id = slug.split("-")[0];
	if (!id || !/^\d+$/.test(id)) return null;
	return id;
}

async function getPost(id: string): Promise<Post | null> {
	const res = await fetch(
		`https://jsonplaceholder.typicode.com/posts/${encodeURIComponent(id)}`,
		{
			next: { revalidate: 60 },
		}
	);
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`Failed to load post ${id}: ${res.status}`);
	return res.json();
}

export async function generateStaticParams() {
	const res = await fetch(
		"https://jsonplaceholder.typicode.com/posts?_limit=4",
		{ next: { revalidate: 60 } }
	);
	const posts: Post[] = await res.json();
	return posts.map((p) => ({
		slug: `${p.id}-${p.title
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.slice(0, 40)}`,
	}));
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	const id = parsePostId(slug);
	if (!id) return { title: "Not found" };
	const post = await getPost(id);
	return {
		title: post ? `${post.title} | Posts` : "Not found",
	};
}

export default async function PostDetail({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	const id = parsePostId(slug);
	if (!id) notFound();
	const post = await getPost(id);
	if (!post) notFound();

	const renderedAt = new Date().toISOString();

	return (
		<main className="container wide">
			<h1 className="title">
				{post.title} <span>ISR</span>
			</h1>
			<p className="description">Snapshot cached at {renderedAt}.</p>

			<article className="card">
				<p>{post.body}</p>
			</article>

			<p className="description">
				<Link href="/posts" newTab={false}>
					← All posts
				</Link>
			</p>
		</main>
	);
}
