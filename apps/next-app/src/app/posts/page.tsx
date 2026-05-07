import { Link } from "@repo/ui/link";

// SSG + ISR. The page is statically generated at build time and
// regenerated at most once every 60 seconds. The SST Ion Nextjs
// construct wires this up via the revalidation DynamoDB table +
// SQS queue you saw provisioned during deploy.
export const revalidate = 60;

type Post = { id: number; title: string };

async function getPosts(): Promise<Post[]> {
	const res = await fetch(
		"https://jsonplaceholder.typicode.com/posts?_limit=8",
		{ next: { revalidate: 60 } }
	);
	if (!res.ok) throw new Error(`Failed to load posts: ${res.status}`);
	return res.json();
}

export const metadata = {
	title: "Posts (SSG + ISR) | NextJs",
};

export default async function PostsPage() {
	const posts = await getPosts();
	const renderedAt = new Date().toISOString();

	return (
		<main className="container wide">
			<h1 className="title">
				Posts <span>ISR</span>
			</h1>
			<p className="description">
				Statically generated, revalidated every 60 seconds. First render
				cached at {renderedAt}. Reload to see the cached copy; after a
				minute the next request triggers a background refresh.
			</p>

			<ul className="list">
				{posts.map((p) => {
					const slug = `${p.id}-${p.title
						.toLowerCase()
						.replace(/[^a-z0-9]+/g, "-")
						.slice(0, 40)}`;
					return (
						<li key={p.id} className="card">
							<Link href={`/posts/${slug}`} newTab={false}>
								<h3>{p.title}</h3>
							</Link>
						</li>
					);
				})}
			</ul>

			<p className="description">
				<Link href="/" newTab={false}>
					← Home
				</Link>
			</p>
		</main>
	);
}
