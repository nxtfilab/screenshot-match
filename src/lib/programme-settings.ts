import type { Database, Json } from '@/integrations/supabase/types';

export type ProgrammeSettings = { id: string; start_date: string; updated_at: string };
export type ProgrammeSaveResult = {
  settings: ProgrammeSettings;
  day_difference: number;
  tasks_shifted: number;
  milestones_shifted: number;
};

// Extend the imported schema locally until connected database tooling regenerates its types.
export type ProgrammeDatabase = Omit<Database, 'public'> & {
  public: Omit<Database['public'], 'Tables' | 'Functions'> & {
    Tables: Database['public']['Tables'] & {
      programme_settings: {
        Row: ProgrammeSettings;
        Insert: { id?: string; start_date: string; updated_at?: string };
        Update: { start_date?: string; updated_at?: string };
        Relationships: [];
      };
    };
    Functions: Database['public']['Functions'] & {
      set_programme_start_date: {
        Args: { p_start_date: string; p_shift_dates: boolean; p_expected_start_date: string };
        Returns: Json;
      };
    };
  };
};