import type { Issue } from "./types";

/** The song page, opened on one of its problems. */
export const fixHref = (i: Pick<Issue, "song_id" | "territory" | "error_type">) =>
  `/songs/${encodeURIComponent(i.song_id)}?fix=${i.territory}-${i.error_type}`;
