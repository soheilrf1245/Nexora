import Link from "next/link";
import { Suspense } from "react";

export const metadata = { title: "تأیید ایمیل" };

export default function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  return (
    <Suspense fallback={<main className="mx-auto max-w-md px-5 py-16 text-sm text-muted-foreground">در حال بارگذاری...</main>}>
      <Verify searchParams={searchParams} />
    </Suspense>
  );
}

async function Verify({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string }> }) {
  const query = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5">
      <h1 className="text-2xl font-semibold">تأیید ایمیل</h1>
      <p className="mt-3 leading-8 text-muted-foreground">
        {query.error
          ? "تأیید ایمیل انجام نشد. از صفحه ورود، دوباره درخواست تأیید بدهید."
          : "پیوند تأیید ارسال شد. در محیط توسعه ایمیل‌ها را در Mailpit به نشانی localhost:8025 ببینید."}
      </p>
      <Link href="/login" className="mt-6 text-sm">
        بازگشت به ورود
      </Link>
    </main>
  );
}
