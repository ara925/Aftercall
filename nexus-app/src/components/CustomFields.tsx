import React, { useState, useEffect } from 'react';
import {
  Plus,
  Edit,
  Trash2,
  Save,
  X,
  Type,
  Hash,
  Calendar,
  ToggleLeft,
  List,
  FileText,
  Link,
  Mail,
  Phone,
  MapPin,
  DollarSign,
  Percent,
  Clock,
  User,
  Users,
  Tag,
  Star,
  AlertCircle,
  CheckCircle,
  Search,
  Filter,
  MoreHorizontal,
  Copy,
  Eye,
  Settings,
  Database,
  Grid,
  Layers
} from 'lucide-react';
import type { CustomField, CustomFieldValue } from '../types';

interface CustomFieldsProps {
  user: any;
  organization: any;
}

interface FieldTemplate {
  id: string;
  name: string;
  description: string;
  field_type: string;
  icon: any;
  default_config: any;
}

const CustomFields: React.FC<CustomFieldsProps> = ({ user, organization }) => {
  const [activeTab, setActiveTab] = useState('fields');
  const [customFields, setCustomFields] = useState<CustomField[]>([]);
  const [fieldValues, setFieldValues] = useState<CustomFieldValue[]>([]);
  const [loading, setLoading] = useState(true);
  const [showFieldEditor, setShowFieldEditor] = useState(false);
  const [editingField, setEditingField] = useState<CustomField | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const fieldTypes = [
    { value: 'text', label: 'Text', icon: Type, description: 'Single line text input' },
    { value: 'textarea', label: 'Long Text', icon: FileText, description: 'Multi-line text area' },
    { value: 'number', label: 'Number', icon: Hash, description: 'Numeric input' },
    { value: 'email', label: 'Email', icon: Mail, description: 'Email address' },
    { value: 'phone', label: 'Phone', icon: Phone, description: 'Phone number' },
    { value: 'url', label: 'URL', icon: Link, description: 'Website URL' },
    { value: 'date', label: 'Date', icon: Calendar, description: 'Date picker' },
    { value: 'datetime', label: 'Date & Time', icon: Clock, description: 'Date and time picker' },
    { value: 'boolean', label: 'Yes/No', icon: ToggleLeft, description: 'Boolean toggle' },
    { value: 'select', label: 'Dropdown', icon: List, description: 'Single selection dropdown' },
    { value: 'multiselect', label: 'Multi-Select', icon: Layers, description: 'Multiple selection' },
    { value: 'currency', label: 'Currency', icon: DollarSign, description: 'Money amount' },
    { value: 'percentage', label: 'Percentage', icon: Percent, description: 'Percentage value' },
    { value: 'rating', label: 'Rating', icon: Star, description: 'Star rating' },
    { value: 'user', label: 'User', icon: User, description: 'User selection' },
    { value: 'users', label: 'Multiple Users', icon: Users, description: 'Multiple user selection' },
    { value: 'tags', label: 'Tags', icon: Tag, description: 'Tag input' },
    { value: 'location', label: 'Location', icon: MapPin, description: 'Address or coordinates' }
  ];

  const entityTypes = [
    { value: 'meeting', label: 'Meetings' },
    { value: 'task', label: 'Tasks' },
    { value: 'user', label: 'Users' },
    { value: 'organization', label: 'Organizations' },
    { value: 'project', label: 'Projects' },
    { value: 'contact', label: 'Contacts' }
  ];

  useEffect(() => {
    loadCustomFields();
  }, []);

  const loadCustomFields = async () => {
    setLoading(true);
    try {
      // Mock data - replace with actual API calls
      const mockFields: CustomField[] = [
        {
          id: '1',
          name: 'Meeting Priority',
          field_type: 'select',
          entity_type: 'meeting',
          is_required: false,
          is_active: true,
          config: {
            options: [
              { value: 'low', label: 'Low', color: '#10B981' },
              { value: 'medium', label: 'Medium', color: '#F59E0B' },
              { value: 'high', label: 'High', color: '#EF4444' },
              { value: 'urgent', label: 'Urgent', color: '#DC2626' }
            ]
          },
          organization_id: organization?.id || '',
          created_by: user.id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: '2',
          name: 'Project Budget',
          field_type: 'currency',
          entity_type: 'meeting',
          is_required: false,
          is_active: true,
          config: {
            currency: 'USD',
            min_value: 0,
            max_value: 1000000
          },
          organization_id: organization?.id || '',
          created_by: user.id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: '3',
          name: 'Client Satisfaction',
          field_type: 'rating',
          entity_type: 'meeting',
          is_required: false,
          is_active: true,
          config: {
            max_rating: 5,
            allow_half_stars: true
          },
          organization_id: organization?.id || '',
          created_by: user.id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: '4',
          name: 'Task Category',
          field_type: 'tags',
          entity_type: 'task',
          is_required: false,
          is_active: true,
          config: {
            max_tags: 5,
            predefined_tags: ['Development', 'Design', 'Marketing', 'Sales', 'Support']
          },
          organization_id: organization?.id || '',
          created_by: user.id,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ];

      const mockValues: CustomFieldValue[] = [
        {
          id: '1',
          field_id: '1',
          entity_id: 'meeting_1',
          entity_type: 'meeting',
          value: 'high',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        },
        {
          id: '2',
          field_id: '2',
          entity_id: 'meeting_1',
          entity_type: 'meeting',
          value: '50000',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }
      ];

      setCustomFields(mockFields);
      setFieldValues(mockValues);
    } catch (error) {
      console.error('Error loading custom fields:', error);
    } finally {
      setLoading(false);
    }
  };

  const getFieldTypeIcon = (fieldType: string) => {
    const type = fieldTypes.find(t => t.value === fieldType);
    return type ? type.icon : Type;
  };

  const getFieldTypeLabel = (fieldType: string) => {
    const type = fieldTypes.find(t => t.value === fieldType);
    return type ? type.label : fieldType;
  };

  const handleCreateField = () => {
    setEditingField(null);
    setShowFieldEditor(true);
  };

  const handleEditField = (field: CustomField) => {
    setEditingField(field);
    setShowFieldEditor(true);
  };

  const handleDeleteField = async (fieldId: string) => {
    if (window.confirm('Are you sure you want to delete this custom field? This action cannot be undone.')) {
      try {
        // API call to delete field
        setCustomFields(fields => fields.filter(f => f.id !== fieldId));
      } catch (error) {
        console.error('Error deleting field:', error);
      }
    }
  };

  const FieldEditor = () => {
    const [fieldData, setFieldData] = useState({
      name: editingField?.name || '',
      field_type: editingField?.field_type || 'text',
      entity_type: editingField?.entity_type || 'meeting',
      is_required: editingField?.is_required || false,
      is_active: editingField?.is_active !== false,
      config: editingField?.config || {}
    });

    const handleSave = async () => {
      try {
        if (editingField) {
          // Update existing field
          setCustomFields(fields => 
            fields.map(f => f.id === editingField.id ? { ...f, ...fieldData } : f)
          );
        } else {
          // Create new field
          const newField: CustomField = {
            id: Date.now().toString(),
            ...fieldData,
            organization_id: organization?.id || '',
            created_by: user.id,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          setCustomFields(fields => [...fields, newField]);
        }
        setShowFieldEditor(false);
      } catch (error) {
        console.error('Error saving field:', error);
      }
    };

    const renderFieldConfig = () => {
      switch (fieldData.field_type) {
        case 'select':
        case 'multiselect':
          return (
            <div className="space-y-4">
              <label className="block text-sm font-medium text-gray-700">Options</label>
              <div className="space-y-2">
                {(fieldData.config.options || []).map((option: any, index: number) => (
                  <div key={index} className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={option.label}
                      onChange={(e) => {
                        const newOptions = [...(fieldData.config.options || [])];
                        newOptions[index] = { ...option, label: e.target.value, value: e.target.value.toLowerCase() };
                        setFieldData({ ...fieldData, config: { ...fieldData.config, options: newOptions } });
                      }}
                      className="flex-1 border border-gray-300 rounded-md px-3 py-2"
                      placeholder="Option label"
                    />
                    <input
                      type="color"
                      value={option.color || '#6B7280'}
                      onChange={(e) => {
                        const newOptions = [...(fieldData.config.options || [])];
                        newOptions[index] = { ...option, color: e.target.value };
                        setFieldData({ ...fieldData, config: { ...fieldData.config, options: newOptions } });
                      }}
                      className="w-10 h-10 border border-gray-300 rounded"
                    />
                    <button
                      onClick={() => {
                        const newOptions = (fieldData.config.options || []).filter((_: any, i: number) => i !== index);
                        setFieldData({ ...fieldData, config: { ...fieldData.config, options: newOptions } });
                      }}
                      className="p-2 text-red-600 hover:text-red-800"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => {
                    const newOptions = [...(fieldData.config.options || []), { label: '', value: '', color: '#6B7280' }];
                    setFieldData({ ...fieldData, config: { ...fieldData.config, options: newOptions } });
                  }}
                  className="flex items-center space-x-2 text-blue-600 hover:text-blue-800"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Option</span>
                </button>
              </div>
            </div>
          );
        case 'number':
        case 'currency':
          return (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Minimum Value</label>
                <input
                  type="number"
                  value={fieldData.config.min_value || ''}
                  onChange={(e) => setFieldData({ ...fieldData, config: { ...fieldData.config, min_value: parseFloat(e.target.value) } })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Maximum Value</label>
                <input
                  type="number"
                  value={fieldData.config.max_value || ''}
                  onChange={(e) => setFieldData({ ...fieldData, config: { ...fieldData.config, max_value: parseFloat(e.target.value) } })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2"
                />
              </div>
            </div>
          );
        case 'text':
        case 'textarea':
          return (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Minimum Length</label>
                <input
                  type="number"
                  value={fieldData.config.min_length || ''}
                  onChange={(e) => setFieldData({ ...fieldData, config: { ...fieldData.config, min_length: parseInt(e.target.value) } })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Maximum Length</label>
                <input
                  type="number"
                  value={fieldData.config.max_length || ''}
                  onChange={(e) => setFieldData({ ...fieldData, config: { ...fieldData.config, max_length: parseInt(e.target.value) } })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2"
                />
              </div>
            </div>
          );
        case 'rating':
          return (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Maximum Rating</label>
                <select
                  value={fieldData.config.max_rating || 5}
                  onChange={(e) => setFieldData({ ...fieldData, config: { ...fieldData.config, max_rating: parseInt(e.target.value) } })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2"
                >
                  <option value={3}>3 Stars</option>
                  <option value={5}>5 Stars</option>
                  <option value={10}>10 Stars</option>
                </select>
              </div>
              <div className="flex items-center">
                <input
                  type="checkbox"
                  checked={fieldData.config.allow_half_stars || false}
                  onChange={(e) => setFieldData({ ...fieldData, config: { ...fieldData.config, allow_half_stars: e.target.checked } })}
                  className="mr-2"
                />
                <label className="text-sm text-gray-700">Allow Half Stars</label>
              </div>
            </div>
          );
        default:
          return null;
      }
    };

    return (
      <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
        <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-md bg-white">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-medium text-gray-900">
              {editingField ? 'Edit Custom Field' : 'Create Custom Field'}
            </h3>
            <button
              onClick={() => setShowFieldEditor(false)}
              className="text-gray-400 hover:text-gray-600"
            >
              <X className="h-6 w-6" />
            </button>
          </div>

          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700">Field Name</label>
                <input
                  type="text"
                  value={fieldData.name}
                  onChange={(e) => setFieldData({ ...fieldData, name: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2"
                  placeholder="Enter field name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700">Entity Type</label>
                <select
                  value={fieldData.entity_type}
                  onChange={(e) => setFieldData({ ...fieldData, entity_type: e.target.value })}
                  className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2"
                >
                  {entityTypes.map(type => (
                    <option key={type.value} value={type.value}>{type.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Field Type</label>
              <div className="grid grid-cols-3 gap-3">
                {fieldTypes.map(type => {
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.value}
                      onClick={() => setFieldData({ ...fieldData, field_type: type.value, config: {} })}
                      className={`p-3 border rounded-lg text-left hover:bg-gray-50 ${
                        fieldData.field_type === type.value
                          ? 'border-blue-500 bg-blue-50'
                          : 'border-gray-300'
                      }`}
                    >
                      <div className="flex items-center space-x-2 mb-1">
                        <Icon className="h-4 w-4" />
                        <span className="text-sm font-medium">{type.label}</span>
                      </div>
                      <p className="text-xs text-gray-500">{type.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {renderFieldConfig()}

            <div className="flex items-center space-x-6">
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={fieldData.is_required}
                  onChange={(e) => setFieldData({ ...fieldData, is_required: e.target.checked })}
                  className="mr-2"
                />
                <span className="text-sm text-gray-700">Required Field</span>
              </label>
              <label className="flex items-center">
                <input
                  type="checkbox"
                  checked={fieldData.is_active}
                  onChange={(e) => setFieldData({ ...fieldData, is_active: e.target.checked })}
                  className="mr-2"
                />
                <span className="text-sm text-gray-700">Active</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end space-x-3 mt-8">
            <button
              onClick={() => setShowFieldEditor(false)}
              className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
            >
              <Save className="h-4 w-4 mr-2 inline" />
              {editingField ? 'Update Field' : 'Create Field'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const FieldsTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">Custom Fields</h3>
        <button
          onClick={handleCreateField}
          className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
        >
          <Plus className="h-4 w-4 mr-2" />
          Create Field
        </button>
      </div>

      <div className="bg-white shadow-sm border rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="h-5 w-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search fields..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded-md w-full"
                />
              </div>
            </div>
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Entities</option>
              {entityTypes.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="border border-gray-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="all">All Types</option>
              {fieldTypes.map(type => (
                <option key={type.value} value={type.value}>{type.label}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="divide-y divide-gray-200">
          {customFields.map((field) => {
            const Icon = getFieldTypeIcon(field.field_type);
            return (
              <div key={field.id} className="p-6 hover:bg-gray-50">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3">
                      <Icon className="h-5 w-5 text-gray-500" />
                      <h4 className="text-lg font-medium text-gray-900">{field.name}</h4>
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        field.is_active
                          ? 'bg-green-100 text-green-800'
                          : 'bg-gray-100 text-gray-800'
                      }`}>
                        {field.is_active ? 'Active' : 'Inactive'}
                      </span>
                      {field.is_required && (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                          Required
                        </span>
                      )}
                    </div>
                    <div className="mt-2 flex items-center space-x-4 text-sm text-gray-600">
                      <span>Type: {getFieldTypeLabel(field.field_type)}</span>
                      <span>•</span>
                      <span>Entity: {entityTypes.find(t => t.value === field.entity_type)?.label}</span>
                      <span>•</span>
                      <span>Created: {new Date(field.created_at).toLocaleDateString()}</span>
                    </div>
                    
                    {field.field_type === 'select' && field.config.options && (
                      <div className="mt-3">
                        <span className="text-sm text-gray-600">Options: </span>
                        <div className="inline-flex flex-wrap gap-2 mt-1">
                          {field.config.options.slice(0, 3).map((option: any, index: number) => (
                            <span
                              key={index}
                              className="inline-flex items-center px-2 py-1 rounded text-xs font-medium"
                              style={{ backgroundColor: option.color + '20', color: option.color }}
                            >
                              {option.label}
                            </span>
                          ))}
                          {field.config.options.length > 3 && (
                            <span className="text-xs text-gray-500">+{field.config.options.length - 3} more</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => handleEditField(field)}
                      className="p-2 text-gray-400 hover:text-gray-600"
                      title="Edit Field"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      className="p-2 text-gray-400 hover:text-gray-600"
                      title="Duplicate Field"
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleDeleteField(field.id)}
                      className="p-2 text-gray-400 hover:text-red-600"
                      title="Delete Field"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const ValuesTab = () => (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium text-gray-900">Field Values</h3>
        <div className="flex space-x-3">
          <button className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
            <Database className="h-4 w-4 mr-2" />
            Export Data
          </button>
        </div>
      </div>

      <div className="bg-white shadow-sm border rounded-lg">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center space-x-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="h-5 w-5 absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search values..."
                  className="pl-10 pr-4 py-2 border border-gray-300 rounded-md w-full"
                />
              </div>
            </div>
            <select className="border border-gray-300 rounded-md px-3 py-2 text-sm">
              <option value="all">All Fields</option>
              {customFields.map(field => (
                <option key={field.id} value={field.id}>{field.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Field
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Entity
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Value
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Updated
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {fieldValues.map((value) => {
                const field = customFields.find(f => f.id === value.field_id);
                return (
                  <tr key={value.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        {field && (
                          <>
                            {React.createElement(getFieldTypeIcon(field.field_type), { className: "h-4 w-4 text-gray-500" })}
                            <span className="text-sm font-medium text-gray-900">{field.name}</span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {value.entity_type} #{value.entity_id}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {value.value}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(value.updated_at).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <button className="text-blue-600 hover:text-blue-900 mr-3">
                        <Eye className="h-4 w-4" />
                      </button>
                      <button className="text-red-600 hover:text-red-900">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const tabs = [
    { id: 'fields', name: 'Custom Fields', icon: Grid },
    { id: 'values', name: 'Field Values', icon: Database },
    { id: 'templates', name: 'Templates', icon: FileText }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Custom Fields</h2>
          <p className="text-gray-600 mt-1">
            Create and manage custom fields to extend your data models
          </p>
        </div>
        <div className="flex space-x-3">
          <button className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">
            <Settings className="h-4 w-4 mr-2" />
            Field Settings
          </button>
          <button
            onClick={handleCreateField}
            className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700"
          >
            <Plus className="h-4 w-4 mr-2" />
            Create Field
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
        {activeTab === 'fields' && <FieldsTab />}
        {activeTab === 'values' && <ValuesTab />}
        {activeTab === 'templates' && (
          <div className="text-center py-12">
            <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Field Templates</h3>
            <p className="text-gray-600 mb-6">Browse and use pre-built field templates</p>
            <button className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700">
              <Plus className="h-4 w-4 mr-2" />
              Browse Templates
            </button>
          </div>
        )}
      </div>

      {/* Field Editor Modal */}
      {showFieldEditor && <FieldEditor />}
    </div>
  );
};

export { CustomFields };
export default CustomFields;