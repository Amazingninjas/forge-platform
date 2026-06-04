import client from './client';

export interface SchedulerMaterial {
  id: number;
  name: string;
  aliases: string;
  alias_list: string[];
  material_type: 'coating' | 'substrate' | 'both';
  notes?: string;
}

export interface CoatingRule {
  id: number;
  coating: string;
  substrate: string;
  can_coat: boolean;
  conditions?: string;
  notes?: string;
  approved: boolean;
  session_id?: number;
}

export interface SchedulerKBSession {
  id: number;
  source_person: string;
  raw_text: string;
  status: 'processing' | 'ready' | 'error';
  rules_extracted: number;
  materials_extracted: number;
  created_at: string;
}

export interface MatrixData {
  materials: string[];
  substrates: string[];
  cells: {
    [key: string]: {
      can_coat: boolean;
      conditions?: string;
      approved: boolean;
    };
  };
}

export const schedulerKbApi = {
  getSessions: async () => {
    const { data } = await client.get<SchedulerKBSession[]>('/scheduler-kb/sessions');
    return data;
  },
  captureText: async (sourcePerson: string, content: string) => {
    const { data } = await client.post<SchedulerKBSession>('/scheduler-kb/sessions/text', {
      source_person: sourcePerson,
      content
    });
    return data;
  },
  captureVoice: async (sourcePerson: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('source_person', sourcePerson);
    const { data } = await client.post<SchedulerKBSession>('/scheduler-kb/sessions/voice', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return data;
  },
  getMaterials: async () => {
    const { data } = await client.get<SchedulerMaterial[]>('/scheduler-kb/materials');
    return data;
  },
  createMaterial: async (material: Partial<SchedulerMaterial>) => {
    const { data } = await client.post<SchedulerMaterial>('/scheduler-kb/materials', material);
    return data;
  },
  updateMaterial: async (id: number, updates: Partial<SchedulerMaterial>) => {
    const { data } = await client.patch<SchedulerMaterial>(`/scheduler-kb/materials/${id}`, updates);
    return data;
  },
  deleteMaterial: async (id: number) => {
    await client.delete(`/scheduler-kb/materials/${id}`);
  },
  getRules: async (approvedOnly = false) => {
    const { data } = await client.get<CoatingRule[]>(`/scheduler-kb/rules?approved_only=${approvedOnly}`);
    return data;
  },
  approveRule: async (id: number) => {
    const { data } = await client.patch<CoatingRule>(`/scheduler-kb/rules/${id}/approve`);
    return data;
  },
  updateRule: async (id: number, updates: Partial<CoatingRule>) => {
    const { data } = await client.patch<CoatingRule>(`/scheduler-kb/rules/${id}`, updates);
    return data;
  },
  deleteRule: async (id: number) => {
    await client.delete(`/scheduler-kb/rules/${id}`);
  },
  getMatrix: async () => {
    const { data } = await client.get<MatrixData>('/scheduler-kb/matrix');
    return data;
  }
};
