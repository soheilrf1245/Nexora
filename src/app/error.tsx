"use client";

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-lg px-5 py-20 text-center">
      <h1 className="text-2xl font-semibold">مشکلی در نمایش این صفحه پیش آمد</h1>
      <p className="mt-3 text-sm leading-7 text-muted-foreground">دوباره تلاش کنید. اگر تکرار شد، کمی بعد برگردید.</p>
      <button className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground" onClick={reset} type="button">
        تلاش دوباره
      </button>
    </main>
  );
}
