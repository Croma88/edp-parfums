import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-site py-32 text-center">
      <h1 className="text-[56px]">This page has evaporated</h1>
      <p className="mx-auto mt-4 max-w-md text-[15px] text-stone-600">The link may be old, or the fragrance may no longer be in our collection.</p>
      <div className="mt-10 flex justify-center gap-3">
        <Link href="/shop" className="btn-dark">Explore the collection</Link>
        <Link href="/" className="btn-outline">Home</Link>
      </div>
    </div>
  );
}
