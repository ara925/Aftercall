import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Brain,
  Target,
  AlertTriangle,
  CheckCircle,
  Clock,
  Users,
  Calendar,
  BarChart3,
  PieChart,
  LineChart,
  Activity,
  Zap,
  Lightbulb,
  Star,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  RefreshCw,
  Settings,
  Download,
  Share,
  Filter,
  Eye,
  EyeOff,
  ChevronRight,
  ChevronDown,
  Info,
  Sparkles,
  Gauge,
  MapPin,
  DollarSign,
  Percent,
  Hash,
  Globe,
  Building,
  FileText,
  Mail,
  Phone,
  MessageSquare,
  Video,
  Calendar as CalendarIcon,
  Clock as ClockIcon
} from 'lucide-react';

interface PredictiveAnalyticsProps {
  user: any;
  organization: any;
}

interface Prediction {
  id: string;
  type: string;
  title: string;
  description: string;
  confidence: number;
  impact: 'high' | 'medium' | 'low';
  category: string;
  timeframe: string;
  data_points: number;
  created_at: string;
  recommendations: string[];
  metrics: {
    current_value: number;
    predicted_value: number;
    change_percentage: number;
    trend: 'up' | 'down' | 'stable';
  };
}

interface Insight {
  id: string;
  title: string;
  description: string;
  type: 'opportunity' | 'risk' | 'trend' | 'anomaly';
  priority: 'high' | 'medium' | 'low';
  confidence: number;
  affected_areas: string[];
  action_items: string[];
  created_at: string;
}

interface ModelPerformance {
  model_name: string;
  accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
  last_trained: string;
  data_quality: number;
  prediction_count: number;
}

