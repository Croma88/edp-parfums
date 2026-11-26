import Link from "next/link";

export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center bg-ivory px-6 text-center">
      <div>
        <h1 className="text-[56px]">This page has evaporated</h1>
        <p className="mx-auto mt-4 max-w-md text-[15px] text-stone-600">The link may be old, or the page may have moved.</p>
        <Link href="/" className="btn-dark mt-10">Return home</Link>
      </div>
    </div>
  );
}
