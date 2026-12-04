/**
 * LAB 08.1 - Split a big migration so parallel agents don't collide.
 * Instructions, worked example and hints: see 01-task-split.md
 * Run: node 08-agent-fleet-ops/labs/01-task-split.ts
 */
import { check, finish } from '../../lib/sim.ts';

type Task = { id: string; files: string[] };

type Wave = { ids: string[]; files: Set<string> };

const tasks: Task[] = [
  { id: 't1', files: ['a.ts', 'b.ts'] },
  { id: 't2', files: ['b.ts', 'c.ts'] },
  { id: 't3', files: ['d.ts'] },
  { id: 't4', files: ['e.ts', 'a.ts'] },
  { id: 't5', files: ['f.ts'] },
  { id: 't6', files: ['c.ts', 'g.ts'] },
  { id: 't7', files: ['h.ts'] },
  { id: 't8', files: ['g.ts', 'd.ts'] },
];

function partition(tasksToSchedule: Task[]): string[][] {
  const waves: Wave[] = [];

  for (const task of tasksToSchedule) {
    /**
     * TODO: place `task` into the first wave sharing no file with it, else open a new wave.
     * Fit test: waves.find((wave) => !task.files.some((file) => wave.files.has(file)))
     * Found: push task.id to wave.ids and add task.files to wave.files.
     * Not found: push { ids: [task.id], files: new Set(task.files) }.
     */
  }

  return waves.map((wave) => wave.ids);
}

function findTaskFiles(taskId: string): string[] {
  return tasks.find((task) => task.id === taskId)!.files;
}

function hasNoSharedFiles(waveTaskIds: string[]): boolean {
  const seenFiles = new Set<string>();

  return waveTaskIds.every((taskId) => {
    return findTaskFiles(taskId).every((file) => {
      if (seenFiles.has(file)) {
        return false;
      }

      seenFiles.add(file);

      return true;
    });
  });
}

const waves = partition(tasks);

console.log(
  waves
    .map((waveTaskIds, index) => {
      return `wave ${index + 1}: ${waveTaskIds.join(', ')}`;
    })
    .join('\n'),
);

const noConflicts = waves.every(hasNoSharedFiles);

check(
  'every task is scheduled exactly once',
  waves.flat().sort().join() ===
    tasks
      .map((task) => task.id)
      .sort()
      .join(),
);
check('no two tasks in a wave share a file', noConflicts);
check(
  '2 waves are enough (t1 and t2 conflict, so 1 is impossible)',
  waves.length === 2,
  `(got ${waves.length})`,
);
finish();

/**
 * REFLECTION (answer as bullets; model answers are in labs/ANSWERS.md)
 *
 * 1. Wave 2 must start AFTER wave 1 is merged, from the updated main. Why not start it at the same time?
 *
 * 2. After merging each branch, what must you re-run before the next merge?
 *
 * 3. Greedy isn't always optimal. When is "fewest waves" the wrong goal?
 *
 * 4. What would you monitor in fleet telemetry to notice that several agents stalled the same way?
 */
