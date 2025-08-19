import React, { useState, useEffect } from 'react';
import {
  Search,
  Filter,
  SortAsc,
  SortDesc,
  Calendar,
  User,
  Users,
  MapPin,
  Tag,
  Star,
  Clock,
  FileText,
  CheckSquare,
  Building,
  Mail,
  Phone,
  Globe,
  Hash,
  DollarSign,
  Percent,
  ToggleLeft,
  X,
  Plus,
  Save,
  BookOpen,
  History,
  Download,
  Share,
  Settings,
  Eye,
  Edit,
  Trash2,
  Copy,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  CheckCircle,
  Zap,
  Target,
  TrendingUp,
  BarChart3,
  PieChart,
  Activity
} from 'lucide-react';

interface AdvancedSearchProps {
  user: any;
  organization: any;
}

interface SearchFilter {
  id: string;
  field: string;
  operator: string;
  value: any;
  type: string;
}

interface SavedSearch {
  id: string;
  name: string;
  description?: string;
  filters: SearchFilter[];
  sort_field: string;
  sort_direction: 'asc' | 'desc';
  entity_types: string[];
  created_at: string;
  updated_at: string;
  is_public: boolean;
  created_by: string;
}

interface SearchResult {
  id: string;
  type: string;
  title: string;
  description: string;
  metadata: any;
  score: number;
  highlights: string[];
  created_at: string;
  updated_at: string;
}

