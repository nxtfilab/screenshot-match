import { queryOptions } from '@tanstack/react-query';
import { getProgrammeSettings } from './programme-settings.functions';

export const programmeSettingsQuery = () => queryOptions({
  queryKey: ['programme-settings'],
  queryFn: () => getProgrammeSettings(),
});