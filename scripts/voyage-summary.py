"""Audit and summarize one complete balance matrix downloaded from voyage.yml."""
import argparse
import collections
import hashlib
import json
import pathlib
import statistics

ROOT = pathlib.Path(__file__).resolve().parents[1]


def expected():
    # Every entry names a distinct study. The two eight-route flight policies
    # deliberately revisit the same seeds and hulls for a paired comparison.
    routes = [(route, seed) for route in ('safe', 'brave', 'mix') for seed in (42, 7104, 4488)]
    extra = [('mix', 13), ('mix', 128)]
    earned = extra + [pair for pair in routes if pair[0] != 'mix']
    for mode, fresh, archive in (
        ('pilot', ('tern', 'rook'), ('kite', 'flint', 'votive')),
        ('admiral', ('watch', 'hook'), ('procession', 'shoal', 'vigil')),
    ):
        for hull in fresh + archive:
            unlocked = hull in archive
            for policy in ('captain', 'keys' if mode == 'pilot' else 'orders'):
                sample = (earned if policy == 'orders' else extra) if unlocked else routes
                for route, seed in sample:
                    yield mode, unlocked, policy, hull, route, seed
            if unlocked and mode == 'pilot':
                for policy in ('skirmish', 'battery'):
                    for route, seed in earned:
                        yield mode, True, policy, hull, route, seed


def checked_runs(folder, build, hashes):
    pending = set(expected())
    runtime = None
    for path in sorted(folder.glob('*/*.json')):
        if not path.parent.name.startswith(('voyages-', 'directed-', 'discovered-', 'specialists-', 'batteries-')):
            continue
        data = json.loads(path.read_text())
        s = data['settings']
        pilot_keys = path.name.startswith('keys-')
        policy = ('battery' if s.get('battery') else 'skirmish' if s.get('skirmish')
                  else 'keys' if pilot_keys else 'orders' if s.get('direct') else 'captain')
        runtime = runtime or data['runtime']
        if (data['build'] != build or data['runtime'] != runtime or
                data['studyHash'] != hashes['helm' if pilot_keys else 'orders']):
            raise ValueError(f'{path} has a different build, runtime or study')
        if [r['seed'] for r in data['runs']] != s['seeds']:
            raise ValueError(f'{path} is missing a requested seed')
        for run in data['runs']:
            key = s['mode'], s['archive'], policy, s['starter'], s['strategy'], run['seed']
            if key not in pending or run['starter'] != s['starter']:
                raise ValueError(f'Unexpected or duplicate trial {key}')
            pending.remove(key)
            fights = run['sites']
            if (not run.get('completed', True) or not 1 <= len(fights) <= 9 or
                    run['ticks'] != sum(x['ticks'] for x in fights) or
                    run['cleared'] != sum(x['won'] for x in fights) or
                    not all(x['won'] for x in fights[:-1]) or
                    run['won'] != fights[-1]['won'] or run['won'] != (run['cleared'] == 9)):
                raise ValueError(f'Incomplete trial or inconsistent battle totals {key}')
            yield runtime, key, run
    if pending:
        raise ValueError(f'Missing {len(pending)} trials including {min(pending)}')


def results(runs):
    wins = sorted(r['ticks'] for r in runs if r['won'])
    return dict(trials=len(runs), victories=len(wins), battles=sum(len(r['sites']) for r in runs),
                defeats=dict(sorted(collections.Counter(r['cause'] for r in runs if not r['won']).items())),
                winningSeconds=[round(t / 30, 1) for t in (wins[0], statistics.median(wins), wins[-1])] if wins else [])


def summarize(folder):
    build = json.loads((ROOT / 'dist/build.json').read_text())
    hashes = {k: hashlib.sha256((ROOT / 'scripts' / v).read_bytes()).hexdigest()
              for k, v in [('orders', 'voyage-study.cjs'), ('helm', 'voyage-helm-study.cjs')]}
    groups = collections.defaultdict(list)
    sites = collections.defaultdict(list)
    trials = list(checked_runs(folder, build, hashes))
    for _, (mode, archive, policy, *_), run in trials:
        groups[mode, archive, policy].append(run)
        for fight in run['sites']:
            sites[fight['id']].append(fight)
    def starters(group):
        return {h: results([r for r in group if r['starter'] == h])
                for h in sorted({r['starter'] for r in group})}
    return dict(build=build, runtime=trials[0][0], studyHashes=hashes,
                method='Programmed policies on matched routes. Winning seconds are min, median and max of combat time at 1x.',
                total=results([r for _, _, r in trials]),
                groups=[dict(mode=mode, archive=archive, policy=policy, **results(group), starters=starters(group))
                        for (mode, archive, policy), group in sorted(groups.items())],
                sites={key: dict(entries=len(fights), clears=sum(x['won'] for x in fights))
                       for key, fights in sorted(sites.items())})


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('artifacts', type=pathlib.Path, help='Parent directory of the 15 study artifact folders')
    print(json.dumps(summarize(parser.parse_args().artifacts), indent=2))
