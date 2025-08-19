// Dynamic import for Notion client to avoid bundling issues
let Client: any = null;

const loadNotionAPI = async () => {
  if (!Client && typeof window === 'undefined') {
    // Only load Notion client in Node.js environment
    const notionClient = await import('@notionhq/client');
    Client = notionClient.Client;
  }
  return Client;
};

interface NotionConfig {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}

interface NotionDatabase {
  id: string;
  title: string;
  description?: string;
  properties: Record<string, any>;
  created_time: string;
  last_edited_time: string;
  url: string;
}

interface NotionPage {
  id: string;
  title: string;
  url: string;
  created_time: string;
  last_edited_time: string;
  properties: Record<string, any>;
  parent: {
    type: string;
    database_id?: string;
    page_id?: string;
  };
}

interface NotionBlock {
  id: string;
  type: string;
  created_time: string;
  last_edited_time: string;
  has_children: boolean;
  archived: boolean;
  [key: string]: any;
}

interface NotionUser {
  id: string;
  name: string;
  avatar_url?: string;
  type: 'person' | 'bot';
  person?: {
    email: string;
  };
  bot?: {
    owner: any;
    workspace_name?: string;
  };
}

class NotionService {
  private config: NotionConfig;
  private client: any = null;
  private accessToken: string | null = null;
  private initialized: boolean = false;

  constructor(config: NotionConfig) {
    this.config = config;
  }

  private async initialize() {
    if (this.initialized) return;
    
    const NotionClient = await loadNotionAPI();
    if (!NotionClient) {
      throw new Error('Notion client not available in browser environment');
    }
    
    this.initialized = true;
    return NotionClient;
  }

  /**
   * Generate OAuth 2.0 authorization URL for Notion
   */
  getAuthUrl(): string {
    const authUrl = `https://api.notion.com/v1/oauth/authorize?` +
      `client_id=${this.config.clientId}&` +
      `response_type=code&` +
      `owner=user&` +
      `redirect_uri=${encodeURIComponent(this.config.redirectUri)}`;

    return authUrl;
  }

  /**
   * Exchange authorization code for access token
   */
  async getAccessToken(code: string): Promise<any> {
    try {
      const credentials = btoa(`${this.config.clientId}:${this.config.clientSecret}`);
      
      const response = await fetch('https://api.notion.com/v1/oauth/token', {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Content-Type': 'application/json',
          'Notion-Version': '2022-06-28'
        },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          code: code,
          redirect_uri: this.config.redirectUri
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(`HTTP error! status: ${response.status}, message: ${errorData.error}`);
      }

      const tokens = await response.json();
      this.setTokens(tokens);
      return tokens;
    } catch (error) {
      console.error('Error getting access token:', error);
      throw new Error('Failed to get access token');
    }
  }

  /**
   * Set access token and initialize Notion client
   */
  async setTokens(tokens: any): Promise<void> {
    const NotionClient = await this.initialize();
    this.accessToken = tokens.access_token;
    if (NotionClient) {
      this.client = new NotionClient({
        auth: this.accessToken || undefined,
        notionVersion: '2022-06-28'
      });
    }
  }

  /**
   * Get authenticated client
   */
  private async getClient(): Promise<any> {
    await this.initialize();
    if (!this.client) {
      throw new Error('Not authenticated. Call setTokens first.');
    }
    return this.client;
  }

  /**
   * Get current user information
   */
  async getCurrentUser(): Promise<NotionUser> {
    try {
      const client = await this.getClient();
      const response = await client.users.me({});
      return response as NotionUser;
    } catch (error) {
      console.error('Error fetching current user:', error);
      throw new Error('Failed to fetch current user');
    }
  }

  /**
   * Search for pages and databases
   */
  async search(query?: string, filter?: any): Promise<any> {
    try {
      const client = await this.getClient();
      const response = await client.search({
        query,
        filter,
        sort: {
          direction: 'descending',
          timestamp: 'last_edited_time'
        }
      });
      return response;
    } catch (error) {
      console.error('Error searching:', error);
      throw new Error('Failed to search');
    }
  }

  /**
   * Get all databases accessible to the integration
   */
  async getDatabases(): Promise<NotionDatabase[]> {
    try {
      const response = await this.search(undefined, {
        property: 'object',
        value: 'database'
      });
      return response.results as NotionDatabase[];
    } catch (error) {
      console.error('Error fetching databases:', error);
      throw new Error('Failed to fetch databases');
    }
  }

  /**
   * Get database by ID
   */
  async getDatabase(databaseId: string): Promise<NotionDatabase> {
    try {
      const client = await this.getClient();
      const response = await client.databases.retrieve({
        database_id: databaseId
      });
      return response as any;
    } catch (error) {
      console.error('Error fetching database:', error);
      throw new Error('Failed to fetch database');
    }
  }

