import { useState, useEffect, useRef } from 'react';
import { useParams, Navigate, Link } from 'react-router-dom';
import { insforge } from '../lib/insforge';
import { useAuth } from '../contexts/AuthContext';
import { DndContext, DragEndEvent, useDraggable, useDroppable } from '@dnd-kit/core';
import { Info, Users, BarChart, ArrowLeft, UserPlus, LogOut, MoveRight, Activity as ActivityIcon } from 'lucide-react';

// Types
type Tier = { id: string; name: string; color: string; weight: number };
type Item = { id: string; title: string; description: string; global_tier_id: string | null; vote_count: number; average_score: number };
type Vote = { item_id: string; tier_id: string };
type Activity = { 
  id: string; 
  playground_id: string; 
  user_id: string; 
  username: string; 
  action_type: 'JOIN' | 'LEAVE' | 'RANK'; 
  item_title?: string; 
  from_tier?: string; 
  to_tier?: string; 
  created_at: string; 
};

// Random Name Generator
const ADJECTIVES = ['Anonymous', 'Silent', 'Blue', 'Crimson', 'Hidden', 'Clever', 'Swift', 'Brave', 'Cosmic'];
const NOUNS = ['Panda', 'Tiger', 'Falcon', 'Wolf', 'Bear', 'Owl', 'Fox', 'Dragon', 'Dolphin'];
function generateAnonName() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${adj} ${noun}`;
}

function getSessionName() {
  const existing = sessionStorage.getItem('tiermaker_display_name');
  if (existing) return existing;
  const newName = generateAnonName();
  sessionStorage.setItem('tiermaker_display_name', newName);
  return newName;
}

// Relative Time Helper
function getRelativeTime(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function DraggableItem({ item }: { item: Item }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: item.id,
    data: item
  });
  
  const style = transform ? {
    transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
    zIndex: isDragging ? 999 : 1
  } : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`group relative p-3 bg-white border border-gray-300 rounded-md shadow-sm text-sm font-bold text-gray-900 cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow flex items-center gap-2 min-w-[120px] max-w-[200px] ${isDragging ? 'opacity-60 ring-2 ring-indigo-500' : 'opacity-100'}`}
    >
      <span className="truncate">{item.title}</span>
      {item.description && (
        <div className="relative flex items-center">
          <Info size={14} className="text-gray-400 group-hover:text-indigo-500 cursor-help" />
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-gray-900 text-white text-xs font-normal rounded opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 pointer-events-none">
            {item.description}
            <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-gray-900"></div>
          </div>
        </div>
      )}
    </div>
  );
}

function DroppableTier({ tier, items, isPool = false }: { tier: Tier | null, items: Item[], isPool?: boolean }) {
  const { isOver, setNodeRef } = useDroppable({
    id: tier ? tier.id : 'unranked',
  });

  return (
    <div className={`flex border-b border-gray-200 min-h-[100px] ${isPool ? 'min-h-[150px]' : ''}`}>
      {tier ? (
        <div 
          className="w-24 flex items-center justify-center font-extrabold text-2xl text-gray-900 shrink-0 shadow-[inset_-2px_0_4px_rgba(0,0,0,0.05)]" 
          style={{ backgroundColor: tier.color }}
        >
          {tier.name}
        </div>
      ) : (
        <div className="w-24 flex flex-col items-center justify-center font-bold text-gray-500 bg-gray-100 shrink-0 border-r border-gray-200">
          <span className="text-sm uppercase tracking-wider">Pool</span>
        </div>
      )}
      <div 
        ref={setNodeRef} 
        className={`flex-1 p-4 flex flex-wrap gap-3 content-start transition-colors duration-200 ${isOver ? 'bg-indigo-50/80 ring-inset ring-2 ring-indigo-200' : isPool ? 'bg-gray-50' : 'bg-white'}`}
      >
        {items.length === 0 && !isPool && !isOver && (
          <div className="w-full h-full flex items-center justify-center text-gray-400 text-sm font-medium italic">
            Drag items here
          </div>
        )}
        {items.map(item => <DraggableItem key={item.id} item={item} />)}
      </div>
    </div>
  );
}

// Activity Messages Variations
function getRankMessage(username: string, itemTitle: string, fromTier: string, toTier: string) {
  const variations = [
    `${username} moved ${itemTitle} from ${fromTier} to ${toTier}`,
    `${username} ranked ${itemTitle} as ${toTier}-tier`,
    `${itemTitle} was pushed to ${toTier} by ${username}`
  ];
  if (fromTier === 'Unranked') {
    return `${itemTitle} entered the ${toTier}-tier rankings by ${username}`;
  }
  return variations[Math.floor(Math.random() * variations.length)];
}

export default function Playground() {
  const { slug } = useParams();
  const { user, loading: authLoading } = useAuth();
  
  const [playgroundId, setPlaygroundId] = useState<string | null>(null);
  const [playgroundName, setPlaygroundName] = useState<string>('');
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [myVotes, setMyVotes] = useState<Vote[]>([]);
  const [onlineCount, setOnlineCount] = useState(1);
  
  // Activity State
  const [activities, setActivities] = useState<Activity[]>([]);
  const [, setNow] = useState(Date.now());
  const username = useRef(getSessionName());
  const joinedRef = useRef(false);

  // Update relative timestamps every minute
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(interval);
  }, []);

  // Load Data
  useEffect(() => {
    if (!slug || !user) return;

    const load = async () => {
      // Fetch playground
      const { data: pgData } = await insforge.database.from('playgrounds').select('*').eq('slug', slug).single();
      if (!pgData) return;
      const pgId = (pgData as any).id;
      setPlaygroundId(pgId);
      setPlaygroundName((pgData as any).name);

      // Fetch tiers, items, votes
      const { data: tierData } = await insforge.database.from('tiers').select('*').eq('playground_id', pgId).order('weight', { ascending: false });
      if (tierData) setTiers(tierData as Tier[]);

      const { data: itemData } = await insforge.database.from('items').select('*').eq('playground_id', pgId);
      if (itemData) setItems(itemData as Item[]);

      const { data: voteData } = await insforge.database.from('votes').select('*').eq('playground_id', pgId).eq('user_id', user.id);
      if (voteData) setMyVotes(voteData as Vote[]);

      // Fetch initial activities
      const { data: actData } = await insforge.database.from('activities').select('*').eq('playground_id', pgId).order('created_at', { ascending: false }).limit(50);
      if (actData) setActivities(actData as Activity[]);
    };

    load();
  }, [slug, user]);

  const logActivity = async (payload: Partial<Activity>) => {
    if (!playgroundId || !user) return;
    const activity = {
      playground_id: playgroundId,
      user_id: user.id,
      username: username.current,
      created_at: new Date().toISOString(),
      ...payload
    };
    // Insert to DB (fire and forget)
    insforge.database.from('activities').insert(activity).then();
    // Broadcast
    const channel = `playground:${slug}`;
    insforge.realtime.publish(channel, 'ACTIVITY', activity);
  };

  // Realtime
  useEffect(() => {
    if (!slug || !playgroundId || !user) return;

    const channel = `playground:${slug}`;
    insforge.realtime.connect().then(() => {
      insforge.realtime.subscribe(channel);
      
      insforge.realtime.on('ITEM_UPDATED', (payload: any) => {
        setItems(prev => prev.map(item => {
          if (item.id === payload.id) {
            return { ...item, global_tier_id: payload.global_tier_id, average_score: payload.average_score, vote_count: payload.vote_count };
          }
          return item;
        }));
      });

      insforge.realtime.on('ACTIVITY', (payload: any) => {
        setActivities(prev => [payload, ...prev].slice(0, 50));
      });

      insforge.realtime.publish(channel, 'user_joined', { userId: user.id });
      insforge.realtime.on('user_joined', () => setOnlineCount(c => c + 1));
      insforge.realtime.on('user_left', () => setOnlineCount(c => Math.max(1, c - 1)));

      // Debounce JOIN activity (once per session per playground)
      const joinKey = `joined_${playgroundId}`;
      if (!sessionStorage.getItem(joinKey) && !joinedRef.current) {
        sessionStorage.setItem(joinKey, 'true');
        joinedRef.current = true;
        logActivity({ action_type: 'JOIN' });
      }
    });

    const handleUnload = () => {
      logActivity({ action_type: 'LEAVE' });
      insforge.realtime.publish(channel, 'user_left', { userId: user.id });
    };

    window.addEventListener('beforeunload', handleUnload);

    return () => {
      handleUnload();
      insforge.realtime.unsubscribe(channel);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, [slug, playgroundId, user]);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const itemId = active.id as string;
    const tierId = over.id as string;
    
    const prevVote = myVotes.find(v => v.item_id === itemId);
    const prevTierId = prevVote ? prevVote.tier_id : 'unranked';
    
    if (prevTierId === tierId) return;

    setMyVotes(prev => {
      if (tierId === 'unranked') return prev.filter(v => v.item_id !== itemId);
      const filtered = prev.filter(v => v.item_id !== itemId);
      return [...filtered, { item_id: itemId, tier_id: tierId }];
    });

    const itemTitle = items.find(i => i.id === itemId)?.title || 'Item';
    const fromTierName = prevTierId === 'unranked' ? 'Unranked' : tiers.find(t => t.id === prevTierId)?.name || 'Unranked';
    const toTierName = tierId === 'unranked' ? 'Unranked' : tiers.find(t => t.id === tierId)?.name || 'Unranked';

    if (tierId === 'unranked') {
      const { error } = await insforge.database.from('votes').delete().eq('user_id', user!.id).eq('item_id', itemId);
      if (error) {
        alert('Failed to remove vote');
        setMyVotes(prev => prevVote ? [...prev.filter(v => v.item_id !== itemId), prevVote] : prev);
      } else {
        logActivity({ action_type: 'RANK', item_title: itemTitle, from_tier: fromTierName, to_tier: toTierName });
      }
    } else {
      const { error } = await insforge.database.from('votes')
        .insert({ user_id: user!.id, item_id: itemId, tier_id: tierId, playground_id: playgroundId! });
        
      if (error && error.message.includes('duplicate')) {
         const { error: updateError } = await insforge.database.from('votes')
           .update({ tier_id: tierId })
           .eq('user_id', user!.id).eq('item_id', itemId);
         if (updateError) alert('Failed to update vote');
         else logActivity({ action_type: 'RANK', item_title: itemTitle, from_tier: fromTierName, to_tier: toTierName });
      } else if (error) {
        alert('Failed to cast vote');
      } else {
        logActivity({ action_type: 'RANK', item_title: itemTitle, from_tier: fromTierName, to_tier: toTierName });
      }
    }
  };

  if (authLoading) return <div className="flex h-screen items-center justify-center">Loading session...</div>;
  if (!user) return <Navigate to="/login" />;
  if (!playgroundId) return <div className="flex h-screen items-center justify-center">Loading playground...</div>;

  const unrankedItems = items.filter(i => !myVotes.find(v => v.item_id === i.id));
  const globalUnranked = items.filter(i => !i.global_tier_id);

  const TIER_DESCRIPTIONS: Record<string, string> = {
    'S': 'Excellent / The Best',
    'A': 'Very Good',
    'B': 'Good',
    'C': 'Average',
    'D': 'Poor',
    'F': 'The Worst'
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-gray-100 overflow-hidden font-sans">
      
      {/* HEADER */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex flex-col sm:flex-row justify-between items-center shrink-0 shadow-sm z-10">
        <div>
          <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800 mb-2 transition-colors">
            <ArrowLeft size={16} /> Back to Playgrounds
          </Link>
          <h1 className="text-2xl font-extrabold text-gray-900">{playgroundName}</h1>
          <p className="text-sm text-gray-500 mt-1">Drag items to rank them. Community updates in real-time.</p>
        </div>
        <div className="flex items-center gap-2 mt-4 sm:mt-0 bg-green-50 text-green-700 px-4 py-2 rounded-full border border-green-200 font-medium text-sm">
          <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse"></div>
          {onlineCount} {onlineCount === 1 ? 'person' : 'people'} online
        </div>
      </header>

      {/* TIER LEGEND BAR */}
      <div className="bg-gray-800 text-white text-xs font-medium py-2 px-6 flex flex-wrap gap-x-6 gap-y-2 justify-center items-center shadow-inner shrink-0 hidden sm:flex">
        <span className="text-gray-400 uppercase tracking-wider text-[10px]">Tier Guide:</span>
        {['S', 'A', 'B', 'C', 'D', 'F'].map(char => (
           <div key={char} className="flex items-center gap-1.5">
             <span className="bg-white/20 w-5 h-5 flex items-center justify-center rounded text-white font-bold">{char}</span>
             <span className="text-gray-300">{TIER_DESCRIPTIONS[char] || ''}</span>
           </div>
        ))}
      </div>

      <div className="flex-1 overflow-hidden flex flex-col xl:flex-row">
        
        {/* LEFT: MY RANKINGS */}
        <div className="flex-1 overflow-y-auto border-b xl:border-b-0 xl:border-r border-gray-300 bg-white p-4 sm:p-6 custom-scrollbar min-w-[320px]">
          <div className="mb-6 flex justify-between items-end">
            <div>
              <h2 className="text-xl font-bold text-gray-900">My Rankings</h2>
              <p className="text-sm text-gray-500">Your personal tier list</p>
            </div>
          </div>
          
          <DndContext onDragEnd={handleDragEnd}>
            <div className="border border-gray-300 rounded-xl overflow-hidden bg-white mb-8 shadow-sm">
              {tiers.map(tier => {
                const tierItems = items.filter(i => myVotes.find(v => v.item_id === i.id && v.tier_id === tier.id));
                return <DroppableTier key={tier.id} tier={tier} items={tierItems} />;
              })}
            </div>
            
            <div className="mb-6">
              <h3 className="text-lg font-bold text-gray-900 mb-1">Unranked Pool</h3>
              <p className="text-sm text-gray-500 mb-3">Items waiting to be ranked</p>
              <div className="border border-gray-300 rounded-xl overflow-hidden shadow-sm">
                <DroppableTier tier={null} items={unrankedItems} isPool={true} />
              </div>
            </div>
          </DndContext>
        </div>

        {/* MIDDLE: GLOBAL CONSENSUS */}
        <div className="flex-1 overflow-y-auto border-b xl:border-b-0 xl:border-r border-gray-300 bg-gray-50/50 p-4 sm:p-6 custom-scrollbar min-w-[320px]">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-indigo-900 flex items-center gap-2">
              <BarChart size={24} className="text-indigo-600" />
              Live Global Consensus
            </h2>
            <p className="text-sm text-indigo-600/80">Aggregated from all active voters</p>
          </div>
          
          <div className="border border-gray-300 rounded-xl overflow-hidden bg-white shadow-lg pointer-events-none relative">
            {items.length === 0 && (
               <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-10">
                 <p className="text-gray-500 font-medium">No items available to rank.</p>
               </div>
            )}
            
            {tiers.map(tier => {
              const tierItems = items.filter(i => i.global_tier_id === tier.id);
              return (
                <div key={`global-${tier.id}`} className="flex border-b border-gray-200 min-h-[100px] transition-all">
                  <div className="w-24 flex items-center justify-center font-extrabold text-2xl text-gray-900 shrink-0 shadow-[inset_-2px_0_4px_rgba(0,0,0,0.05)]" style={{ backgroundColor: tier.color }}>
                    {tier.name}
                  </div>
                  <div className="flex-1 p-4 flex flex-wrap gap-3 content-start bg-white/50 backdrop-blur-sm">
                    {tierItems.length === 0 && (
                       <span className="text-sm text-gray-400 italic flex items-center h-full">Empty</span>
                    )}
                    {tierItems.map(item => (
                      <div 
                        key={`g-${item.id}`} 
                        className="flex flex-col p-2.5 bg-white border border-gray-200 rounded-md shadow-sm transition-all duration-500 transform opacity-100 scale-100 min-w-[140px]"
                      >
                        <span className="font-bold text-gray-900 text-sm mb-1 truncate max-w-[180px]">{item.title}</span>
                        <div className="flex items-center gap-3 text-xs">
                           <div className="flex items-center gap-1 text-amber-600 font-semibold bg-amber-50 px-1.5 py-0.5 rounded">
                             Score: {Number(item.average_score || 0).toFixed(1)}
                           </div>
                           <div className="flex items-center gap-1 text-gray-500">
                             <Users size={12} /> {item.vote_count || 0}
                           </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-8 opacity-70">
             <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-3">Unranked Globally</h3>
             <div className="flex flex-wrap gap-2">
               {globalUnranked.length === 0 && <span className="text-sm text-gray-400">All items have been ranked globally.</span>}
               {globalUnranked.map(item => (
                 <div key={`g-u-${item.id}`} className="px-3 py-1.5 bg-white border border-gray-200 rounded shadow-sm text-sm font-medium text-gray-600">
                    {item.title}
                 </div>
               ))}
             </div>
          </div>
        </div>
        
        {/* RIGHT: LIVE FEED */}
        <div className="w-full xl:w-80 overflow-y-auto bg-white p-4 sm:p-6 shadow-[inset_1px_0_10px_rgba(0,0,0,0.02)] custom-scrollbar shrink-0">
          <div className="mb-6 pb-4 border-b border-gray-100">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <ActivityIcon size={20} className="text-indigo-500" />
              Live Activity Feed
            </h2>
            <p className="text-xs text-gray-500 mt-1">Realtime updates from the community</p>
          </div>
          
          <div className="space-y-4">
            {activities.length === 0 && (
               <div className="text-center text-gray-400 py-8 text-sm italic">
                 No activity yet. Be the first!
               </div>
            )}
            {activities.map((act) => {
              const isMe = act.user_id === user.id;
              const displayName = isMe ? 'You' : act.username;
              
              if (act.action_type === 'JOIN') {
                return (
                  <div key={act.id} className="flex gap-3 items-start animate-fade-in-slide text-sm">
                    <div className="mt-0.5 w-6 h-6 rounded-full bg-green-100 flex items-center justify-center shrink-0">
                      <UserPlus size={12} className="text-green-600" />
                    </div>
                    <div>
                      <span className="font-semibold text-gray-900">{displayName}</span> <span className="text-gray-600">joined the playground.</span>
                      <div className="text-xs text-gray-400 mt-0.5">{getRelativeTime(act.created_at)}</div>
                    </div>
                  </div>
                );
              }
              
              if (act.action_type === 'LEAVE') {
                return (
                  <div key={act.id} className="flex gap-3 items-start animate-fade-in-slide text-sm opacity-70">
                    <div className="mt-0.5 w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                      <LogOut size={12} className="text-gray-500" />
                    </div>
                    <div>
                      <span className="font-semibold text-gray-700">{displayName}</span> <span className="text-gray-500">left the playground.</span>
                      <div className="text-xs text-gray-400 mt-0.5">{getRelativeTime(act.created_at)}</div>
                    </div>
                  </div>
                );
              }

              if (act.action_type === 'RANK') {
                return (
                  <div key={act.id} className="flex gap-3 items-start animate-fade-in-slide text-sm bg-gray-50 p-2.5 rounded-lg border border-gray-100">
                    <div className="mt-0.5 w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                      <MoveRight size={12} className="text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <span className="text-gray-800 leading-snug">
                        {getRankMessage(displayName, act.item_title || 'Item', act.from_tier || 'Unranked', act.to_tier || 'Unranked')}
                      </span>
                      <div className="text-xs text-gray-400 mt-1">{getRelativeTime(act.created_at)}</div>
                    </div>
                  </div>
                );
              }

              return null;
            })}
          </div>
        </div>

      </div>
      
      {/* Custom Scrollbar Styles appended globally for simplicity */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: #cbd5e1;
          border-radius: 20px;
        }
        
        @keyframes fadeInSlide {
          from { opacity: 0; transform: translateY(-10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in-slide {
          animation: fadeInSlide 0.4s ease-out forwards;
        }
      `}</style>
    </div>
  );
}
