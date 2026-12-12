import type { IssueRef } from "./requests";
import type { Issue } from "./types";

/** What client components need to know about an issue (plain data, so server pages can pass it). */
export const issueRef = <T extends IssueRef>(i: T): Pick<T, keyof IssueRef> => ({
  issue_id: i.issue_id,
  song_id: i.song_id,
  territory: i.territory,
  error_type: i.error_type,
  work_id: i.work_id,
});

/** Which problem of a song: territory, type and registered work (a song can have two works in one territory). */
export const fixKey = (i: Pick<Issue, "territory" | "error_type" | "work_id">) => `${i.territory}-${i.error_type}-${i.work_id}`;

/** The song page, opened on one of its problems. */
export const fixHref = (i: Pick<Issue, "song_id" | "territory" | "error_type" | "work_id">) =>
  `/songs/${encodeURIComponent(i.song_id)}?fix=${encodeURIComponent(fixKey(i))}`;