  /**
   * Query database pages
   */
  async queryDatabase(databaseId: string, filter?: any, sorts?: any[]): Promise<NotionPage[]> {
    try {
      const client = await this.getClient();
      const response = await client.databases.query({
        database_id: databaseId,
        filter,
        sorts
      });
      return response.results as any[];
    } catch (error) {
      console.error('Error querying database:', error);
      throw new Error('Failed to query database');
    }
  }

  /**
   * Create a new page in a database
   */
  async createPage(databaseId: string, properties: Record<string, any>, children?: any[]): Promise<NotionPage> {
    try {
      const client = await this.getClient();
      const response = await client.pages.create({
        parent: {
          database_id: databaseId
        },
        properties,
        children
      });
      return response as any;
    } catch (error) {
      console.error('Error creating page:', error);
      throw new Error('Failed to create page');
    }
  }

  /**
   * Update page properties
   */
  async updatePage(pageId: string, properties: Record<string, any>): Promise<NotionPage> {
    try {
      const client = await this.getClient();
      const response = await client.pages.update({
        page_id: pageId,
        properties
      });
      return response as any;
    } catch (error) {
      console.error('Error updating page:', error);
      throw new Error('Failed to update page');
    }
  }

  /**
   * Get page by ID
   */
  async getPage(pageId: string): Promise<NotionPage> {
    try {
      const client = await this.getClient();
      const response = await client.pages.retrieve({
        page_id: pageId
      });
      return response as any;
    } catch (error) {
      console.error('Error fetching page:', error);
      throw new Error('Failed to fetch page');
    }
  }

  /**
   * Get page content (blocks)
   */
  async getPageContent(pageId: string): Promise<NotionBlock[]> {
    try {
      const client = await this.getClient();
      const response = await client.blocks.children.list({
        block_id: pageId
      });
      return response.results as NotionBlock[];
    } catch (error) {
      console.error('Error fetching page content:', error);
      throw new Error('Failed to fetch page content');
    }
  }

  /**
   * Append blocks to a page
   */
  async appendBlocks(pageId: string, children: any[]): Promise<any> {
    try {
      const client = await this.getClient();
      const response = await client.blocks.children.append({
        block_id: pageId,
        children
      });
      return response;
    } catch (error) {
      console.error('Error appending blocks:', error);
      throw new Error('Failed to append blocks');
    }
  }

  /**
   * Create a simple text page
   */
  async createTextPage(databaseId: string, title: string, content: string): Promise<NotionPage> {
    try {
      const page = await this.createPage(databaseId, {
        Name: {
          title: [
            {
              text: {
                content: title
              }
            }
          ]
        }
      }, [
        {
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: {
                  content: content
                }
              }
            ]
          }
        }
      ]);
      return page;
    } catch (error) {
      console.error('Error creating text page:', error);
      throw new Error('Failed to create text page');
    }
  }

  /**
   * Create a task/todo item
   */
  async createTask(databaseId: string, title: string, description?: string, dueDate?: string): Promise<NotionPage> {
    try {
      const properties: Record<string, any> = {
        Name: {
          title: [
            {
              text: {
                content: title
              }
            }
          ]
        },
        Status: {
          select: {
            name: 'Not started'
          }
        }
      };

      if (dueDate) {
        properties.Date = {
          date: {
            start: dueDate
          }
        };
      }

      const children = description ? [
        {
          object: 'block',
          type: 'paragraph',
          paragraph: {
            rich_text: [
              {
                type: 'text',
                text: {
                  content: description
                }
              }
            ]
          }
        }
      ] : undefined;

      const page = await this.createPage(databaseId, properties, children);
      return page;
    } catch (error) {
      console.error('Error creating task:', error);
      throw new Error('Failed to create task');
    }
  }

  /**
   * Get all users in the workspace
   */
  async getUsers(): Promise<NotionUser[]> {
    try {
      const client = await this.getClient();
      const response = await client.users.list({});
      return response.results as NotionUser[];
    } catch (error) {
      console.error('Error fetching users:', error);
      throw new Error('Failed to fetch users');
    }
  }

  /**
   * Check if the service is authenticated
   */
  isAuthenticated(): boolean {
    return !!this.client && !!this.accessToken;
  }

  /**
   * Test authentication by making a simple API call
   */
  async testAuth(): Promise<boolean> {
    try {
      await this.getCurrentUser();
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Disconnect and clear tokens
   */
  disconnect(): void {
    this.client = null;
    this.accessToken = null;
  }
}

// Create singleton instance
let notionService: NotionService | null = null;

export const initializeNotion = (config: NotionConfig): NotionService => {
  notionService = new NotionService(config);
  return notionService;
};

export const getNotionService = (): NotionService => {
  if (!notionService) {
    throw new Error('Notion service not initialized. Call initializeNotion first.');
  }
  return notionService;
};

export { NotionService };
export type { NotionConfig, NotionDatabase, NotionPage, NotionBlock, NotionUser };