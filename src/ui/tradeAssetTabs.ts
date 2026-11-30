import type { Game } from '../engine/Game';

export type AssetTab = 'players' | 'picks';
type TradeAssetTabs = { mine: AssetTab; theirs: AssetTab };
const TABS = new WeakMap<object, TradeAssetTabs>();

export function tradeAssetTabs(db: object): TradeAssetTabs {
  let tabs = TABS.get(db);
  if (!tabs) TABS.set(db, (tabs = { mine: 'players', theirs: 'players' }));
  return tabs;
}

// Set the destination before navigation, so its first render shows the pick being traded.
// This is a one-time choice: ordinary tab clicks and profile navigation keep their behavior.
export function openDraftPickTrade(gm: Game, assetId: string, select: boolean) {
  const pick = gm.state.assets.find(asset => asset.id === assetId);
  if (!pick) return;
  // pickToTrade switches to another managed club before opening a trade for its own asset.
  const side = gm.isUser(gm.state, pick.owner) ? 'mine' : 'theirs';
  tradeAssetTabs(gm.db)[side] = 'picks';
  gm.pickToTrade(assetId, select);
}
