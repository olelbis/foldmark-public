// SPDX-License-Identifier: GPL-3.0-only

/** Alignment markers are shared by Visual tables and safe HTML export. */
export type TableAlignment = "left" | "center" | "right" | "";

export function tableAlignments(delimiter: string): TableAlignment[] {
  return delimiter.trim().replace(/^\||\|$/g, "").split("|").map((cell) => {
    const marker = cell.trim();
    if (marker.startsWith(":") && marker.endsWith(":")) { return "center"; }
    if (marker.endsWith(":")) { return "right"; }
    if (marker.startsWith(":")) { return "left"; }
    return "";
  });
}
