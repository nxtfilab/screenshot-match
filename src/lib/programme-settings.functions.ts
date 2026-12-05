import type { SupabaseClient } from '@supabase/supabase-js';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { ProgrammeDatabase, ProgrammeSaveResult, ProgrammeSettings } from './programme-settings';
import { fail, pgFail, requireRoles } from './ops.server';
import { requireSupabaseAuth, statusGuard } from './session-guard';

export const getProgrammeSettings = createServerFn({ method: 'GET' })
  .middleware([statusGuard, requireSupabaseAuth])
  .handler(async ({ context }): Promise<ProgrammeSettings> => {
    const db = context.supabase as unknown as SupabaseClient<ProgrammeDatabase>;
    const { data, error } = await db.from('programme_settings').select('id, start_date, updated_at').single();
    if (error) pgFail(error);
    if (!data) fail(404, 'NOT_FOUND', 'Programme configuration is missing');
    return data;
  });

export const saveProgrammeStartDate = createServerFn({ method: 'POST' })
  .middleware([statusGuard, requireSupabaseAuth])
  .inputValidator((input) => z.object({
    startDate: z.iso.date(),
    expectedStartDate: z.iso.date(),
    shiftDates: z.boolean(),
  }).parse(input))
  .handler(async ({ context, data }): Promise<ProgrammeSaveResult> => {
    await requireRoles(context.supabase, ['admin'], 'Only admins can update the programme start date');
    const db = context.supabase as unknown as SupabaseClient<ProgrammeDatabase>;
    const { data: result, error } = await db.rpc('set_programme_start_date', {
      p_start_date: data.startDate,
      p_shift_dates: data.shiftDates,
      p_expected_start_date: data.expectedStartDate,
    });
    if (error) pgFail(error);
    return result as unknown as ProgrammeSaveResult;
  });