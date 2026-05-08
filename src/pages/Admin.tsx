import { useState, useEffect } from 'react';
import { insforge } from '../lib/insforge';
import { Copy, Check, ExternalLink, BarChart3, Settings, ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';

type Playground = { id: string; name: string; slug: string; created_at: string };
type Item = { id: string; title: string; description: string; global_tier_id: string | null; vote_count: number; average_score: number };
type Tier = { id: string; name: string; color: string; weight: number };

export default function Admin() {
  const [activeTab, setActiveTab] = useState<'manage' | 'analytics'>('manage');
  const [playgrounds, setPlaygrounds] = useState<Playground[]>([]);
  
  // Create Playground state
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [pgMessage, setPgMessage] = useState('');
  const [pgError, setPgError] = useState('');
  const [createdUrl, setCreatedUrl] = useState('');
  const [copied, setCopied] = useState(false);
  
  // Create Item state
  const [selectedPlayground, setSelectedPlayground] = useState('');
  const [itemTitle, setItemTitle] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemMessage, setItemMessage] = useState('');
  const [itemError, setItemError] = useState('');

  // Analytics State
  const [analyticsPg, setAnalyticsPg] = useState('');
  const [items, setItems] = useState<Item[]>([]);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [sortField, setSortField] = useState<'score' | 'votes'>('score');

  const loadPlaygrounds = async () => {
    const { data } = await insforge.database.from('playgrounds').select('*').is('deleted_at', null).order('created_at', { ascending: false });
    if (data) {
      setPlaygrounds(data as Playground[]);
      if (!selectedPlayground && data.length > 0) setSelectedPlayground(data[0].id);
      if (!analyticsPg && data.length > 0) setAnalyticsPg(data[0].id);
    }
  };

  useEffect(() => {
    loadPlaygrounds();
  }, []);

  // Analytics data fetching
  useEffect(() => {
    if (activeTab !== 'analytics' || !analyticsPg) return;
    
    const loadData = async () => {
      const { data: tierData } = await insforge.database.from('tiers').select('*').eq('playground_id', analyticsPg);
      if (tierData) setTiers(tierData as Tier[]);

      const { data: itemData } = await insforge.database.from('items').select('*').eq('playground_id', analyticsPg);
      if (itemData) setItems(itemData as Item[]);
    };

    loadData();

    // Subscribe to realtime updates for analytics
    const pg = playgrounds.find(p => p.id === analyticsPg);
    if (!pg) return;

    const channel = `playground:${pg.slug}`;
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
    });

    return () => {
      insforge.realtime.unsubscribe(channel);
    };
  }, [activeTab, analyticsPg, playgrounds]);

  const createPlayground = async (e: React.FormEvent) => {
    e.preventDefault();
    setPgError('');
    setPgMessage('');
    setCreatedUrl('');
    setCopied(false);
    
    const { data, error } = await insforge.database.from('playgrounds').insert({ name, slug }).select();
    if (error) {
      setPgError(error.message);
      return;
    }
    const pg = (data as any)[0];
    
    // Create standard tiers
    const defaultTiers = [
      { playground_id: pg.id, name: 'S', weight: 6, color: '#ff7f7f' },
      { playground_id: pg.id, name: 'A', weight: 5, color: '#ffbf7f' },
      { playground_id: pg.id, name: 'B', weight: 4, color: '#ffff7f' },
      { playground_id: pg.id, name: 'C', weight: 3, color: '#7fff7f' },
      { playground_id: pg.id, name: 'D', weight: 2, color: '#7fbfff' },
      { playground_id: pg.id, name: 'F', weight: 1, color: '#ff7fff' }
    ];
    await insforge.database.from('tiers').insert(defaultTiers);
    
    setName('');
    setSlug('');
    setPgMessage('Playground created successfully!');
    setCreatedUrl(`${window.location.origin}/p/${pg.slug}`);
    
    await loadPlaygrounds();
    setSelectedPlayground(pg.id);
  };

  const createItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setItemError('');
    setItemMessage('');
    
    if (!selectedPlayground) {
      setItemError('Please select a playground first.');
      return;
    }
    
    const { error } = await insforge.database.from('items').insert({
      playground_id: selectedPlayground,
      title: itemTitle,
      description: itemDesc
    });
    
    if (error) {
      setItemError(error.message);
    } else {
      setItemTitle('');
      setItemDesc('');
      setItemMessage('Item added successfully!');
      setTimeout(() => setItemMessage(''), 3000);
    }
  };

  const copyUrl = async () => {
    if (!createdUrl) return;
    await navigator.clipboard.writeText(createdUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Sort items
  const sortedItems = [...items].sort((a, b) => {
    if (sortField === 'score') {
      return (Number(b.average_score) || 0) - (Number(a.average_score) || 0);
    }
    return (b.vote_count || 0) - (a.vote_count || 0);
  });

  return (
    <div className="max-w-5xl mx-auto w-full p-6 space-y-8">
      <div className="border-b border-gray-200 pb-5">
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:text-indigo-800 mb-4 transition-colors">
          <ArrowLeft size={16} /> Back to Public Directory
        </Link>
        <h1 className="text-3xl font-extrabold text-indigo-600">Admin Dashboard</h1>
        
        {/* TABS */}
        <div className="flex gap-6 mt-6">
          <button 
            onClick={() => setActiveTab('manage')}
            className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'manage' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            <Settings size={18} /> Manage Playgrounds
          </button>
          <button 
            onClick={() => setActiveTab('analytics')}
            className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors ${activeTab === 'analytics' ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
          >
            <BarChart3 size={18} /> Live Analytics
          </button>
        </div>
      </div>

      {activeTab === 'manage' && (
        <div className="space-y-10">
          {/* CREATE PLAYGROUND SECTION */}
          <section className="bg-white p-8 rounded-xl shadow-sm border border-gray-200">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">Create Playground</h2>
            
            {pgMessage && <div className="mb-6 p-4 bg-green-50 border border-green-200 text-green-700 rounded-lg">{pgMessage}</div>}
            {pgError && <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">{pgError}</div>}
            
            {createdUrl && (
              <div className="mb-6 p-5 bg-indigo-50 border border-indigo-200 rounded-lg flex flex-col md:flex-row gap-4 items-center justify-between">
                <div>
                  <h3 className="font-semibold text-indigo-900 mb-1">Public URL generated</h3>
                  <a href={createdUrl} target="_blank" rel="noreferrer" className="text-indigo-600 underline hover:text-indigo-800 text-sm">{createdUrl}</a>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button onClick={copyUrl} className="flex items-center gap-2 px-3 py-1.5 bg-white border border-indigo-200 text-indigo-700 rounded-md hover:bg-indigo-100 transition-colors text-sm font-medium">
                    {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <Link to={`/p/${createdUrl.split('/').pop()}`} target="_blank" className="flex items-center gap-2 px-3 py-1.5 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors text-sm font-medium">
                    <ExternalLink size={16} /> Open
                  </Link>
                </div>
              </div>
            )}

            <form onSubmit={createPlayground} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Playground Name</label>
                  <input 
                    required 
                    value={name} 
                    onChange={e => setName(e.target.value)} 
                    placeholder="Enter playground name"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all" 
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Playground Slug</label>
                  <input 
                    required 
                    value={slug} 
                    onChange={e => setSlug(e.target.value)} 
                    placeholder="e.g. best-programming-languages"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all" 
                  />
                  <p className="mt-2 text-xs text-gray-500">Slug will be used in the public URL.</p>
                </div>
              </div>
              <button type="submit" className="w-full md:w-auto bg-indigo-600 text-white font-medium px-6 py-2.5 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm">
                Create Playground
              </button>
            </form>
          </section>

          {/* ADD ITEM SECTION */}
          <section className="bg-white p-8 rounded-xl shadow-sm border border-gray-200">
            <h2 className="text-2xl font-bold mb-6 text-gray-800">Add Item to Playground</h2>
            
            {itemMessage && <div className="mb-6 p-4 bg-green-50 border border-green-200 text-green-700 rounded-lg">{itemMessage}</div>}
            {itemError && <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">{itemError}</div>}

            <form onSubmit={createItem} className="space-y-6">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Select Playground</label>
                <select 
                  required 
                  value={selectedPlayground} 
                  onChange={e => setSelectedPlayground(e.target.value)} 
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                >
                  <option value="">Select a playground...</option>
                  {playgrounds.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Item Title</label>
                <input 
                  required 
                  value={itemTitle} 
                  onChange={e => setItemTitle(e.target.value)} 
                  placeholder="Enter item title"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all" 
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">Item Description</label>
                <textarea 
                  value={itemDesc} 
                  onChange={e => setItemDesc(e.target.value)} 
                  placeholder="Enter item description (optional)"
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all resize-y" 
                />
              </div>
              <button type="submit" className="w-full md:w-auto bg-indigo-600 text-white font-medium px-6 py-2.5 rounded-lg hover:bg-indigo-700 transition-colors shadow-sm">
                Add Item
              </button>
            </form>
          </section>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 flex flex-col md:flex-row gap-6 items-end justify-between">
            <div className="flex-1 w-full">
              <label className="block text-sm font-semibold text-gray-700 mb-2">Select Playground to Monitor</label>
              <select 
                value={analyticsPg} 
                onChange={e => setAnalyticsPg(e.target.value)} 
                className="w-full md:w-64 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
              >
                {playgrounds.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            {analyticsPg && (
              <div className="shrink-0 flex items-center gap-2">
                 <div className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse" />
                 <span className="text-sm font-medium text-gray-600">Receiving Live Updates</span>
              </div>
            )}
          </div>

          {analyticsPg ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
                <h3 className="font-bold text-gray-800">Overall Rankings Leaderboard</h3>
                <div className="flex gap-2">
                  <select 
                    value={sortField} 
                    onChange={e => setSortField(e.target.value as any)}
                    className="text-sm border-gray-300 rounded-md shadow-sm outline-none px-2 py-1"
                  >
                    <option value="score">Sort by Score</option>
                    <option value="votes">Sort by Votes</option>
                  </select>
                </div>
              </div>
              
              {items.length === 0 ? (
                <div className="p-12 text-center text-gray-500">
                  <BarChart3 className="mx-auto mb-3 opacity-20" size={48} />
                  <p>No items added to this playground yet.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-white border-b border-gray-200 text-sm font-medium text-gray-500">
                        <th className="py-3 px-6">Rank</th>
                        <th className="py-3 px-6">Item Title</th>
                        <th className="py-3 px-6 text-center">Current Tier</th>
                        <th className="py-3 px-6 text-right">Avg Score</th>
                        <th className="py-3 px-6 text-right">Total Votes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {sortedItems.map((item, index) => {
                        const tier = tiers.find(t => t.id === item.global_tier_id);
                        return (
                          <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                            <td className="py-4 px-6 text-gray-500 font-medium">#{index + 1}</td>
                            <td className="py-4 px-6 font-semibold text-gray-900">{item.title}</td>
                            <td className="py-4 px-6 text-center">
                              {tier ? (
                                <span 
                                  className="inline-flex items-center justify-center w-8 h-8 rounded font-bold text-gray-800 shadow-sm"
                                  style={{ backgroundColor: tier.color }}
                                >
                                  {tier.name}
                                </span>
                              ) : (
                                <span className="text-gray-400 text-sm italic">Unranked</span>
                              )}
                            </td>
                            <td className="py-4 px-6 text-right font-mono font-medium text-indigo-600">
                              {Number(item.average_score || 0).toFixed(2)}
                            </td>
                            <td className="py-4 px-6 text-right font-mono text-gray-600">
                              {item.vote_count || 0}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
             <div className="text-center py-12 text-gray-500">
               Please create a playground first.
             </div>
          )}
        </div>
      )}
    </div>
  );
}
