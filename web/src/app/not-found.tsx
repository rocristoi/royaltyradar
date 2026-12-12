import { useTranslations } from "next-intl";

import { NavLink } from "@/lib/navigation";

export default function NotFound() {
  const t = useTranslations("notFound");
  return (
    <main className="rr-main pg-plain">
      <div className="plain-head pt-[54px]">
        <p className="font-display hero-title m-0 text-gray-dim">404</p>
        <h1 className="font-display m-0 mt-6 text-[40px]">{t("title")}</h1>
        <NavLink href="/" className="btn-main btn-lg mt-10">
          {t("back")}
        </NavLink>
      </div>
    </main>
  );
}
