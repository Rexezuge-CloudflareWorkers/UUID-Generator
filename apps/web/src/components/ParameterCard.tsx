import { Button, Card, CardHeader, CardTitle } from '@rexezuge/web';
import { RefreshCw } from 'lucide-react';
import type { ReactElement } from 'react';

export interface ParameterCardProps {
  includeDashes: boolean;
  onIncludeDashesChange: (value: boolean) => void;
  onRefresh: () => void;
}

/**
The one client-side option and the one network action, kept in a kit card.
*/
export function ParameterCard({ includeDashes, onIncludeDashesChange, onRefresh }: Readonly<ParameterCardProps>): ReactElement {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Parameters</CardTitle>
        <Button variant="secondary" size="sm" onClick={onRefresh}>
          <RefreshCw size={14} aria-hidden="true" />
          Refresh
        </Button>
      </CardHeader>
      <div className="space-y-2">
        <p className="text-sm text-[var(--color-text-secondary)]">Output format</p>
        <div role="group" aria-label="UUID format" className="inline-flex overflow-hidden rounded-lg border border-[var(--color-border)]">
          <Button
            variant={includeDashes ? 'primary' : 'secondary'}
            size="sm"
            aria-pressed={includeDashes}
            onClick={() => onIncludeDashesChange(true)}
            className="rounded-none"
          >
            With dashes
          </Button>
          <Button
            variant={includeDashes ? 'secondary' : 'primary'}
            size="sm"
            aria-pressed={!includeDashes}
            onClick={() => onIncludeDashesChange(false)}
            className="rounded-none"
          >
            Without dashes
          </Button>
        </div>
        <p className="text-xs text-[var(--color-text-muted)]">
          Applies to both the displayed value and what the Copy buttons put on the clipboard.
        </p>
      </div>
    </Card>
  );
}