const PredictiveAnalytics: React.FC<PredictiveAnalyticsProps> = ({ user, organization }) => {
  const [activeTab, setActiveTab] = useState('predictions');
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [modelPerformance, setModelPerformance] = useState<ModelPerformance[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTimeframe, setSelectedTimeframe] = useState('30d');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showConfidenceFilter, setShowConfidenceFilter] = useState(false);
  const [minConfidence, setMinConfidence] = useState(70);
  const [expandedPredictions, setExpandedPredictions] = useState<Set<string>>(new Set());

  const timeframeOptions = [
    { value: '7d', label: '7 Days' },
    { value: '30d', label: '30 Days' },
    { value: '90d', label: '90 Days' },
    { value: '1y', label: '1 Year' }
  ];

  const categoryOptions = [
    { value: 'all', label: 'All Categories' },
    { value: 'productivity', label: 'Productivity' },
    { value: 'engagement', label: 'User Engagement' },
    { value: 'performance', label: 'Performance' },
    { value: 'resource', label: 'Resource Usage' },
    { value: 'quality', label: 'Quality Metrics' },
    { value: 'risk', label: 'Risk Assessment' },
    { value: 'growth', label: 'Growth Opportunities' }
  ];

  useEffect(() => {
    loadPredictions();
    loadInsights();
    loadModelPerformance();
  }, [selectedTimeframe, selectedCategory, minConfidence]);

  const loadPredictions = async () => {
    setLoading(true);
    try {
      // Mock data - replace with actual API calls
      const mockPredictions: Prediction[] = [
        {
          id: '1',
          type: 'meeting_efficiency',
          title: 'Meeting Efficiency Improvement',
          description: 'Based on current patterns, implementing shorter meeting durations could increase team productivity by 15%',
          confidence: 87,
          impact: 'high',
          category: 'productivity',
          timeframe: '30 days',
          data_points: 450,
          created_at: new Date().toISOString(),
          recommendations: [
            'Reduce average meeting duration from 60 to 45 minutes',
            'Implement mandatory agenda sharing 24 hours before meetings',
            'Use async communication for status updates'
          ],
          metrics: {
            current_value: 65,
            predicted_value: 80,
            change_percentage: 23,
            trend: 'up'
          }
        },
        {
          id: '2',
          type: 'user_churn',
          title: 'User Retention Risk',
          description: 'Analysis indicates 12% of users show early signs of disengagement and may churn within 60 days',
          confidence: 92,
          impact: 'high',
          category: 'risk',
          timeframe: '60 days',
          data_points: 1200,
          created_at: new Date().toISOString(),
          recommendations: [
            'Implement proactive outreach to at-risk users',
            'Provide additional training resources',
            'Offer personalized feature recommendations'
          ],
          metrics: {
            current_value: 88,
            predicted_value: 76,
            change_percentage: -14,
            trend: 'down'
          }
        },
        {
          id: '3',
          type: 'resource_optimization',
          title: 'Server Resource Optimization',
          description: 'Current usage patterns suggest 25% reduction in server costs possible through intelligent scaling',
          confidence: 78,
          impact: 'medium',
          category: 'resource',
          timeframe: '90 days',
          data_points: 2100,
          created_at: new Date().toISOString(),
          recommendations: [
            'Implement auto-scaling based on usage patterns',
            'Optimize database queries during peak hours',
            'Consider serverless architecture for batch jobs'
          ],
          metrics: {
            current_value: 100,
            predicted_value: 75,
            change_percentage: -25,
            trend: 'down'
          }
        },
        {
          id: '4',
          type: 'feature_adoption',
          title: 'Feature Adoption Growth',
          description: 'New collaboration features show strong adoption signals, predicting 40% increase in usage',
          confidence: 84,
          impact: 'medium',
          category: 'growth',
          timeframe: '45 days',
          data_points: 800,
          created_at: new Date().toISOString(),
          recommendations: [
            'Increase visibility of collaboration features in UI',
            'Create guided tutorials for new features',
            'Send targeted email campaigns to inactive users'
          ],
          metrics: {
            current_value: 35,
            predicted_value: 49,
            change_percentage: 40,
            trend: 'up'
          }
        }
      ];
      
      // Filter by confidence and category
      const filteredPredictions = mockPredictions.filter(p => 
        p.confidence >= minConfidence &&
        (selectedCategory === 'all' || p.category === selectedCategory)
      );
      
      setPredictions(filteredPredictions);
    } catch (error) {
      console.error('Error loading predictions:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadInsights = async () => {
    try {
      // Mock data - replace with actual API calls
      const mockInsights: Insight[] = [
        {
          id: '1',
          title: 'Peak Productivity Hours Identified',
          description: 'Team productivity is 35% higher between 9-11 AM and 2-4 PM',
          type: 'opportunity',
          priority: 'high',
          confidence: 91,
          affected_areas: ['scheduling', 'meeting planning', 'task assignment'],
          action_items: [
            'Schedule important meetings during peak hours',
            'Assign complex tasks during high-productivity periods',
            'Avoid administrative tasks during peak times'
          ],
          created_at: new Date().toISOString()
        },
        {
          id: '2',
          title: 'Communication Pattern Anomaly',
          description: 'Unusual spike in urgent communications detected, indicating potential process bottlenecks',
          type: 'anomaly',
          priority: 'medium',
          confidence: 76,
          affected_areas: ['communication', 'workflow', 'team coordination'],
          action_items: [
            'Review current approval processes',
            'Identify communication bottlenecks',
            'Implement clearer escalation procedures'
          ],
          created_at: new Date().toISOString()
        },
        {
          id: '3',
          title: 'Cross-Team Collaboration Opportunity',
          description: 'Marketing and Product teams show complementary work patterns with 60% overlap potential',
          type: 'opportunity',
          priority: 'medium',
          confidence: 82,
          affected_areas: ['team collaboration', 'project management', 'resource allocation'],
          action_items: [
            'Facilitate cross-team project initiatives',
            'Create shared workspace for common projects',
            'Schedule regular cross-team sync meetings'
          ],
          created_at: new Date().toISOString()
        }
      ];
      setInsights(mockInsights);
    } catch (error) {
      console.error('Error loading insights:', error);
    }
  };

  const loadModelPerformance = async () => {
    try {
      // Mock data - replace with actual API calls
      const mockPerformance: ModelPerformance[] = [
        {
          model_name: 'User Engagement Predictor',
          accuracy: 89.5,
          precision: 87.2,
          recall: 91.8,
          f1_score: 89.4,
          last_trained: '2024-01-15T10:00:00Z',
          data_quality: 94.2,
          prediction_count: 1250
        },
        {
          model_name: 'Meeting Efficiency Analyzer',
          accuracy: 92.1,
          precision: 90.5,
          recall: 93.7,
          f1_score: 92.1,
          last_trained: '2024-01-14T15:30:00Z',
          data_quality: 96.8,
          prediction_count: 890
        },
        {
          model_name: 'Resource Usage Optimizer',
          accuracy: 85.3,
          precision: 83.9,
          recall: 87.1,
          f1_score: 85.5,
          last_trained: '2024-01-13T09:15:00Z',
          data_quality: 91.5,
          prediction_count: 2100
        }
      ];
      setModelPerformance(mockPerformance);
    } catch (error) {
      console.error('Error loading model performance:', error);
    }
  };

  const togglePredictionExpansion = (predictionId: string) => {
    const newExpanded = new Set(expandedPredictions);
    if (newExpanded.has(predictionId)) {
      newExpanded.delete(predictionId);
    } else {
      newExpanded.add(predictionId);
    }
    setExpandedPredictions(newExpanded);
  };

  const getImpactColor = (impact: string) => {
    switch (impact) {
      case 'high': return 'text-red-600 bg-red-100';
      case 'medium': return 'text-yellow-600 bg-yellow-100';
      case 'low': return 'text-green-600 bg-green-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getInsightTypeColor = (type: string) => {
    switch (type) {
      case 'opportunity': return 'text-green-600 bg-green-100';
      case 'risk': return 'text-red-600 bg-red-100';
      case 'trend': return 'text-blue-600 bg-blue-100';
      case 'anomaly': return 'text-orange-600 bg-orange-100';
      default: return 'text-gray-600 bg-gray-100';
    }
  };

  const getInsightIcon = (type: string) => {
    switch (type) {
      case 'opportunity': return Lightbulb;
      case 'risk': return AlertTriangle;
      case 'trend': return TrendingUp;
      case 'anomaly': return Zap;
      default: return Info;
    }
  };

  const PredictionsTab = () => (
    <div className="space-y-6">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4 p-4 bg-gray-50 rounded-lg">
        <div className="flex items-center space-x-2">
          <label className="text-sm font-medium text-gray-700">Timeframe:</label>
          <select
            value={selectedTimeframe}
            onChange={(e) => setSelectedTimeframe(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-1 text-sm"
          >
            {timeframeOptions.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        
        <div className="flex items-center space-x-2">
          <label className="text-sm font-medium text-gray-700">Category:</label>
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="border border-gray-300 rounded-md px-3 py-1 text-sm"
          >
            {categoryOptions.map(option => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
        
        <div className="flex items-center space-x-2">
          <label className="text-sm font-medium text-gray-700">Min Confidence:</label>
          <input
            type="range"
            min="50"
            max="100"
            value={minConfidence}
            onChange={(e) => setMinConfidence(Number(e.target.value))}
            className="w-20"
          />
          <span className="text-sm text-gray-600">{minConfidence}%</span>
        </div>
        
        <button
          onClick={loadPredictions}
          disabled={loading}
          className="flex items-center space-x-2 px-3 py-1 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Predictions List */}
      <div className="space-y-4">
        {predictions.map((prediction) => {
          const isExpanded = expandedPredictions.has(prediction.id);
          const TrendIcon = prediction.metrics.trend === 'up' ? ArrowUp : 
                           prediction.metrics.trend === 'down' ? ArrowDown : ArrowRight;
          
          return (
            <div key={prediction.id} className="bg-white border rounded-lg overflow-hidden">
              <div className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <Brain className="h-5 w-5 text-blue-600" />
                      <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${getImpactColor(prediction.impact)}`}>
                        {prediction.impact.toUpperCase()} IMPACT
                      </span>
                      <span className="text-sm text-gray-500">
                        {prediction.confidence}% confidence
                      </span>
                      <span className="text-sm text-gray-400">•</span>
                      <span className="text-sm text-gray-500">
                        {prediction.data_points} data points
                      </span>
                    </div>
                    
                    <h3 className="text-lg font-medium text-gray-900 mb-2">
                      {prediction.title}
                    </h3>
                    
                    <p className="text-gray-600 mb-4">{prediction.description}</p>
                    
                    <div className="flex items-center space-x-6">
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-500">Current:</span>
                        <span className="font-medium">{prediction.metrics.current_value}</span>
                      </div>
                      <TrendIcon className={`h-4 w-4 ${
                        prediction.metrics.trend === 'up' ? 'text-green-600' :
                        prediction.metrics.trend === 'down' ? 'text-red-600' :
                        'text-gray-600'
                      }`} />
                      <div className="flex items-center space-x-2">
                        <span className="text-sm text-gray-500">Predicted:</span>
                        <span className="font-medium">{prediction.metrics.predicted_value}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className={`text-sm font-medium ${
                          prediction.metrics.change_percentage > 0 ? 'text-green-600' :
                          prediction.metrics.change_percentage < 0 ? 'text-red-600' :
                          'text-gray-600'
                        }`}>
                          {prediction.metrics.change_percentage > 0 ? '+' : ''}
                          {prediction.metrics.change_percentage}%
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <div className="text-right">
                      <div className="text-sm text-gray-500">Timeframe</div>
                      <div className="font-medium">{prediction.timeframe}</div>
                    </div>
                    <button
                      onClick={() => togglePredictionExpansion(prediction.id)}
                      className="p-2 text-gray-400 hover:text-gray-600"
                    >
                      {isExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
                    </button>
                  </div>
                </div>
                
                {isExpanded && (
                  <div className="mt-6 pt-6 border-t border-gray-200">
                    <h4 className="text-md font-medium text-gray-900 mb-3">Recommendations</h4>
                    <ul className="space-y-2">
                      {prediction.recommendations.map((rec, index) => (
                        <li key={index} className="flex items-start space-x-2">
                          <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                          <span className="text-sm text-gray-700">{rec}</span>
                        </li>
                      ))}
                    </ul>
                    
                    <div className="flex justify-end space-x-3 mt-4">
                      <button className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-800">
                        <Download className="h-4 w-4" />
                        <span>Export</span>
                      </button>
                      <button className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-800">
                        <Share className="h-4 w-4" />
                        <span>Share</span>
                      </button>
                      <button className="flex items-center space-x-2 px-3 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700">
                        <Target className="h-4 w-4" />
                        <span>Create Action Plan</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const InsightsTab = () => (
    <div className="space-y-6">
      <div className="grid gap-4">
        {insights.map((insight) => {
          const Icon = getInsightIcon(insight.type);
          
          return (
            <div key={insight.id} className="bg-white border rounded-lg p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-3 mb-2">
                    <Icon className="h-5 w-5 text-blue-600" />
                    <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${getInsightTypeColor(insight.type)}`}>
                      {insight.type.toUpperCase()}
                    </span>
                    <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                      insight.priority === 'high' ? 'bg-red-100 text-red-800' :
                      insight.priority === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {insight.priority.toUpperCase()} PRIORITY
                    </span>
                    <span className="text-sm text-gray-500">
                      {insight.confidence}% confidence
                    </span>
                  </div>
                  
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    {insight.title}
                  </h3>
                  
                  <p className="text-gray-600 mb-4">{insight.description}</p>
                  
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Affected Areas</h4>
                    <div className="flex flex-wrap gap-2">
                      {insight.affected_areas.map((area, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-gray-100 text-gray-800"
                        >
                          {area}
                        </span>
                      ))}
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="text-sm font-medium text-gray-900 mb-2">Recommended Actions</h4>
                    <ul className="space-y-1">
                      {insight.action_items.map((action, index) => (
                        <li key={index} className="flex items-start space-x-2">
                          <ArrowRight className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
                          <span className="text-sm text-gray-700">{action}</span>
                        </li>
                      ))}
                    </ul>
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
  );

  const ModelsTab = () => (
    <div className="space-y-6">
      <div className="grid gap-6">
        {modelPerformance.map((model, index) => (
          <div key={index} className="bg-white border rounded-lg p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-medium text-gray-900">{model.model_name}</h3>
                <p className="text-sm text-gray-500">
                  Last trained: {new Date(model.last_trained).toLocaleDateString()}
                </p>
              </div>
              <div className="text-right">
                <div className="text-sm text-gray-500">Predictions Made</div>
                <div className="text-lg font-medium">{model.prediction_count.toLocaleString()}</div>
              </div>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600">{model.accuracy}%</div>
                <div className="text-sm text-gray-500">Accuracy</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600">{model.precision}%</div>
                <div className="text-sm text-gray-500">Precision</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600">{model.recall}%</div>
                <div className="text-sm text-gray-500">Recall</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-orange-600">{model.f1_score}%</div>
                <div className="text-sm text-gray-500">F1 Score</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-indigo-600">{model.data_quality}%</div>
                <div className="text-sm text-gray-500">Data Quality</div>
              </div>
            </div>
            
            <div className="mt-4 flex justify-end space-x-3">
              <button className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-800">
                <Activity className="h-4 w-4" />
                <span>View Details</span>
              </button>
              <button className="flex items-center space-x-2 px-3 py-2 text-sm text-gray-600 hover:text-gray-800">
                <RefreshCw className="h-4 w-4" />
                <span>Retrain</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const tabs = [
    { id: 'predictions', name: 'Predictions', icon: Brain },
    { id: 'insights', name: 'Insights', icon: Lightbulb },
    { id: 'models', name: 'Model Performance', icon: Gauge }
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Predictive Analytics</h2>
          <p className="text-gray-600 mt-1">
            AI-powered insights and predictions based on your data patterns
          </p>
        </div>
        <div className="flex space-x-3">
          <button className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
            <Settings className="h-4 w-4 mr-2" />
            Model Settings
          </button>
          <button className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700">
            <Sparkles className="h-4 w-4 mr-2" />
            Generate Insights
          </button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white border rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Brain className="h-8 w-8 text-blue-600" />
            </div>
            <div className="ml-4">
              <div className="text-2xl font-bold text-gray-900">{predictions.length}</div>
              <div className="text-sm text-gray-500">Active Predictions</div>
            </div>
          </div>
        </div>
        
        <div className="bg-white border rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Lightbulb className="h-8 w-8 text-yellow-600" />
            </div>
            <div className="ml-4">
              <div className="text-2xl font-bold text-gray-900">{insights.length}</div>
              <div className="text-sm text-gray-500">New Insights</div>
            </div>
          </div>
        </div>
        
        <div className="bg-white border rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Target className="h-8 w-8 text-green-600" />
            </div>
            <div className="ml-4">
              <div className="text-2xl font-bold text-gray-900">
                {Math.round(predictions.reduce((acc, p) => acc + p.confidence, 0) / predictions.length)}%
              </div>
              <div className="text-sm text-gray-500">Avg Confidence</div>
            </div>
          </div>
        </div>
        
        <div className="bg-white border rounded-lg p-6">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <Activity className="h-8 w-8 text-purple-600" />
            </div>
            <div className="ml-4">
              <div className="text-2xl font-bold text-gray-900">
                {modelPerformance.reduce((acc, m) => acc + m.prediction_count, 0).toLocaleString()}
              </div>
              <div className="text-sm text-gray-500">Total Predictions</div>
            </div>
          </div>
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
        {activeTab === 'predictions' && <PredictionsTab />}
        {activeTab === 'insights' && <InsightsTab />}
        {activeTab === 'models' && <ModelsTab />}
      </div>
    </div>
  );
};

export { PredictiveAnalytics };
export default PredictiveAnalytics;