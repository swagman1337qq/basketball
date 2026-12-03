import { LiveGame } from '../live/LiveGame';
import type { VM } from '../vm';

export function LiveGameScreen({ vm }: { vm: VM }) {
  if (!vm.live) return <p>This game has finished. Open the schedule to view its box score.</p>;
  return (
    <>
      <LiveGame
        replay={vm.live.replay}
        paused={vm.ctx.s.dialog?.type === 'leaveWatchedGame'}
        logos={vm.live.logos}
        home={vm.live.home}
        away={vm.live.away}
        userSide={vm.live.userSide}
        onFinish={vm.live.onFinish}
        onPlayer={vm.live.onPlayer}
        norms={vm.live.norms}
        onTeam={vm.live.onTeam}
      />
    </>
  );
}
