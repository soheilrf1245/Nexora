import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-5 py-20 text-center">
      <h1 className="text-2xl font-semibold">صفحه پیدا نشد</h1>
      <Link href="/" className="mt-6 inline-block text-sm">
        بازگشت به خانه
      </Link>
    </main>
  );
}