const AdvancedSearch: React.FC<AdvancedSearchProps> = ({ user, organization }) => {
  const [activeTab, setActiveTab] = useState('search');
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<SearchFilter[]>([]);
  const [sortField, setSortField] = useState('relevance');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [entityTypes, setEntityTypes] = useState<string[]>(['all']);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>([]);
  const [loading, setLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const entityTypeOptions = [
    { value: 'all', label: 'All Types', icon: Globe },
    { value: 'meeting', label: 'Meetings', icon: Users },
    { value: 'task', label: 'Tasks', icon: CheckSquare },
    { value: 'user', label: 'Users', icon: User },
    { value: 'organization', label: 'Organizations', icon: Building },
    { value: 'project', label: 'Projects', icon: FileText },
    { value: 'contact', label: 'Contacts', icon: Mail },
    { value: 'document', label: 'Documents', icon: FileText },
    { value: 'note', label: 'Notes', icon: BookOpen }
  ];

  const searchFields = [
    { value: 'title', label: 'Title', type: 'text' },
    { value: 'description', label: 'Description', type: 'text' },
    { value: 'content', label: 'Content', type: 'text' },
    { value: 'tags', label: 'Tags', type: 'tags' },
    { value: 'status', label: 'Status', type: 'select' },
    { value: 'priority', label: 'Priority', type: 'select' },
    { value: 'assignee', label: 'Assignee', type: 'user' },
    { value: 'creator', label: 'Creator', type: 'user' },
    { value: 'created_at', label: 'Created Date', type: 'date' },
    { value: 'updated_at', label: 'Updated Date', type: 'date' },
    { value: 'due_date', label: 'Due Date', type: 'date' },
    { value: 'budget', label: 'Budget', type: 'number' },
    { value: 'progress', label: 'Progress', type: 'percentage' },
    { value: 'rating', label: 'Rating', type: 'rating' },
    { value: 'location', label: 'Location', type: 'location' }
  ];

  const operators = {
    text: [
      { value: 'contains', label: 'Contains' },
      { value: 'equals', label: 'Equals' },
      { value: 'starts_with', label: 'Starts with' },
      { value: 'ends_with', label: 'Ends with' },
      { value: 'not_contains', label: 'Does not contain' }
    ],
    number: [
      { value: 'equals', label: 'Equals' },
      { value: 'greater_than', label: 'Greater than' },
      { value: 'less_than', label: 'Less than' },
      { value: 'between', label: 'Between' }
    ],
    date: [
      { value: 'equals', label: 'On' },
      { value: 'after', label: 'After' },
      { value: 'before', label: 'Before' },
      { value: 'between', label: 'Between' },
      { value: 'last_7_days', label: 'Last 7 days' },
      { value: 'last_30_days', label: 'Last 30 days' },
      { value: 'this_month', label: 'This month' },
      { value: 'this_year', label: 'This year' }
    ],
    select: [
      { value: 'equals', label: 'Is' },
      { value: 'not_equals', label: 'Is not' },
      { value: 'in', label: 'Is one of' }
    ],
    user: [
      { value: 'equals', label: 'Is' },
      { value: 'not_equals', label: 'Is not' },
      { value: 'in', label: 'Is one of' }
    ],
    tags: [
      { value: 'contains', label: 'Contains tag' },
      { value: 'contains_all', label: 'Contains all tags' },
      { value: 'contains_any', label: 'Contains any tag' },
      { value: 'not_contains', label: 'Does not contain tag' }
    ]
  };

  const sortOptions = [
    { value: 'relevance', label: 'Relevance' },
    { value: 'created_at', label: 'Created Date' },
    { value: 'updated_at', label: 'Updated Date' },
    { value: 'title', label: 'Title' },
    { value: 'priority', label: 'Priority' },
    { value: 'status', label: 'Status' },
    { value: 'rating', label: 'Rating' }
  ];

  useEffect(() => {
    loadSavedSearches();
    loadSearchHistory();
  }, []);

  useEffect(() => {
    if (searchQuery.length > 2) {
      generateSuggestions();
    } else {
      setSuggestions([]);
    }
  }, [searchQuery]);

  const loadSavedSearches = async () => {
    try {
      // Mock data - replace with actual API calls
      const mockSavedSearches: SavedSearch[] = [
        {
          id: '1',
          name: 'High Priority Tasks',
          description: 'All high priority tasks assigned to me',
          filters: [
            { id: '1', field: 'priority', operator: 'equals', value: 'high', type: 'select' },
            { id: '2', field: 'assignee', operator: 'equals', value: user.id, type: 'user' }
          ],
          sort_field: 'due_date',
          sort_direction: 'asc',
          entity_types: ['task'],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          is_public: false,
          created_by: user.id
        },
        {
          id: '2',
          name: 'Recent Meetings',
          description: 'Meetings from the last 30 days',
          filters: [
            { id: '1', field: 'created_at', operator: 'last_30_days', value: null, type: 'date' }
          ],
          sort_field: 'created_at',
          sort_direction: 'desc',
          entity_types: ['meeting'],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          is_public: true,
          created_by: user.id
        }
      ];
      setSavedSearches(mockSavedSearches);
    } catch (error) {
      console.error('Error loading saved searches:', error);
    }
  };

  const loadSearchHistory = () => {
    const history = localStorage.getItem('searchHistory');
    if (history) {
      setSearchHistory(JSON.parse(history));
    }
  };

  const saveSearchHistory = (query: string) => {
    const newHistory = [query, ...searchHistory.filter(h => h !== query)].slice(0, 10);
    setSearchHistory(newHistory);
    localStorage.setItem('searchHistory', JSON.stringify(newHistory));
  };

  const generateSuggestions = () => {
    // Mock suggestions - replace with actual API call
    const mockSuggestions = [
      'meeting notes',
      'project status',
      'task deadline',
      'user profile',
      'budget report'
    ].filter(s => s.toLowerCase().includes(searchQuery.toLowerCase()));
    setSuggestions(mockSuggestions);
    setShowSuggestions(true);
  };

  const handleSearch = async () => {
    if (!searchQuery.trim() && filters.length === 0) return;

    setLoading(true);
    try {
      // Save to history
      if (searchQuery.trim()) {
        saveSearchHistory(searchQuery);
      }

      // Mock search results - replace with actual API call
      const mockResults: SearchResult[] = [
        {
          id: '1',
          type: 'meeting',
          title: 'Weekly Team Standup',
          description: 'Regular team meeting to discuss progress and blockers',
          metadata: {
            participants: 8,
            duration: '30 minutes',
            status: 'completed',
            date: '2024-01-15'
          },
          score: 0.95,
          highlights: ['team', 'progress'],
          created_at: '2024-01-15T10:00:00Z',
          updated_at: '2024-01-15T10:30:00Z'
        },
        {
          id: '2',
          type: 'task',
          title: 'Update project documentation',
          description: 'Review and update all project documentation for Q1',
          metadata: {
            assignee: 'John Doe',
            priority: 'high',
            status: 'in_progress',
            due_date: '2024-01-20'
          },
          score: 0.87,
          highlights: ['project', 'documentation'],
          created_at: '2024-01-10T14:00:00Z',
          updated_at: '2024-01-15T09:00:00Z'
        },
        {
          id: '3',
          type: 'user',
          title: 'Sarah Johnson',
          description: 'Senior Product Manager at Acme Corp',
          metadata: {
            department: 'Product',
            role: 'Senior Manager',
            email: 'sarah.johnson@acme.com',
            last_login: '2024-01-15'
          },
          score: 0.76,
          highlights: ['manager'],
          created_at: '2024-01-01T00:00:00Z',
          updated_at: '2024-01-15T08:00:00Z'
        }
      ];

      setResults(mockResults);
      setShowSuggestions(false);
    } catch (error) {
      console.error('Error performing search:', error);
    } finally {
      setLoading(false);
    }
  };

  const addFilter = () => {
    const newFilter: SearchFilter = {
      id: Date.now().toString(),
      field: 'title',
      operator: 'contains',
      value: '',
      type: 'text'
    };
    setFilters([...filters, newFilter]);
  };

  const updateFilter = (id: string, updates: Partial<SearchFilter>) => {
    setFilters(filters.map(f => f.id === id ? { ...f, ...updates } : f));
  };

  const removeFilter = (id: string) => {
    setFilters(filters.filter(f => f.id !== id));
  };

  const clearAllFilters = () => {
    setFilters([]);
    setSearchQuery('');
    setEntityTypes(['all']);
    setSortField('relevance');
    setSortDirection('desc');
  };

  const applySavedSearch = (savedSearch: SavedSearch) => {
    setSearchQuery('');
    setFilters(savedSearch.filters);
    setSortField(savedSearch.sort_field);
    setSortDirection(savedSearch.sort_direction);
    setEntityTypes(savedSearch.entity_types);
    handleSearch();
  };

  const SaveSearchDialog = () => {
    const [searchName, setSearchName] = useState('');
    const [searchDescription, setSearchDescription] = useState('');
    const [isPublic, setIsPublic] = useState(false);

    const handleSave = async () => {
      try {
        const newSavedSearch: SavedSearch = {
          id: Date.now().toString(),
          name: searchName,
          description: searchDescription,
          filters,
          sort_field: sortField,
          sort_direction: sortDirection,
          entity_types: entityTypes,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          is_public: isPublic,
          created_by: user.id
        };
        setSavedSearches([...savedSearches, newSavedSearch]);
        setShowSaveDialog(false);
        setSearchName('');
        setSearchDescription('');
        setIsPublic(false);
      } catch (error) {
        console.error('Error saving search:', error);
      }
    };

    return (
      <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
        <div className="relative top-20 mx-auto p-5 border w-full max-w-md shadow-lg rounded-md bg-white">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-medium text-gray-900">Save Search</h3>
            <button
              onClick={() => setShowSaveDialog(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Search Name</label>
              <input
                type="text"
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2"
                placeholder="Enter search name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Description (Optional)</label>
              <textarea
                value={searchDescription}
                onChange={(e) => setSearchDescription(e.target.value)}
                className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2"
                rows={3}
                placeholder="Describe this search"
              />
            </div>
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="mr-2"
              />
              <label className="text-sm text-gray-700">Make this search public</label>
            </div>
          </div>

          <div className="flex justify-end space-x-3 mt-6">
            <button
              onClick={() => setShowSaveDialog(false)}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={!searchName.trim()}
              className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4 mr-2 inline" />
              Save Search
            </button>
          </div>
        </div>
      </div>
    );
  };

  const SearchTab = () => (
    <div className="space-y-6">
      {/* Search Input */}
      <div className="relative">
        <div className="flex items-center space-x-4">
          <div className="flex-1 relative">
            <Search className="h-5 w-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search across all your data..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
              onFocus={() => setShowSuggestions(suggestions.length > 0)}
              onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
              className="pl-10 pr-4 py-3 border border-gray-300 rounded-lg w-full text-lg"
            />
            
            {/* Search Suggestions */}
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 bg-white border border-gray-300 rounded-lg shadow-lg z-10 mt-1">
                {suggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      setSearchQuery(suggestion);
                      setShowSuggestions(false);
                    }}
                    className="w-full text-left px-4 py-2 hover:bg-gray-50 first:rounded-t-lg last:rounded-b-lg"
                  >
                    <Search className="h-4 w-4 inline mr-2 text-gray-400" />
                    {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>
          
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`px-4 py-3 border rounded-lg flex items-center space-x-2 ${
              showFilters || filters.length > 0
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
          >
            <Filter className="h-5 w-5" />
            <span>Filters</span>
            {filters.length > 0 && (
              <span className="bg-blue-600 text-white rounded-full px-2 py-1 text-xs">
                {filters.length}
              </span>
            )}
          </button>
          
          <button
            onClick={handleSearch}
            disabled={loading}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center space-x-2"
          >
            {loading ? (
              <RefreshCw className="h-5 w-5 animate-spin" />
            ) : (
              <Search className="h-5 w-5" />
            )}
            <span>Search</span>
          </button>
        </div>
      </div>

      {/* Entity Type Filter */}
      <div className="flex flex-wrap gap-2">
        {entityTypeOptions.map((type) => {
          const Icon = type.icon;
          const isSelected = entityTypes.includes(type.value) || (entityTypes.includes('all') && type.value === 'all');
          return (
            <button
              key={type.value}
              onClick={() => {
                if (type.value === 'all') {
                  setEntityTypes(['all']);
                } else {
                  const newTypes = entityTypes.includes('all') ? [type.value] : 
                    entityTypes.includes(type.value) ? 
                      entityTypes.filter(t => t !== type.value) :
                      [...entityTypes.filter(t => t !== 'all'), type.value];
                  setEntityTypes(newTypes.length === 0 ? ['all'] : newTypes);
                }
              }}
              className={`flex items-center space-x-2 px-3 py-2 rounded-lg border text-sm ${
                isSelected
                  ? 'border-blue-500 bg-blue-50 text-blue-700'
                  : 'border-gray-300 text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{type.label}</span>
            </button>
          );
        })}
      </div>

      {/* Advanced Filters */}
      {showFilters && (
        <div className="bg-gray-50 rounded-lg p-6 space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-medium text-gray-900">Advanced Filters</h3>
            <div className="flex space-x-2">
              <button
                onClick={addFilter}
                className="flex items-center space-x-2 px-3 py-2 text-sm text-blue-600 hover:text-blue-800"
              >
                <Plus className="h-4 w-4" />
                <span>Add Filter</span>
              </button>
              {filters.length > 0 && (
                <button
                  onClick={clearAllFilters}
                  className="flex items-center space-x-2 px-3 py-2 text-sm text-red-600 hover:text-red-800"
                >
                  <X className="h-4 w-4" />
                  <span>Clear All</span>
                </button>
              )}
            </div>
          </div>

          {filters.map((filter) => {
            const field = searchFields.find(f => f.value === filter.field);
            const availableOperators = operators[field?.type as keyof typeof operators] || operators.text;
            
            return (
              <div key={filter.id} className="flex items-center space-x-3 bg-white p-4 rounded-lg border">
                <select
                  value={filter.field}
                  onChange={(e) => {
                    const newField = searchFields.find(f => f.value === e.target.value);
                    updateFilter(filter.id, {
                      field: e.target.value,
                      type: newField?.type || 'text',
                      operator: operators[newField?.type as keyof typeof operators]?.[0]?.value || 'contains',
                      value: ''
                    });
                  }}
                  className="border border-gray-300 rounded-md px-3 py-2 text-sm"
                >
                  {searchFields.map(field => (
                    <option key={field.value} value={field.value}>{field.label}</option>
                  ))}
                </select>
                
                <select
                  value={filter.operator}
                  onChange={(e) => updateFilter(filter.id, { operator: e.target.value })}
                  className="border border-gray-300 rounded-md px-3 py-2 text-sm"
                >
                  {availableOperators.map(op => (
                    <option key={op.value} value={op.value}>{op.label}</option>
                  ))}
                </select>
                
                {filter.type === 'date' && !['last_7_days', 'last_30_days', 'this_month', 'this_year'].includes(filter.operator) && (
                  <input
                    type="date"
                    value={filter.value}
                    onChange={(e) => updateFilter(filter.id, { value: e.target.value })}
                    className="border border-gray-300 rounded-md px-3 py-2 text-sm"
                  />
                )}
                
                {filter.type === 'text' && (
                  <input
                    type="text"
                    value={filter.value}
                    onChange={(e) => updateFilter(filter.id, { value: e.target.value })}
                    placeholder="Enter value"
                    className="border border-gray-300 rounded-md px-3 py-2 text-sm flex-1"
                  />
                )}
                
                {filter.type === 'number' && (
                  <input
                    type="number"
                    value={filter.value}
                    onChange={(e) => updateFilter(filter.id, { value: e.target.value })}
                    placeholder="Enter number"
                    className="border border-gray-300 rounded-md px-3 py-2 text-sm"
                  />
                )}
                
                <button
                  onClick={() => removeFilter(filter.id)}
                  className="p-2 text-red-600 hover:text-red-800"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            );
          })}

          {/* Sort Options */}
          <div className="flex items-center space-x-4 pt-4 border-t">
            <span className="text-sm font-medium text-gray-700">Sort by:</span>
            <select
              value={sortField}
              onChange={(e) => setSortField(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              {sortOptions.map(option => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
            <button
              onClick={() => setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc')}
              className="flex items-center space-x-1 px-3 py-2 border border-gray-300 rounded-md text-sm hover:bg-gray-50"
            >
              {sortDirection === 'asc' ? (
                <SortAsc className="h-4 w-4" />
              ) : (
                <SortDesc className="h-4 w-4" />
              )}
              <span>{sortDirection === 'asc' ? 'Ascending' : 'Descending'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Search Results */}
      {results.length > 0 && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-medium text-gray-900">
              Search Results ({results.length})
            </h3>
            <div className="flex space-x-2">
              <button
                onClick={() => setShowSaveDialog(true)}
                className="flex items-center space-x-2 px-3 py-2 text-sm text-blue-600 hover:text-blue-800"
              >
                <Save className="h-4 w-4" />
                <span>Save Search</span>
              </button>
              <button className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-800">
                <Download className="h-4 w-4" />
                <span>Export</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {results.map((result) => {
              const entityType = entityTypeOptions.find(t => t.value === result.type);
              const Icon = entityType?.icon || FileText;
              
              return (
                <div key={result.id} className="bg-white border rounded-lg p-6 hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-2">
                        <Icon className="h-5 w-5 text-gray-500" />
                        <span className="text-sm text-gray-500 capitalize">{result.type}</span>
                        <span className="text-sm text-gray-400">•</span>
                        <span className="text-sm text-gray-500">
                          Score: {Math.round(result.score * 100)}%
                        </span>
                      </div>
                      
                      <h4 className="text-lg font-medium text-gray-900 mb-2">
                        {result.title}
                      </h4>
                      
                      <p className="text-gray-600 mb-3">{result.description}</p>
                      
                      {result.highlights.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-3">
                          {result.highlights.map((highlight, index) => (
                            <span
                              key={index}
                              className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-yellow-100 text-yellow-800"
                            >
                              {highlight}
                            </span>
                          ))}
                        </div>
                      )}
                      
                      <div className="flex items-center space-x-4 text-sm text-gray-500">
                        <span>Created: {new Date(result.created_at).toLocaleDateString()}</span>
                        <span>•</span>
                        <span>Updated: {new Date(result.updated_at).toLocaleDateString()}</span>
                        {result.metadata && Object.keys(result.metadata).length > 0 && (
                          <>
                            <span>•</span>
                            <div className="flex space-x-2">
                              {Object.entries(result.metadata).slice(0, 2).map(([key, value]) => (
                                <span key={key} className="text-xs bg-gray-100 px-2 py-1 rounded">
                                  {key}: {String(value)}
                                </span>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                    
                    <div className="flex items-center space-x-2">
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button className="p-2 text-gray-400 hover:text-gray-600">
                        <Share className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search History */}
      {searchHistory.length > 0 && results.length === 0 && (
        <div className="bg-white border rounded-lg p-6">
          <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Searches</h3>
          <div className="space-y-2">
            {searchHistory.slice(0, 5).map((query, index) => (
              <button
                key={index}
                onClick={() => {
                  setSearchQuery(query);
                  handleSearch();
                }}
                className="flex items-center space-x-2 w-full text-left p-2 hover:bg-gray-50 rounded"
              >
                <History className="h-4 w-4 text-gray-400" />
                <span className="text-gray-700">{query}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  const SavedSearchesTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">Saved Searches</h3>
        <button
          onClick={() => setShowSaveDialog(true)}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
        >
          <Plus className="h-4 w-4 mr-2" />
          Save Current Search
        </button>
      </div>

      <div className="grid gap-4">
        {savedSearches.map((search) => (
          <div key={search.id} className="bg-white border rounded-lg p-6">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center space-x-2 mb-2">
                  <h4 className="text-lg font-medium text-gray-900">{search.name}</h4>
                  {search.is_public && (
                    <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">
                      Public
                    </span>
                  )}
                </div>
                
                {search.description && (
                  <p className="text-gray-600 mb-3">{search.description}</p>
                )}
                
                <div className="flex items-center space-x-4 text-sm text-gray-500 mb-3">
                  <span>Entities: {search.entity_types.join(', ')}</span>
                  <span>•</span>
                  <span>Filters: {search.filters.length}</span>
                  <span>•</span>
                  <span>Created: {new Date(search.created_at).toLocaleDateString()}</span>
                </div>
                
                {search.filters.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {search.filters.slice(0, 3).map((filter, index) => (
                      <span
                        key={index}
                        className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800"
                      >
                        {filter.field} {filter.operator} {filter.value}
                      </span>
                    ))}
                    {search.filters.length > 3 && (
                      <span className="text-xs text-gray-500">+{search.filters.length - 3} more</span>
                    )}
                  </div>
                )}
              </div>
              
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => applySavedSearch(search)}
                  className="px-3 py-2 text-sm text-blue-600 hover:text-blue-800"
                >
                  Apply
                </button>
                <button className="p-2 text-gray-400 hover:text-gray-600">
                  <Edit className="h-4 w-4" />
                </button>
                <button className="p-2 text-gray-400 hover:text-gray-600">
                  <Copy className="h-4 w-4" />
                </button>
                <button className="p-2 text-gray-400 hover:text-red-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const tabs = [
    { id: 'search', name: 'Search', icon: Search },
    { id: 'saved', name: 'Saved Searches', icon: BookOpen },
    { id: 'analytics', name: 'Search Analytics', icon: BarChart3 }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Advanced Search</h2>
          <p className="text-gray-600 mt-1">
            Search across all your data with powerful filters and saved searches
          </p>
        </div>
        <div className="flex space-x-3">
          <button className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
            <Settings className="h-4 w-4 mr-2" />
            Search Settings
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === tab.id
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{tab.name}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab Content */}
      <div>
        {activeTab === 'search' && <SearchTab />}
        {activeTab === 'saved' && <SavedSearchesTab />}
        {activeTab === 'analytics' && (
          <div className="text-center py-12">
            <BarChart3 className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Search Analytics</h3>
            <p className="text-gray-600 mb-6">View insights about your search patterns and popular queries</p>
            <button className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700">
              <Activity className="h-4 w-4 mr-2" />
              View Analytics
            </button>
          </div>
        )}
      </div>

      {/* Save Search Dialog */}
      {showSaveDialog && <SaveSearchDialog />}
    </div>
  );
};

export { AdvancedSearch };
export default AdvancedSearch;