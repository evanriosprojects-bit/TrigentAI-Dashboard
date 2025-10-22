// Local storage utilities for client-side caching
// This provides a compatibility layer while transitioning to full Supabase database

export class LocalStorageDB {
  private static instance: LocalStorageDB;
  private idCounter = 0;
  
  private constructor() {}
  
  static getInstance(): LocalStorageDB {
    if (!LocalStorageDB.instance) {
      LocalStorageDB.instance = new LocalStorageDB();
    }
    return LocalStorageDB.instance;
  }

  private generateId(): string {
    this.idCounter = (this.idCounter + 1) % 1000;
    return `${Date.now()}-${this.idCounter}-${Math.random().toString(36).substring(2, 10)}`;
  }

  private getStorage(key: string): any[] {
    if (typeof window === 'undefined') return [];
    try {
      const data = localStorage.getItem(key);
      return data ? JSON.parse(data) : [];
    } catch {
      return [];
    }
  }

  private setStorage(key: string, data: any[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch (e) {
      console.warn('Failed to save to localStorage:', e);
    }
  }

  // Automations
  async getAutomations(userId: string): Promise<any[]> {
    const all = this.getStorage('trigent_automations');
    return all.filter((item: any) => item.user_id === userId);
  }

  async createAutomation(automation: any): Promise<any> {
    const all = this.getStorage('trigent_automations');
    const newItem = { 
      ...automation, 
      id: this.generateId(), 
      created_at: new Date().toISOString(),
      status: automation.status || 'inactive'
    };
    all.push(newItem);
    this.setStorage('trigent_automations', all);
    return newItem;
  }

  async updateAutomation(id: string, updates: any): Promise<any> {
    const all = this.getStorage('trigent_automations');
    const index = all.findIndex((item: any) => item.id === id);
    if (index >= 0) {
      all[index] = { ...all[index], ...updates, updated_at: new Date().toISOString() };
      this.setStorage('trigent_automations', all);
      return all[index];
    }
    return null;
  }

  async deleteAutomation(id: string): Promise<void> {
    const all = this.getStorage('trigent_automations');
    const filtered = all.filter((item: any) => item.id !== id);
    this.setStorage('trigent_automations', filtered);
  }

  // Reports
  async getReports(userId: string): Promise<any[]> {
    const all = this.getStorage('trigent_reports');
    return all.filter((item: any) => item.user_id === userId);
  }

  async createReport(report: any): Promise<any> {
    const all = this.getStorage('trigent_reports');
    const newItem = { 
      ...report, 
      id: this.generateId(), 
      created_at: new Date().toISOString() 
    };
    all.push(newItem);
    this.setStorage('trigent_reports', all);
    return newItem;
  }

  // Uploads
  async getUploads(userId: string): Promise<any[]> {
    const all = this.getStorage('trigent_uploads');
    return all.filter((item: any) => item.user_id === userId);
  }

  async createUpload(upload: any): Promise<any> {
    const all = this.getStorage('trigent_uploads');
    const newItem = { 
      ...upload, 
      id: this.generateId(), 
      uploaded_at: new Date().toISOString() 
    };
    all.push(newItem);
    this.setStorage('trigent_uploads', all);
    return newItem;
  }

  // Social Posts
  async getSocialPosts(userId: string): Promise<any[]> {
    const all = this.getStorage('trigent_social_posts');
    return all.filter((item: any) => item.user_id === userId);
  }

  async createSocialPost(post: any): Promise<any> {
    const all = this.getStorage('trigent_social_posts');
    const newItem = { 
      ...post, 
      id: this.generateId(), 
      created_at: new Date().toISOString() 
    };
    all.push(newItem);
    this.setStorage('trigent_social_posts', all);
    return newItem;
  }

  // Growth Data
  async getGrowthData(userId: string): Promise<any> {
    const all = this.getStorage('trigent_growth_data');
    return all.find((item: any) => item.user_id === userId) || {
      user_id: userId,
      targets: [],
      strategies: [],
      metrics: [],
    };
  }

  async updateGrowthData(userId: string, data: any): Promise<any> {
    const all = this.getStorage('trigent_growth_data');
    const index = all.findIndex((item: any) => item.user_id === userId);
    const updated = { ...data, user_id: userId, updated_at: new Date().toISOString() };
    if (index >= 0) {
      all[index] = updated;
    } else {
      all.push(updated);
    }
    this.setStorage('trigent_growth_data', all);
    return updated;
  }

  // Clear all data
  clearAll(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem('trigent_automations');
    localStorage.removeItem('trigent_reports');
    localStorage.removeItem('trigent_uploads');
    localStorage.removeItem('trigent_social_posts');
    localStorage.removeItem('trigent_growth_data');
  }
}

// Export singleton instance
export const localDB = LocalStorageDB.getInstance();
