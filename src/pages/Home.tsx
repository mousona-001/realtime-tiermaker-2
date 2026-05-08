import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { insforge } from '../lib/insforge';
import { Search, Users, LayoutDashboard, Plus } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

type Playground = {
  id: string;
  name: string;
  slug: string;
  itemCount?: number;
  voteCount?: number;
};

export default function Home() {
  const [playgrounds, setPlaygrounds] = useState<Playground[]>([]);
  const [filteredPlaygrounds, setFilteredPlaygrounds] = useState<Playground[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const { isAdmin } = useAuth();

  useEffect(() => {
    const loadData = async () => {
      // Fetch playgrounds
      const { data: pgData } = await insforge.database.from('playgrounds')
        .select('id, name, slug')
        .is('deleted_at', null);

      if (!pgData) {
        setLoading(false);
        return;
      }

      // Fetch basic metrics for activity indicators
      const { data: itemsData } = await insforge.database.from('items').select('id, playground_id');
      const { data: votesData } = await insforge.database.from('votes').select('id, playground_id');

      const itemsMap = (itemsData || []).reduce((acc: any, item: any) => {
        acc[item.playground_id] = (acc[item.playground_id] || 0) + 1;
        return acc;
      }, {});

      const votesMap = (votesData || []).reduce((acc: any, vote: any) => {
        acc[vote.playground_id] = (acc[vote.playground_id] || 0) + 1;
        return acc;
      }, {});

      const enrichedPlaygrounds = (pgData as Playground[]).map(pg => ({
        ...pg,
        itemCount: itemsMap[pg.id] || 0,
        voteCount: votesMap[pg.id] || 0
      }));

      setPlaygrounds(enrichedPlaygrounds);
      setFilteredPlaygrounds(enrichedPlaygrounds);
      setLoading(false);
    };

    loadData();
  }, []);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setFilteredPlaygrounds(playgrounds);
      return;
    }
    const query = searchQuery.toLowerCase();
    setFilteredPlaygrounds(playgrounds.filter(p => p.name.toLowerCase().includes(query) || p.slug.toLowerCase().includes(query)));
  }, [searchQuery, playgrounds]);

  return (
    <div className="flex-1 bg-gray-50 flex flex-col">
      {/* HERO SECTION */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto w-full px-6 py-16 md:py-20 text-center">
          <h1 className="text-4xl md:text-5xl font-extrabold text-gray-900 tracking-tight mb-4">
            Welcome to <span className="text-indigo-600">Tiermaker</span>
          </h1>
          <p className="text-lg md:text-xl text-gray-500 max-w-2xl mx-auto">
            Join a playground, drag items to rank them, and watch the global consensus evolve in real-time.
          </p>
          
          <div className="mt-10 max-w-xl mx-auto relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              className="block w-full pl-11 pr-4 py-4 bg-gray-50 border border-gray-200 rounded-xl text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all shadow-sm text-lg"
              placeholder="Search playgrounds by name or slug..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* DIRECTORY SECTION */}
      <div className="max-w-5xl mx-auto w-full px-6 py-12 flex-1">
        <div className="flex justify-between items-end mb-8 border-b border-gray-200 pb-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Public Directory</h2>
            <span className="text-sm font-medium text-gray-500">{filteredPlaygrounds.length} found</span>
          </div>
          {isAdmin && (
            <Link to="/admin" className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-indigo-700 transition-colors shadow-sm">
              <Plus size={18} /> Create Playground
            </Link>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-white p-6 rounded-2xl border border-gray-200 h-48"></div>
            ))}
          </div>
        ) : filteredPlaygrounds.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center shadow-sm">
            <LayoutDashboard className="mx-auto h-12 w-12 text-gray-300 mb-4" />
            <h3 className="text-lg font-medium text-gray-900">No playgrounds found</h3>
            <p className="mt-1 text-gray-500">Try adjusting your search query or check back later.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPlaygrounds.map(p => (
              <Link key={p.id} to={`/p/${p.slug}`} className="group flex flex-col bg-white rounded-2xl border border-gray-200 shadow-sm hover:shadow-md hover:border-indigo-300 transition-all overflow-hidden">
                <div className="p-6 flex-1">
                  <h3 className="text-xl font-bold text-gray-900 group-hover:text-indigo-600 mb-1 line-clamp-2 leading-tight transition-colors">
                    {p.name}
                  </h3>
                  <p className="text-sm text-gray-500 mb-6 truncate">/{p.slug}</p>
                  
                  <div className="flex flex-wrap gap-3">
                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-gray-50 border border-gray-100 rounded-md text-xs font-medium text-gray-600">
                      <LayoutDashboard size={14} className="text-gray-400" />
                      {p.itemCount} items
                    </div>
                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-indigo-50 border border-indigo-100 rounded-md text-xs font-medium text-indigo-700">
                      <Users size={14} className="text-indigo-500" />
                      {p.voteCount} votes
                    </div>
                  </div>
                </div>
                <div className="bg-gray-50 px-6 py-4 border-t border-gray-100 flex justify-between items-center group-hover:bg-indigo-50 transition-colors">
                  <span className="text-sm font-semibold text-gray-600 group-hover:text-indigo-700 transition-colors">Join Playground</span>
                  <span className="text-indigo-500 group-hover:translate-x-1 transition-transform">→</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
