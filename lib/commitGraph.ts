
export type CommitLaneRow = {
  lane: number;
  inLanes: number[];
  outLanes: number[];
  newLanes: number[];
  startsLane: boolean;
};

type CommitLike = { sha: string; parents: string[] };

export function buildCommitLanes(commits: CommitLike[]): CommitLaneRow[] {
  const lanes: (string | null)[] = [];
  const rows: CommitLaneRow[] = [];

  for (const commit of commits) {
    let lane = lanes.indexOf(commit.sha);
    const startsLane = lane === -1;
    const inLanes = lanes.reduce<number[]>(
      (acc, expect, i) => (expect !== null ? [...acc, i] : acc),
      [],
    );

    if (startsLane) {
      lane = lanes.length;
      lanes.push(commit.sha);
    }
    lanes[lane] = commit.parents[0] ?? null;
    const newLanes: number[] = [];
    for (const parent of commit.parents.slice(1)) {
      lanes.push(parent);
      newLanes.push(lanes.length - 1);
    }

    const outLanes = lanes.reduce<number[]>(
      (acc, expect, i) => (expect !== null ? [...acc, i] : acc),
      [],
    );
    rows.push({ lane, inLanes, outLanes, newLanes, startsLane });
  }

  return rows;
}

export function commitLaneCount(rows: CommitLaneRow[]): number {
  return rows.reduce(
    (max, row) =>
      Math.max(
        max,
        row.lane + 1,
        ...row.inLanes.map((l) => l + 1),
        ...row.outLanes.map((l) => l + 1),
      ),
    0,
  );
}
