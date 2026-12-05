import { useState, type FormEvent } from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { useMutation, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Notice, Panel } from '@/components/ops';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { describeError } from '@/lib/format';
import type { ProgrammeSettings } from '@/lib/programme-settings';
import { programmeSettingsQuery } from '@/lib/programme-settings-queries';
import { saveProgrammeStartDate } from '@/lib/programme-settings.functions';

export function ProgrammeConfiguration() {
  const { data } = useSuspenseQuery(programmeSettingsQuery());
  return <ProgrammeDateForm key={data.updated_at} settings={data} />;
}

function ProgrammeDateForm({ settings }: { settings: ProgrammeSettings }) {
  const [date, setDate] = useState<Date>(parseISO(settings.start_date));
  const [shiftDates, setShiftDates] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const qc = useQueryClient();
  const save = useServerFn(saveProgrammeStartDate);
  const mutation = useMutation({
    mutationFn: (startDate: string) => save({ data: {
      startDate, expectedStartDate: settings.start_date, shiftDates,
    } }),
    onSuccess: async (result) => {
      qc.setQueryData(programmeSettingsQuery().queryKey, result.settings);
      toast.success('Programme start date updated');
      await qc.invalidateQueries();
    },
    onError: (e) => {
      setError(describeError(e));
      toast.error(describeError(e));
      void qc.invalidateQueries({ queryKey: programmeSettingsQuery().queryKey });
    },
  });
  const startDate = date ? format(date, 'yyyy-MM-dd') : null;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!startDate || mutation.isPending) return;
    setError(null);
    mutation.mutate(startDate);
  }

  return (
    <Panel title="Programme Configuration">
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid justify-items-start gap-1.5">
          <Label htmlFor="actual-start-date">Actual Start Date</Label>
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button id="actual-start-date" type="button" variant="outline"
                className="w-64 max-w-full justify-start text-left font-normal" disabled={mutation.isPending}>
                <CalendarIcon aria-hidden="true" />
                {date ? format(date, 'dd MMM yyyy') : 'Select start date'}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar mode="single" selected={date} defaultMonth={date} required
                className="pointer-events-auto" autoFocus
                onSelect={(selected) => { setDate(selected); setOpen(false); }} />
            </PopoverContent>
          </Popover>
        </div>
        <div className="flex items-start gap-2">
          <Checkbox id="shift-programme-dates" checked={shiftDates} disabled={mutation.isPending}
            onCheckedChange={(checked) => setShiftDates(checked === true)} />
          <Label htmlFor="shift-programme-dates" className="min-w-0 leading-5">
            Shift all existing task and milestone dates by the change in start date
          </Label>
        </div>
        {error ? <Notice kind="error">{error}</Notice> : null}
        <div>
          <Button type="submit" disabled={mutation.isPending || !startDate || startDate === settings.start_date}>
            {mutation.isPending ? 'Saving…' : 'Save Start Date'}
          </Button>
        </div>
      </form>
    </Panel>
  );
}