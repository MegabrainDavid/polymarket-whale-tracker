"use client";
import { useEffect, useState, useRef } from 'react';
import { getGeopoliticalAssets, getMarketMetadata, searchTargetMarkets } from '@/lib/polymarket';
import { Radar, Loader2, Search, Zap, ShieldAlert, Activity, Filter, X } from 'lucide-react';

export default function WhaleWatcher() {
  const [alerts, setAlerts] = useState<any[]>([]);
  const [targetMarkets, setTargetMarkets] = useState<any[]>([]); 
  const [isLoading, setIsLoading] = useState(true);
  const [tradeHistory, setTradeHistory] = useState<{size: number, time: string, asset_id: string}[]>([]);
  
  // Selection & Filtering State
  const [selectedAsset, setSelectedAsset] = useState<string | null>(null);
  const [selectedTitle, setSelectedTitle] = useState<string>("");

  const [rawSizes, setRawSizes] = useState<number[]>([]);
  const multiplier = 10; 
  const windowSize = 50;

  const wsRef = useRef<WebSocket | null>(null);

  const playPing = () => {
    const audio = new Audio('https://codeskulptor-demos.commondatastorage.googleapis.com/descent/Crumble%20Sound.mp3');
    audio.volume = 0.2;
    audio.play().catch(() => {});
  };

  const calculateMedian = (values: number[]) => {
    if (values.length === 0) return 1000;
    const sorted = [...values].sort((a, b) => a - b);
    const middle = Math.floor(sorted.length / 2);
    return sorted.length % 2 !== 0 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  };

  const startRadar = async (query?: string) => {
    setIsLoading(true);
    if (wsRef.current) wsRef.current.close();

    try {
      // 1. Fetch data from proxy
      const data = query 
        ? await searchTargetMarkets(query) 
        : await getGeopoliticalAssets();
      
      // 2. Normalize Data: Handle array vs object responses
      const markets = Array.isArray(data) ? data : (data.markets || data.events || []);
      setTargetMarkets(markets);

      // 3. Extract token IDs for the live stream
      const assetIds = markets.flatMap((m: any) => m.clob_token_ids || []);
      
      const ws = new WebSocket('wss://ws-subscriptions-clob.polymarket.com/ws/market');
      wsRef.current = ws;

      ws.onopen = () => {
        if (assetIds.length > 0) {
          ws.send(JSON.stringify({
            type: 'subscribe',
            assets_ids: assetIds,
            channels: ['last_trade_price']
          }));
        }
        setIsLoading(false);
      };

      ws.onmessage = async (event) => {
        const data = JSON.parse(event.data);
        if (data.type === 'last_trade_price') {
          const usdSize = parseFloat(data.price) * parseFloat(data.size);
          const timestamp = new Date().toLocaleTimeString([], { hour12: false });

          setTradeHistory(prev => [{size: usdSize, time: timestamp, asset_id: data.asset_id}, ...prev].slice(0, 100));

          setRawSizes(prev => {
            const updated = [...prev, usdSize].slice(-windowSize);
            const currentMedian = calculateMedian(updated);
            if (usdSize > currentMedian * multiplier && updated.length >= 5) {
              triggerAlert(data, usdSize);
            }
            return updated;
          });
        }
      };
    } catch (err) {
      console.error("Radar initialization failed:", err);
      setIsLoading(false);
    }
  };

  const triggerAlert = async (data: any, size: number) => {
    playPing();
    const meta = await getMarketMetadata(data.asset_id);
    setAlerts(prev => [{
      id: Date.now(),
      asset_id: data.asset_id,
      ...meta,
      size,
      side: data.side,
      price: data.price,
      isAnomaly: true
    }, ...prev].slice(0, 20));
  };

  const selectBet = (assetId: string, title: string) => {
    setSelectedAsset(assetId);
    setSelectedTitle(title);
  };

  useEffect(() => {
    startRadar();
    return () => wsRef.current?.close();
  }, []);

  const filteredTape = selectedAsset 
    ? tradeHistory.filter(t => t.asset_id === selectedAsset)
    : tradeHistory;

  return (
    <main className="min-h-screen bg-black text-emerald-500 font-mono flex flex-col">
      <header className="border-b border-emerald-900 bg-black/90 p-6 sticky top-0 z-50">
        <div className="flex justify-between items-center max-w-[1800px] mx-auto w-full">
          <div className="flex items-center gap-4">
            <Radar className={isLoading ? "animate-spin text-amber-500" : "text-emerald-400"} />
            <h1 className="text-xl font-black italic tracking-tighter uppercase text-emerald-400">SIGNAL_TERMINAL_V2.5</h1>
          </div>

          <div className="relative w-96">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-emerald-800" />
            <input 
              type="text"
              placeholder="Search Focus (e.g. 'Iran')..."
              className="w-full bg-zinc-950 border border-emerald-900/50 rounded-full py-2 pl-10 pr-4 text-xs focus:outline-none focus:border-emerald-400 text-white"
              onKeyDown={(e) => e.key === 'Enter' && startRadar(e.currentTarget.value)}
            />
          </div>
          
          <div className="text-[10px] text-right">
            <div className="text-emerald-900 uppercase">10X_Anomaly_Detection</div>
            <div className="text-emerald-400 uppercase tracking-widest">{isLoading ? 'Synchronizing' : 'Radar_Active'}</div>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-12 flex-1 max-w-[1800px] mx-auto w-full overflow-hidden">
        
        {/* CENTER COLUMN: MARKET CARDS & LIVE TAPE */}
        <section className="col-span-8 p-6 border-r border-emerald-900/30 overflow-y-auto h-[calc(100vh-100px)]">
          
          {/* Active Market Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
            {targetMarkets.map((market) => (
              <button 
                key={market.id} 
                onClick={() => selectBet(market.clob_token_ids?.[0], market.question || market.title)}
                className={`p-4 rounded-lg text-left transition-all group border ${selectedAsset === market.clob_token_ids?.[0] ? 'border-emerald-400 bg-emerald-500/5' : 'bg-zinc-900/40 border-emerald-900/50 hover:border-emerald-400'}`}
              >
                <h3 className="text-[11px] font-bold text-white mb-4 leading-tight group-hover:text-emerald-400">
                  {market.question || market.title}
                </h3>
                <div className="flex gap-2">
                  <div className="flex-1 bg-black p-2 rounded text-center border border-emerald-900/20">
                    <p className="text-[9px] text-emerald-400 font-bold uppercase">
                      Yes: {market.outcomePrices?.[0] ? Math.round(market.outcomePrices[0] * 100) : "0"}%
                    </p>
                  </div>
                  <div className="flex-1 bg-black p-2 rounded text-center border border-rose-900/20">
                    <p className="text-[9px] text-rose-400 font-bold uppercase">
                      No: {market.outcomePrices?.[1] ? Math.round(market.outcomePrices[1] * 100) : "0"}%
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="flex justify-between items-center mb-4 border-t border-emerald-900/20 pt-6">
            <div className="flex items-center gap-2 text-emerald-900">
              <Activity size={14} />
              <h2 className="text-[10px] font-bold tracking-widest uppercase">
                {selectedAsset ? `Filtered_Tape: ${selectedTitle.slice(0, 30)}...` : 'Live_Market_Tape'}
              </h2>
            </div>
            {selectedAsset && (
              <button 
                onClick={() => setSelectedAsset(null)}
                className="text-[10px] bg-emerald-900/20 px-2 py-1 rounded hover:bg-emerald-500 hover:text-black flex items-center gap-1 transition-colors"
              >
                <X size={10} /> CLEAR_FOCUS
              </button>
            )}
          </div>

          <div className="space-y-1">
            {filteredTape.map((trade, i) => (
              <div key={i} className="flex justify-between items-center p-2 text-[11px] border-b border-emerald-900/10 hover:bg-emerald-500/5 transition-colors group">
                <span className="text-zinc-600 group-hover:text-emerald-800">{trade.time}</span>
                <span className="text-zinc-400 uppercase tracking-tighter italic">Signal_Packet_Execution</span>
                <span className="font-bold text-zinc-500">${trade.size.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
            ))}
            {filteredTape.length === 0 && !isLoading && (
              <p className="text-center text-emerald-900 text-xs mt-20 italic">Waiting for incoming telemetry...</p>
            )}
          </div>
        </section>

        {/* RIGHT COLUMN: WHALE RADAR */}
        <aside className="col-span-4 bg-zinc-950/30 p-6 overflow-y-auto h-[calc(100vh-100px)]">
          <div className="flex items-center gap-2 mb-6 text-amber-500">
            <ShieldAlert size={16} />
            <h2 className="text-xs font-black tracking-widest uppercase">Informed_Money_Radar</h2>
          </div>

          <div className="space-y-4">
            {alerts.map(alert => (
              <button 
                key={alert.id} 
                onClick={() => selectBet(alert.asset_id, alert.title)}
                className={`w-full text-left relative p-5 border rounded group transition-all text-white ${selectedAsset === alert.asset_id ? 'border-emerald-400 bg-emerald-500/5' : 'border-emerald-900/30 bg-black hover:border-emerald-400'}`}
              >
                <div className={`absolute top-0 left-0 w-1 h-full ${selectedAsset === alert.asset_id ? 'bg-emerald-400 shadow-[0_0_15px_#10b981]' : 'bg-zinc-800 group-hover:bg-emerald-500'}`} />
                <div className="flex justify-between items-center mb-2">
                   <div className="bg-emerald-500/10 px-2 py-0.5 rounded flex items-center gap-1">
                      <Zap size={10} className="text-emerald-400" />
                      <span className="text-[9px] font-bold text-emerald-400 uppercase">Anomaly</span>
                   </div>
                   <Filter size={10} className={selectedAsset === alert.asset_id ? 'text-emerald-400' : 'text-zinc-800'} />
                </div>
                <h3 className="text-sm font-bold uppercase leading-tight mb-4 group-hover:text-emerald-300 transition-colors">
                  {alert.title}
                </h3>
                <div className="flex justify-between items-end">
                   <span className={`text-2xl font-black italic ${alert.side === 'BUY' ? 'text-emerald-400' : 'text-rose-500'}`}>
                      ${alert.size.toLocaleString()}
                   </span>
                   <span className="text-[9px] text-zinc-600 font-bold uppercase tracking-tighter">Inspect Tape</span>
                </div>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </main>
  );
}