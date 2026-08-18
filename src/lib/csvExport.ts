import type { CmfItem } from "./types";

/**
 * CSV 직렬화 — 자주 쓰이는 컬럼 우선, 누락 필드는 빈문자.
 * Excel/한글환경 호환성을 위해 BOM 포함.
 * (원본 lib/firestore.ts 의 itemsToCsv 를 Firestore 의존 없이 발췌)
 */
const CSV_COLUMNS: (keyof CmfItem | string)[] = [
  "id",
  "무게",
  "업체명",
  "No",
  "comp",
  "width",
  "mount",
  "cost",
  "color",
  "colorCodes",
  "조직",
  "전화번호",
  "장소",
  "아카이빙",
  "useStatus",
  "useIn",
  "gender",
  "releaseYear",
  "collectionName",
  "sampleLocation",
  "createdAt",
  "updatedAt",
];

function csvCell(v: any): string {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.join("/");
  if (typeof v === "object" && v.toDate) {
    try {
      return new Date(v.toDate()).toISOString();
    } catch {
      return "";
    }
  }
  const s = String(v);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function itemsToCsv(items: CmfItem[]): string {
  const header = CSV_COLUMNS.join(",");
  const rows = items.map((it) =>
    CSV_COLUMNS.map((col) => csvCell((it as any)[col])).join(",")
  );
  return "﻿" + [header, ...rows].join("\r\n");
}
