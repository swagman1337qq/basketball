// Read-only NBA card audit. Default: 320,000 complete games in fresh generated
// worlds; --smoke checks the runner with 32 games. Never opens a saved league.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { evaluateCard } from './cardAccuracyHarness.mts';

const args = process.argv.slice(2);
const option = (key: string, fallback: string) => (args.includes(key) ? args[args.indexOf(key) + 1] : fallback);
const smoke = args.includes('--smoke');
const cardPath = path.resolve(option('--card', 'public/cards/bronny-james-2024-25.json'));
const output = path.resolve(option('--out', '.review/bronny-final-320k'));
const worlds = smoke ? 2 : 20,
  chunks = smoke ? 1 : 4,
  games = smoke ? 8 : 2000;
const workers = Math.max(1, Math.min(4, Number(option('--workers', '4')), os.availableParallelism()));
const seeds = Array.from({ length: worlds }, (_, i) => 321011 + i * 1009);
const minutes = 181 / 27;
const stable = (v: any): any =>
  Array.isArray(v)
    ? v.map(stable)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map(k => [k, stable(v[k])]),
        )
      : v;
const hash = (v: any) =>
  createHash('sha256')
    .update(JSON.stringify(stable(v)))
    .digest('hex');
const buildFields = ['pos', 'hgt', 'wt', 'wing', 'age', 'r', 'pot', 'intg', 'pers', 'ten', 'am'];
const card = JSON.parse(fs.readFileSync(cardPath, 'utf8'));
const buildHash = hash(Object.fromEntries(buildFields.map(k => [k, card[k] ?? null])));
const sourceFiles = execFileSync('git', ['ls-files', 'src/engine', 'src/data', 'scripts/cardAccuracyHarness.mts'], { encoding: 'utf8' })
  .trim()
  .split(/\r?\n/);
