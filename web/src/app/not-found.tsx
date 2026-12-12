import Link from "next/link";
import { useTranslations } from "next-intl";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <div className="pt-10 md:pt-24">
      <p className="font-display text-hero m-0 text-gray-dim">404</p>
      <h1 className="font-display m-0 mt-6 text-[28px]">{t("title")}</h1>
      <Link href="/" className="mt-8 inline-flex min-h-11 items-center text-sm font-semibold underline decoration-gray-dim underline-offset-4">
        {t("back")}
      </Link>
    </div>
  );
}