const sourceHash = createHash('sha256');
for (const file of sourceFiles) sourceHash.update(file).update('\0').update(fs.readFileSync(file)).update('\0');
const engineHash = sourceHash.digest('hex');
const config = {
  buildHash,
  engineHash,
  seeds,
  chunks,
  games,
  minutes,
  optionRank: 7,
  offset: 932011,
  modes: ['authored', 'ai'],
  expectedGames: worlds * chunks * games * 2,
};
const signature = hash(config);
const write = (file: string, value: any) => {
  fs.writeFileSync(file + '.next', JSON.stringify(value, null, 2));
  fs.renameSync(file + '.next', file);
};
const read = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8'));
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(a), Math.abs(b)), a + ' != ' + b);
const fields = ['pts', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'orb', 'drb', 'ast', 'stl', 'blk', 'tov', 'pf'];
function validate(result: any) {
  assert.equal(result.games, games);
  assert.ok(result.min > 0 && result.min <= 58);
  assert.ok(result.ovr >= 1 && result.ovr <= 99 && result.potential >= result.ovr);
  for (const key of fields) assert.ok(Number.isFinite(result.raw[key]) && result.raw[key] >= 0, key);
  for (const key of ['fg', 'two', 'tp', 'ft', 'ts', 'efg'])
    assert.ok(Number.isFinite(result[key]) && result[key] >= 0 && result[key] <= 1, key);
  for (const [made, attempts] of [
    ['fgm', 'fga'],
    ['tpm', 'tpa'],
    ['ftm', 'fta'],
  ])
    assert.ok(result.raw[made] <= result.raw[attempts]);
  assert.ok(result.raw.tpa <= result.raw.fga && result.raw.tpm <= result.raw.fgm);
  near(result.raw.pts, 2 * result.raw.fgm + result.raw.tpm + result.raw.ftm);
  near(result.raw.reb, result.raw.orb + result.raw.drb);
  for (const key of fields) near(result.raw[key] * games, Math.round(result.raw[key] * games));
}
function summarize(parts: any[]) {
  const totalGames = parts.reduce((sum, p) => sum + p.games, 0);
  const totalMinutes = parts.reduce((sum, p) => sum + p.games * p.min, 0);
  const totals: Record<string, number> = Object.fromEntries(
    fields.map(k => [k, parts.reduce((sum, p) => sum + Math.round(p.raw[k] * p.games), 0)]),
  );
  const rate = Object.fromEntries(fields.map(k => [k, (totals[k] / totalMinutes) * minutes]));
  const techniques: Record<string, any> = {};
  for (const part of parts)
    for (const [name, value] of Object.entries(part.techniques) as [string, any][]) {
      const bucket = (techniques[name] ??= { attempts: 0, makes: 0 });
      const attempts = Math.round((value.attempts * part.min * part.games) / minutes);
      bucket.attempts += attempts;
      bucket.makes += Math.round(value.pct * attempts);
    }
  return {
    games: totalGames,
    actualMinutesPerGame: totalMinutes / totalGames,
    normalizedMinutes: minutes,
    overalls: [...new Set(parts.map(p => p.ovr))],
    potentials: [...new Set(parts.map(p => p.potential))],
    ...rate,
    reb: rate.orb + rate.drb,
    fg: totals.fgm / totals.fga,
    two: (totals.fgm - totals.tpm) / (totals.fga - totals.tpa),
    tp: totals.tpm / totals.tpa,
    ft: totals.ftm / totals.fta,
    ts: totals.pts / (2 * (totals.fga + 0.44 * totals.fta)),
    efg: (totals.fgm + 0.5 * totals.tpm) / totals.fga,
    rawPerGame: Object.fromEntries(fields.map(k => [k, totals[k] / totalGames])),
    totals: { ...totals, min: totalMinutes },
    techniques: Object.fromEntries(
      Object.entries(techniques).map(([name, b]) => [
        name,
        { ...b, share: b.attempts / totals.fga, pct: b.attempts ? b.makes / b.attempts : 0 },
      ]),
    ),
  };
}
const rowsAt = (file: string) =>
  fs.existsSync(file)
    ? fs
        .readFileSync(file, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map(line => JSON.parse(line))
    : [];
async function worker() {
  const shard = Number(option('--worker', '0'));
  const manifest = read(path.join(output, 'manifest.json'));
  assert.equal(manifest.signature, signature, 'frozen card/engine/config must match');
  const file = path.join(output, 'worker-' + shard + '.jsonl');
  const done = new Map(rowsAt(file).map(row => [row.seed + ':' + row.chunk, row]));
  for (const row of done.values()) assert.equal(row.signature, signature);
  const status = () =>
    write(path.join(output, 'worker-' + shard + '-status.json'), {
      pid: process.pid,
      shard,
      signature,
      completedGames: done.size * games * 2,
      completedChunks: done.size,
    });
  status();
  for (let i = shard; i < seeds.length; i += workers)
    for (let chunk = 0; chunk < chunks; chunk++) {
      const seed = seeds[i],
        key = seed + ':' + chunk;
      if (done.has(key)) continue;
      const started = performance.now();
      const result: any = evaluateCard(card, {
        minutes,
        games,
        seeds: [seed],
        offset: config.offset + chunk * 8009,
        rank: 7,
        details: true,
      });
      validate(result.authored);
      validate(result.ai);
      const row = { signature, seed, chunk, elapsedMs: performance.now() - started, result };
      fs.appendFileSync(file, JSON.stringify(row) + '\n');
      done.set(key, row);
      status();
      console.log(JSON.stringify({ shard, seed, chunk, completedGames: done.size * games * 2, seconds: row.elapsedMs / 1000 }));
    }
}
function compile() {
  const rows = Array.from({ length: workers }, (_, i) => rowsAt(path.join(output, 'worker-' + i + '.jsonl'))).flat();
  assert.equal(rows.length, worlds * chunks);
  assert.equal(new Set(rows.map(r => r.seed + ':' + r.chunk)).size, rows.length);
  for (const seed of seeds) for (let chunk = 0; chunk < chunks; chunk++) assert.ok(rows.some(r => r.seed === seed && r.chunk === chunk));
  for (const row of rows) {
    assert.equal(row.signature, signature);
    validate(row.result.authored);
    validate(row.result.ai);
  }
  const modes = Object.fromEntries(config.modes.map(mode => [mode, summarize(rows.map(row => row.result[mode]))]));
  const totals = card.historical.totals;
  const target: Record<string, number> = Object.fromEntries(
    fields.filter(k => !['fgm', 'tpm', 'ftm'].includes(k)).map(k => [k, totals[k] / totals.gp]),
  );
  Object.assign(target, {
    reb: (totals.orb + totals.drb) / totals.gp,
    fg: totals.fgm / totals.fga,
    two: (totals.fgm - totals.tpm) / (totals.fga - totals.tpa),
    tp: totals.tpm / totals.tpa,
    ft: totals.ftm / totals.fta,
  });
  // Fixed before the large run. These are fit tolerances, not confidence
  // intervals or proof of a uniquely identified ability from 181 NBA minutes.
  const tolerances = {
    pts: 0.25,
    reb: 0.16,
    ast: 0.2,
    stl: 0.13,
    blk: 0.07,
    tov: 0.16,
    pf: 0.16,
    fga: 0.3,
    tpa: 0.16,
    fta: 0.15,
    fg: 0.035,
    tp: 0.04,
    ft: 0.055,
  };
  const fit = Object.fromEntries(
    config.modes.map(mode => [
      mode,
      Object.fromEntries(
        Object.entries(tolerances).map(([key, tolerance]) => {
          const value = modes[mode][key],
            difference = value - target[key];
          return [key, { actual: value, target: target[key], difference, tolerance, pass: Math.abs(difference) <= tolerance }];
        }),
      ),
    ]),
  );
  const issues = config.modes.flatMap(mode =>
    Object.entries(fit[mode])
      .filter(([, row]: any) => !row.pass)
      .map(([key]) => mode + ':' + key),
  );
  const report = {
    label: card.label,
    signature,
    buildHash,
    engineHash,
    config,
    engineRevision: option('--engine-revision', execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()),
    smoke,
    totalGames: config.modes.reduce((sum, mode) => sum + modes[mode].games, 0),
    integrityPassed: true,
    fitPassed: !issues.length,
    issues,
    target,
    tolerances,
    fit,
    modes,
    byWorld: seeds.map(seed => ({
      seed,
      ...Object.fromEntries(config.modes.map(mode => [mode, summarize(rows.filter(r => r.seed === seed).map(r => r.result[mode]))])),
    })),
    finalCard: card,
  };
  assert.equal(report.totalGames, config.expectedGames);
  write(path.join(output, 'report.json'), report);
  return report;
}
async function main() {
  fs.mkdirSync(output, { recursive: true });
  const manifestPath = path.join(output, 'manifest.json');
  if (fs.existsSync(manifestPath))
    assert.equal(read(manifestPath).signature, signature, 'Use a new output folder for a different card or engine');
  else write(manifestPath, { signature, config, cardPath, startedAt: new Date().toISOString() });
  const children: ReturnType<typeof spawn>[] = [];
  const start = Date.now();
  const progress = () => {
    const statuses = Array.from({ length: workers }, (_, i) => path.join(output, 'worker-' + i + '-status.json'))
      .filter(fs.existsSync)
      .map(read);
    const completedGames = statuses.reduce((sum, s) => sum + s.completedGames, 0);
    write(path.join(output, 'progress.json'), {
      status: 'running',
      pid: process.pid,
      workers: statuses,
      completedGames,
      expectedGames: config.expectedGames,
      elapsedSeconds: (Date.now() - start) / 1000,
      signature,
    });
  };
  const timer = setInterval(progress, 5000);
  try {
    await Promise.all(
      Array.from(
        { length: workers },
        (_, i) =>
          new Promise<void>((resolve, reject) => {
            const log = fs.openSync(path.join(output, 'worker-' + i + '.log'), 'a');
            const child = spawn(process.execPath, [...process.execArgv, process.argv[1], ...args, '--worker', String(i)], {
              windowsHide: true,
              stdio: ['ignore', log, log],
            });
            fs.closeSync(log);
            children.push(child);
            child.on('error', reject);
            child.on('exit', code => (code === 0 ? resolve() : reject(new Error('worker ' + i + ' exited ' + code))));
          }),
      ),
    );
    const report = compile();
    write(path.join(output, 'progress.json'), {
      status: 'complete',
      completedGames: report.totalGames,
      expectedGames: config.expectedGames,
      elapsedSeconds: (Date.now() - start) / 1000,
      signature,
      integrityPassed: report.integrityPassed,
      fitPassed: report.fitPassed,
      issues: report.issues,
    });
    console.log(
      JSON.stringify({
        complete: true,
        totalGames: report.totalGames,
        integrityPassed: true,
        fitPassed: report.fitPassed,
        issues: report.issues,
      }),
    );
    if (!smoke && report.issues.length) process.exitCode = 1;
  } catch (error) {
    for (const child of children) if (child.exitCode == null) child.kill();
    write(path.join(output, 'failure.json'), { error: String(error), signature });
    throw error;
  } finally {
    clearInterval(timer);
  }
}
if (args.includes('--worker')) await worker();
else await main();
